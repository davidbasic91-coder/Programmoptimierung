<!-- Rohbericht des Subagenten #4b Paket 4 (Sonnet), unverändert. Befund des Subagenten, Nachprüfung durch A siehe docs/etappe-2-funde-a.md. 610 517 Tokens, 113 Aufrufe, 19 min 15 s. -->

# Etappe 2, Sicherheitsprüfer #4b (Paket 4 von 4): Funde

Branch `claude/quirky-cannon-tbkewm`. Strikt lesend (Read, Grep, Glob). Ich habe nichts ausgeführt und nichts gemessen.
- **gelesen**: im Code gesehen.
- **vermutet**: aus dem Code geschlossen, nicht ausgeführt.
- **unklar**: nicht belegbar.

Gedächtnis: Der Snapshot war leer, ich habe nichts daraus verwendet.
Vorwissen: Abschnitte 1 bis 3 von `a-04-sicherheit-sonnet.md` (SEC-01 bis SEC-15). Davon habe ich nichts doppelt gemeldet. Ergänzungen sind als solche markiert.

Zur Herkunftsverfolgung habe ich ausserhalb des Pakets gelesen:
- `00-kern.js` (1–330, 440–600), `02-ui.js` (1–255), `06-modell.js` (422–451, 476–670), `07-dossier.js` (352–432), `12-text.js` (263–345), `34-fassungen.js` (215–315), `04-ablage.js` (676–696), `16-rahmen.js` (210–240), `40-export-pdf.js` (1754–1768).
- Dazu gezielte Mustersuchen in `08-medien.js`, `10-editor.js`, `13-objekte.js`, `15-schau.js`, `17-panel.js`, `20-app.js`, `42-export-pptx.js`, `68b-vorlagenpakete.js` und `original/lib/pdf-lib.min.js`.

## 1. Kurzfazit

- **Keine Funde «kritisch» oder «hoch».** 9 Funde: 1 mittel (SEC-81), 8 niedrig (SEC-82 bis SEC-89). SEC-89 ist eine Ergänzung zu SEC-06 des Vorberichts.
- **Keine ausnutzbare XSS-Stelle im Paket.**
  - Im Paket stehen 16 `innerHTML`-Stellen (2 konstante SVG, 14 auf `template`, davon 3 nur lesend) und 2 `insertHTML`-Stellen (maskiert).
  - `93-vergleich.js` zeigt fremden Text nur als Textknoten. Die HTML-Pfade dort enden in `LW.saeubern`.
- **Wichtigster Fund SEC-81:** `doc.sprache` geht unmaskiert in den Katalog des Handzettel-PDFs (PDF-Injektion). Der Wert wird nirgends geprüft. Dieselbe Ursache steht in `40-export-pdf.js:1762`, ausserhalb meines Pakets.
- **Widerspruch zum Vorbericht (Abschnitt 2, «Prototype Pollution: nichts gefunden»):** In meinem Paket gibt es zwei Stellen, an denen eine Id aus dem Dokument als Schlüssel dient und danach darauf geschrieben wird (SEC-82, SEC-83). Mit der Id `__proto__` wird `Object.prototype` beschrieben. Die gleiche Ursache steht in `12-text.js:328–340` (ausserhalb meines Pakets, nur diese Zeilen gelesen).
- **Datenabfluss nach aussen:** keiner. Im Paket gibt es genau einen `fetch` (`76-handzettel.js:155`, relative Adresse `schriften/InterVariable.woff2`). Sonst nichts: kein `window.open`, `postMessage`, `import()`, Zwischenablage oder `location`. Gespeichert wird nur Eigenes (Einstellungen, AutoText, eigene Wörter, Sonderzeichen).
- **Gut gelöst (gelesen):**
  - `LW.farbe` (`06-modell.js:168`) lässt nur `#RRGGBB` zu.
  - Die CSS-Erzeugung aus `doc.vorlagen` und `doc.stil` (`06-modell.js:564–667`) macht Zahlen, Farben, Ids und Schriftnamen sauber.
  - `normiere` in `72-uebergaenge.js` und `norm` in `73-animationen.js` prüfen jeden Wert gegen eine Positivliste oder eine Zahlgrenze.
  - Die Rechtschreib-, Stil- und AutoText-Funktionen schreiben über `E.domBefehl` (prüft `LW.gesperrt()`) oder `LW.aendern` (prüft Modus und Schutz).

## 2. Befunde

### SEC-81 · PDF-Injektion: `doc.sprache` geht unmaskiert in den Katalog des Handzettel-PDFs

- **Ort:** `ziel/src/js/76-handzettel.js:315`. Gleiche Ursache in `ziel/src/js/40-export-pdf.js:1762` (nicht mein Paket). Herkunft des Werts: `ziel/src/js/06-modell.js:447`.
- **Zitat:** `pdf.setLanguage(String(doc.sprache || 'de-CH'));`
- **Schwere:** mittel
- **Stand:** Code und Bibliotheksverhalten **gelesen**. Wirkung im PDF-Betrachter **vermutet**.
- **Beleg:**
  - `LW.migriere` setzt `doc.sprache` nur, wenn es leer ist (`06-modell.js:447`: `if (!doc.sprache) doc.sprache = 'de-CH';`). `pruefeProjekt` (`34-fassungen.js:224–282`) prüft es nicht.
  - pdf-lib schreibt `setLanguage` als rohe PDF-Zeichenkette in den Katalog. In `original/lib/pdf-lib.min.js:15` steht `.setLanguage=function(t){…this.catalog.set(e,na.of(t))}`. Die Klasse `na` schreibt `(`, den Rohwert und `)` ohne Maskierung (`copyBytesInto=function(t,e){return t[e++]=mr.LeftParen,e+=k(this.value,t,e),t[e++]=mr.RightParen,…}`; `toString` gibt `"("+this.value+")"`).
  - Eine `)` im Wert beendet die Zeichenkette. Danach kann man weitere Katalogeinträge schreiben, zum Beispiel eine Aktion beim Öffnen.
  - `setTitle` ist sicher: Es nutzt `PDFHexString.fromText` (gleiche Datei).
  - Der PPTX-Export prüft denselben Wert mit einem Muster (`42-export-pptx.js:1995`: `/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/`), der PDF-Export und der Handzettel nicht.
- **Auslöseweg:**
  1. Eine fremde `.lernwerk.json` trägt `"sprache": "de) …"`.
  2. Die Lehrperson öffnet sie und speichert einen Handzettel (oder PDF).
  3. Die Lehrperson erzeugt die Datei selbst und gibt sie an Lernende weiter. Ob deren Betrachter die Einträge ausführen (z. B. Acrobat mit PDF-JavaScript), hängt vom Betrachter ab.
- **Vorschlag:**
  - `doc.sprache` beim Import und vor jeder Ausgabe gegen das Muster aus `42-export-pptx.js:1995` prüfen, sonst `'de-CH'`.
  - Dafür einen gemeinsamen Helfer für PDF, Handzettel, PPTX und DOCX bauen.
  - Alle Stellen mit `PDFString.of(` und Dokumentwerten ansehen. `40-export-pdf.js:1313` und `:1341` (`PDFString.of(uri)` nach `sichereAdresse`) habe ich nicht geprüft.
- **Prüfung danach:** Dokument mit `sprache = "de) /X (y"` anlegen, Handzettel und PDF erzeugen. Im PDF darf `/X` nicht als Schlüssel im Katalog stehen (Test in Etappe 4 unter `ziel/tests/`).
- **Gegenprüfung:** offen

### SEC-82 · Prototype Pollution über die Formatvorlagen-Id im Lineal

- **Ort:** `ziel/src/js/79-lineal.js:47, 70–74, 112, 119`. Gleiche Ursache, grösserer Wirkungsbereich: `ziel/src/js/12-text.js:328, 333, 340` (nicht mein Paket).
- **Zitat:**
  - `if (!d || !id || !d.vorlagen[id]) return false;` (:47)
  - `var tv = doc.vorlagen[id]; if (!tv) return; felder.forEach(function (k) { if (aenderungen[k] === 0) delete tv[k]; else tv[k] = aenderungen[k]; });` (:70–74)
- **Schwere:** niedrig
- **Stand:** Code **gelesen**. Ablauf bis `Object.prototype` hergeleitet, **nicht ausgeführt**.
- **Beleg:**
  - Die Id stammt aus dem Absatzblock: `vid = f.block.vorlage` (:112), geprüft nur mit `!doc.vorlagen[vid]` (:119). Der Import prüft `block.vorlage` nicht (`34-fassungen.js:269–273`, `06-modell.js:428–451`).
  - Bei `vorlage: "__proto__"` ist `doc.vorlagen['__proto__']` das Objekt `Object.prototype` (wahr). Der Befehl `vorlage.einzug` schreibt dann `Object.prototype.einzugLinks`, `.einzugRechts` oder `.einzugErste`.
  - Die Werte sind begrenzt (−50 bis 150 mm). Weil `LW.vorlagenCss` (`06-modell.js:548–551`) sie für jede Formatvorlage ohne eigenes Feld erbt, bekommen alle Absätze solche Einzüge. Die Verschmutzung wird nicht gespeichert (`JSON.stringify` sieht nur eigene Felder), sie gilt bis zum Neuladen und für alle offenen Dokumente.
  - In `06-modell.js:69` gibt es schon die Hilfe `eigenes()` (Eigenschaftsprüfung). Sie fehlt hier.
- **Auslöseweg:** Fremde Projektdatei mit einem Absatz mit `vorlage: "__proto__"`. Das Lineal ist an, die Schreibmarke steht im Absatz, und die Person zieht eine Einzugsmarke oder bewegt sie mit den Pfeiltasten.
- **Vorschlag:**
  - Beim Import jede `block.vorlage` auf eine eigene Vorlage von `doc.vorlagen` abbilden, sonst `'standard'`.
  - An allen Lesestellen `LW.eigenes(doc.vorlagen, id)` statt `!doc.vorlagen[id]` nutzen, oder `doc.vorlagen` ohne Prototyp anlegen.
- **Prüfung danach:** Projektdatei mit `vorlage:"__proto__"` laden, Marke ziehen. Danach muss `Object.keys(Object.prototype).length === 0` gelten.
- **Gegenprüfung:** offen

### SEC-83 · Prototype Pollution über Block-Ids in den Prüfregeln

- **Ort:** `ziel/src/js/80-pruefregeln.js:88, 105, 108`
- **Zitat:** `var fg = fertige[kopfId] || (fertige[kopfId] = { it: mk, n: 0 }); eint.forEach(function (e) { if (e.text) fg.n++; });` mit `fertige = {}` (:88).
- **Schwere:** niedrig
- **Stand:** **gelesen**. Wirkung (`Object.prototype.n = NaN`) hergeleitet. Folgen in anderen Modulen **unklar**.
- **Beleg:**
  - `kopfId` ist `vorher.blockId`, `kopfIdAkt` oder `b.id` (:105), also eine Block-Id aus dem Dokument. Der Import ersetzt Ids nur, wenn sie keine Zeichenkette sind (`34-fassungen.js:270`).
  - Bei `__proto__` liefert `fertige['__proto__']` den Wert `Object.prototype`. Er ist wahr, und `fg.n++` schreibt `Object.prototype.n`. Der Wert ist `NaN`, weil `undefined++` `NaN` ergibt.
- **Auslöseweg:** Fremde Projektdatei. Eine Überschrift oder ein Kasten «Fertig, wenn» (`art: 'end'`, mindestens ein Eintrag mit Text) hat die Id `__proto__`. Dann genügt «Prüfregeln anzeigen» oder «Zeitbilanz» (beide rufen `lies(doc)`). Der Schalter «beim Schreiben zeigen» löst es ohne Klick aus.
- **Vorschlag:** Die Schlüsselobjekte durch `new Map()` ersetzen. Das betrifft `fertige`, `gz` (:143) und `gesehen` (:145). Besser die Ids beim Import auf `/^[\w-]{1,64}$/` prüfen oder neu vergeben (siehe SEC-06 und IDEE-81). Ids wie `__proto__` oder `constructor` verbieten.
- **Prüfung danach:** Projektdatei mit Kasten «Fertig, wenn» und Id `__proto__` laden, Prüfregeln öffnen. Dann muss `({}).n === undefined` gelten.
- **Gegenprüfung:** offen

### SEC-84 · Ein fremdes Dokument schreibt ohne Rückfrage und ohne Grenze in die persönliche Wortliste

- **Ort:** `ziel/src/js/89-sprache-rechtschreibung.js:55, 57–58, 77–83, 91–102, 135–136`. Speichergrenze: `ziel/src/js/04-ablage.js:690`.
- **Zitat:** `function docWoerter() { var d = LW.zustand.doc; return d ? sauber(d.eigeneWoerter) : []; }` (:57) und `LW.an('doc-geladen', function () { uebernimmAusDoc(); geaendert(); });` (:136).
- **Schwere:** niedrig
- **Stand:** **gelesen**. Laufzeit **vermutet**.
- **Beleg:**
  - Beim Laden jedes Dokuments gehen die Wörter aus `doc.eigeneWoerter` in die Liste der Person über und werden dauerhaft gespeichert (`schreibePerson` → `LW.ablage.wertSetzen`).
  - Geprüft wird nur die Form der Wörter (`WORTFORM`: Buchstaben, Bindestrich, Apostroph). Eine Obergrenze gibt es nicht. `doc.eigeneWoerter` kommt sonst nirgends vor (Suche über `src/js`).
  - Ein fremdes Dokument kann so Schreibfehler als «richtig» in alle Dokumente der Person tragen (bis 150'000 Zeichen JSON, danach lehnt `wertSetzen` ab).
  - Der Speicher im Arbeitsspeicher ist unbegrenzt. Jeder Aufruf von `SP.eigeneWoerter()` sortiert alle Wörter mit `localeCompare` (:55). Das passiert bei jedem `doc-geaendert` (:135 → `synchronisiere`). `person.indexOf(w)` je Dokumentwort (:79) ist quadratisch. Jedes Wort geht einzeln an Hunspell (`_Hunspell_add`, :99).
- **Auslöseweg:** Fremde Projektdatei mit einer langen Liste `eigeneWoerter`.
- **Vorschlag:**
  - Wörter aus dem Dokument nicht still übernehmen. Entweder nur auf Rückfrage («Dieses Dokument bringt N eigene Wörter mit. Übernehmen?»), oder nur im Dokument gelten lassen.
  - In `sauber()` höchstens z. B. 2000 Wörter und 40 Zeichen je Wort zulassen.
  - `doc.eigeneWoerter` beim Import kürzen.
- **Prüfung danach:** Datei mit 200 000 Wörtern laden. Bedienung bleibt flüssig, die Liste der Person ändert sich nicht ohne Zustimmung.
- **Gegenprüfung:** offen

### SEC-85 · Lineal: Schleifen über `doc.format.b` und `doc.format.h` ohne Obergrenze

- **Ort:** `ziel/src/js/79-lineal.js:88, 265, 342–346`
- **Zitat:** `for (var c = 0; c * 10 <= m.seiteMm; c++) {` (:265) und `for (var c = 0; c * 10 <= doc.format.h; c++) {` (:346).
- **Schwere:** niedrig
- **Stand:** **gelesen**. Endlosschleife bei Wert `Infinity` **vermutet**, ob die Seite dann trotzdem gezeichnet wird, ist **unklar**.
- **Beleg:**
  - `doc.format` wird beim Laden nur ersetzt, wenn es fehlt (`06-modell.js:437`). Die Zahlen werden nicht geprüft.
  - Das Lineal erzeugt je 10 mm ein Element (:265). Bei `format.b` im Millionenbereich entstehen Millionen DOM-Knoten.
  - JSON erlaubt `1e999`. `JSON.parse` macht daraus `Infinity`. Für `format.h = Infinity` läuft die Schleife in `zeichneSenkrecht` (:346) endlos, sobald `format.b` normal ist und eine Seite sichtbar ist (`px = r.height / Infinity = 0`). Für `format.b = Infinity` bricht `L.messung` vorher ab (`px = 0`).
  - Das Lineal ist aus, solange die Person es nicht einschaltet. Die Einstellung gilt aber für alle Dokumente (`LW.ablage.gemerkt('lineal')`, :17).
- **Auslöseweg:** Fremde Projektdatei mit extremem `format`. Danach öffnet die Person sie im Editor mit eingeschaltetem Lineal.
- **Vorschlag:** Beim Import `format.b`/`format.h` auf eine Zahl zwischen z. B. 20 und 5000 mm prüfen, sonst die Vorgabe nehmen. Zusätzlich im Lineal die Schleifen begrenzen (z. B. höchstens 600 Striche).
- **Prüfung danach:** Dokument mit `format.h = 1e999` und `format.b = 1e7` mit eingeschaltetem Lineal öffnen. Die Seite muss öffnen und `rauch.js` 0 `pageerror` zeigen.
- **Gegenprüfung:** offen

### SEC-86 · Laufzeit wächst quadratisch oder kubisch mit fremdem Text (Sammelfund)

- **Schwere:** niedrig. **Stand:** alles **vermutet** (aus dem Regelwerk der Muster und den Schleifen hergeleitet, nichts gemessen).
- **Auslöseweg:** Fremde Datei mit einem Absatz, einer Notiz oder einem Namen mit sehr langem, regelmässig gebautem Inhalt (ab etwa 100 000 Zeichen merklich). Die Person löst dann den Befehl aus oder exportiert. Folge: Der Browser-Tab hängt. Kein Datenverlust, keine Fremdwirkung.

| Ort | Auslöser im Text | Befehl oder Ablauf |
|---|---|---|
| `80-pruefregeln.js:62` (`ZITAT`, benutzt :66 und :258) | sehr viele `«` ohne `»` | Prüfregeln, Zeitbilanz |
| `81-stilsuche.js:42` (`ende`: `[ …]+(?=\n\|$)`) und :37 (`DU_RE`, Lookbehind) | lange Leerzeichenfolge mitten im Text, viele Weichtrennzeichen | Stilsuche |
| `88-sprache.js:29` (`split(/[.!?…]+(?:\s+\|$)/u)`) | sehr viele Satzzeichen ohne Leerraum | Lesbarkeit |
| `82-autotext.js:75` (`/\S+$/` bei jedem Tab und F3) | sehr langes Wort vor der Schreibmarke | Tab im Text |
| `76-handzettel.js:206–210` (`umbrechen`: je Zeile Messung ab dem vollen Rest, ungefähr kubisch) | langes Wort ohne Leerzeichen in den Notizen (ab ca. 10 000 Zeichen) | Handzettel «Notizenseiten» |
| `74-medien.js:207` (`while … measureText(t) … slice(0,-2)`) | sehr langer `name` des Medium-Rahmens (nicht begrenzt, anders als `m.name` mit 120 Zeichen, `34-fassungen.js:278`) | Export mit Ton-Kachel |
| `93-vergleich.js:142–143` (`match(WORT)` läuft vor der Grenze `GRENZEN.woerter`), `ordneZu` :261–289 | ein riesiger Absatz, oder sehr viele kurze Absätze | Vergleichen |
| `98-wellen.js:59–68` (`bereich()` durchsucht je Fund alle Blätter) | Absatz mit sehr vielen Textknoten und Fehlern | Wellenlinien |
| `89-sprache-rechtschreibung.js:277–284` (`SP.vorschlaege` je unterschiedlichem unbekanntem Wort, ohne Grenze) | Zehntausende verschiedene unbekannte Wörter | «Rechtschreibung prüfen» |

- **Vorschlag:** Längengrenzen je Einheit (z. B. 20 000 Zeichen), Muster ohne Rückverfolgung bauen (z. B. `«[^»\n]{0,300}»`), `bereich()` einmal durchlaufen. Gleiche Grenzen wie bei den Importen (`40 MB`, Vorbericht Abschnitt 2) für Einzelwerte ergänzen.
- **Gegenprüfung:** offen

### SEC-87 · Handzettel hat keine Fassungswahl und warnt nur vor Notizen (Ergänzung zu SEC-09)

- **Ort:** `ziel/src/js/76-handzettel.js:339–361, 363–397`. Voreinstellung: `ziel/src/js/07-dossier.js:411`.
- **Zitat:** `var doc = LW.fassung ? LW.fassung.fuerExport(d) : d;` (:346) und `'Notizenseiten enthalten deine Notizen. Gib sie nur weiter, wenn sie für Lernende gedacht sind.'` (:388).
- **Schwere:** niedrig
- **Stand:** **gelesen**
- **Beleg:**
  - Das Handzettel-Fenster zeigt keine Wahl «Welche Fassung?». Es gilt die Fassung, die vorher im Export eingestellt war, sonst «alle» (`F.wahl`, `07-dossier.js:411`).
  - Die Raster-Anordnungen (1 bis 9 Folien je Seite) enthalten dann auch Folien und Rahmen «Nur Lehrperson» und Lösungen, die nicht aus (`:171–179`).
  - Notizenseiten sind richtig gesperrt: `ohneNotizen()` (:170), geprüft in `H.speichere` (:342) und im Dialog (:373). `F.hat` zählt Notizen mit, `fuerExport` entfernt sie für «Lernende».
  - Ein Handzettel ist von Haus aus zum Austeilen gedacht, darum zählt der Fehlfall mehr als bei anderen Exporten.
- **Vorschlag:**
  - Im Handzettel-Fenster die Wahl «Fassung für Lernende / für die Lehrperson / alles» zeigen, mit Voreinstellung «Lernende», wenn das Dokument Fassungsmarken oder Notizen hat.
  - Den Hinweis auf Lösungen und «Nur Lehrperson» erweitern.
  - Wirkt zusammen mit IDEE-07 des Vorberichts.
- **Gegenprüfung:** offen

### SEC-88 · Schwebendes Fenster: Der Modus «Lernende» geht beim Umbau verloren, danach stehen die Sprechernotizen im Fenster

- **Ort:** `ziel/src/js/78-schwebe.js:208, 332–345, 405–411`. Ursache: `ziel/src/js/16-rahmen.js:216–224`.
- **Zitat:** `var text = LW.zustand.modus !== 'lernende' && typeof seite.notizen === 'string' ? seite.notizen.trim() : '';` (:208)
- **Schwere:** niedrig
- **Stand:** Code **gelesen**. Verhalten nach dem Neuladen **vermutet** (die App-Schnittstelle habe ich nicht gesehen, laut Kopfkommentar ist das Modul in der echten App ungeprüft).
- **Beleg:**
  - Das Fenster blendet Notizen im Modus «Lernende» aus (:208).
  - `wechsle('fenster')` baut das Fenster um, die Seite lädt neu. `LW.zustand.modus` steht nur im Arbeitsspeicher (`16-rahmen.js:220`) und ist nach dem Neuladen wieder «bearbeiten». `aktivFenster()` (:405) prüft den Modus nicht.
  - Die gleiche Person kann den Modus ohnehin wechseln (SEC-15, keine Zugriffskontrolle). Es ist also kein neuer Rechtegewinn, nur eine Stelle, an der das Werkzeug seine eigene Absicht (:208) selbst bricht.
- **Vorschlag:** `aktivFenster()` im Modus «Lernende» ablehnen, oder den Modus in `LW.ablage.merke('schwebe', …)` mitführen und nach dem Neuladen wiederherstellen.
- **Gegenprüfung:** offen

### SEC-89 · Ergänzung zu SEC-06: weitere Selektoren mit Ids aus dem Dokument

- **Ort:** `ziel/src/js/73-animationen.js:28, 39, 41`; `ziel/src/js/81-stilsuche.js:205`. Beide gehen über `E.seiteEl` (`10-editor.js:254`, im Vorbericht nicht genannt).
- **Zitat:** `function sel(id) { return String(id).replace(/["\\]/g, ''); }` (73:28). `sEl.querySelector('p[data-block="' + f.blockId + '"]')` (81:205).
- **Schwere:** niedrig
- **Stand:** **gelesen**. Wirkung (`SyntaxError`) **vermutet**.
- **Beleg:**
  - `73-animationen.js` entfernt `"` und `\`. Ein Zeilenumbruch in `ziel` oder `absatz` macht den Selektor trotzdem ungültig. Die Aufrufer fangen den Fehler ab (`15-schau.js:157`). Folge: Die Animation der Folie fällt aus.
  - `81-stilsuche.js:205` und `E.seiteEl` verketten die Id ohne Schutz. Folge: Der Sprung «Zeigen» wirft einen Fehler.
  - Es gibt keinen Weg zu Code, nur zum Funktionsausfall.
- **Vorschlag:** Wie bei SEC-06: Ids beim Import prüfen. Zusätzlich an diesen Stellen `CSS.escape` nutzen.
- **Gegenprüfung:** offen

## 3. Antworten auf die «besonders ansehen»-Punkte

- **`74-medien.js`** (gelesen, ganz):
  - Die Dateiart wird beim Einfügen mit einer Positivliste geprüft (`ERLAUBT`, :14). Aus einem Projekt kommen Medien nur mit Typ-Positivliste und Base64-Zeichen (`34-fassungen.js:278`).
  - Abgespielt wird über `LW.medien.url` (`blob:`-URL, `08-medien.js:94`) oder `dataUrl` (nur Vorschaubild für `<img>` und `poster`).
  - Es gibt keine Netzquelle und kein `innerHTML` mit Dokumentwerten (die zwei `innerHTML` sind konstante SVG, :162 und :167).
  - `alt`, `name` und `mime` gehen nur als `textContent` oder Attributwert in die Seite. Offen ist nur `male()` (SEC-86).
  - `start: 'auto'` aus dem Dokument spielt beim Vorführen von selbst ab. Das ist Absicht und für den Browser meist gesperrt.
- **`76-handzettel.js`** (gelesen, ganz):
  - Ein `fetch`, konstant und gleicher Ursprung.
  - Es baut ein PDF (pdf-lib), kein HTML. Funde: SEC-81, SEC-86, SEC-87.
  - Der Dateiname entfernt Pfadzeichen und Steuerzeichen (:336).
  - `woff2ZuTtf` verarbeitet nur die eigene Schriftdatei.
- **`83-grafik.js`** (gelesen, ganz): enthält kein SVG, kein HTML und keinen Netzzugriff. Es sind Hilfsfunktionen für Diagramm und Formel (`G.finde`, `G.einfuegen`, `G.ersetzen`). Die Daten `block.diagramm` und `block.formel` verarbeitet es nicht, das tun `84-diagramme.js` und `85-formeln.js` (anderes Paket). Der Befehlsname kommt nur aus der Anmeldung (`ARTEN[feld].befehl`).
- **`93-vergleich.js`** (gelesen, ganz): Fremder Text wird nie als HTML gezeigt.
  - Die Anzeige (`zeichne`, `teilEl`, :777–828) und der Dialog (:830–890) bauen nur mit `createTextNode` oder `ui.el`-Texten.
  - HTML entsteht nur in `V.alsDokument` (neues Dokument). Dort enden `markiert`, `ganzMarkiert` und der Fussabschnitt in `LW.saeubern` (:531, :578, :667). Die `template`-Zwischenschritte sind inert.
  - Rechte: Der Vergleich ist im Modus «Lernende» gesperrt (`grundGesperrt`, :682–686). Das neue Dokument behält `schutz` des Originals (nicht entfernt).
- **`82-autotext.js` und `80-pruefregeln.js`** (RegExp):
  - `new RegExp` steht an 8 Stellen (`80-pruefregeln.js:247, 248, 259, 445, 526, 531`; `81-stilsuche.js:41, 42, 47`). Alle Muster stammen aus Konstanten, aus `80-pruefregeln-daten.js:521` (`quelle-format`, konstant) oder aus `maske()` (:509) bzw. `wortMuster()` (`81-stilsuche.js:36`).
  - Nutzereingabe landet nie unmaskiert in einem Muster. ReDoS siehe SEC-86.
  - Texte aus AutoText gehen nur über `insertText` oder `LW.esc` ins Dokument (:97–102).
- **`78-schwebe.js`**: Alle Zugriffe auf die Desktop-Schnittstelle laufen über `LW.app.roh()` und fragen die Rechte `overlay` und `shortcuts` vorher an (`brauche`, :47). Ausgelöst wird nur per Befehl und Dialog. Es gibt einen Notausgang (`Alt+Shift+X`). Zustand: nur Einstellungen. Fund: SEC-88.
- **`99-start.js`**: 7 Zeilen, ruft nur `LW.start()`. Es liest weder `location.hash` noch `location.search`. URL-Verarbeitung im ganzen Code: `03-glas.js:26` (`?glas=voll`, nur ein Wahrheitswert) und `49-beamer.js:282` (Vorbericht, Abschnitt 2). Der Fehlertext geht über `insertAdjacentText` (:5), also nur als Text.
- **`68c-vorlagenpakete-daten.js` und `69-seitenvorlagen-daten.js`** (Datentabellen):
  - 68c: Zeilen 13 bis 67 sind reine Daten (Zeilen 13–16 und 67 habe ich ganz gelesen). Die Zeilen 17 bis 66 habe ich nur per Muster überflogen: 0 Treffer für `url(`, `javascript`, `<`, `data:`, `http`, `__proto__`, `constructor`, `href`/`src`/`style`/`svg`/`medienId` als Schlüssel; der einzige `html`-Wert ist `"BKU1 | BaD"` (Zeile 15); Schriften nur aus den 9 bekannten Namen. Der Code (:1–12, :68–101) ist ganz gelesen und arbeitet nur auf Konstanten.
  - Weg ins DOM: 68c liefert `LW.vorlagenpakete.daten` (:95–100). `68b-vorlagenpakete.js` legt daraus `doc.vorlagen`, `doc.stil` und `doc.master` an (Blocktexte über `LW.saeubern`, 68b:171). Angezeigt wird per CSS: `LW.vorlagenCss` und `stilCss` (`06-modell.js:564–667`). Dort sind Zahlen mit `zahlIn`/`+` gezwungen, Farben mit `LW.farbe` auf `#RRGGBB` beschränkt, Ids auf `[a-zA-Z0-9_-]` gekürzt und Schriftnamen auf `[a-zA-Z0-9 _-]` gekürzt (gelesen). Dieselbe Strecke bedient fremde Felder aus Projektdateien: kein Fund.
  - 69-daten: nur Texte und Strukturangaben. `69-seitenvorlagen.js` maskiert alles mit `esc()` (`& < >`) und baut Blöcke über `LW.neuerBlock`.

## 4. Abdeckung

«Senken» = Stellen, an denen Dokument-, Speicher- oder Nutzerwerte in `innerHTML`, `insertHTML`, Attribute, Stil, Selektoren, `RegExp`, Objektschlüssel, PDF-Bytes, Netz oder Desktop-Schnittstelle gelangen können. Die erste Zahl ist exakt gezählt (HTML-Senken), die zweite eine Näherung beim Lesen («ca.»).

| Datei | Zeilen | ganz gelesen | Senken (HTML / weitere) | Ergebnis |
|---|---|---|---|---|
| 68c-vorlagenpakete-daten.js | 101 | teilweise: Code und Zeilen 13–16, 67 ja; Zeilen 17–66 nur per Muster | 0 / ca. 3 | kein Fund (konstant) |
| 69-seitenvorlagen-daten.js | 71 | ja | 0 / 0 | kein Fund |
| 69-seitenvorlagen.js | 190 | ja | 0 / ca. 9 | kein Fund |
| 72-uebergaenge.js | 281 | ja | 0 / ca. 10 | kein Fund (alles über `normiere`) |
| 73-animationen.js | 442 | ja | 0 / ca. 11 | SEC-89 |
| 74-medien.js | 396 | ja | 2 (konstant) / ca. 12 | SEC-86 (Teil) |
| 75-zeichnen.js | 352 | ja | 0 / ca. 15 | kein Fund |
| 76-handzettel.js | 410 | ja | 0 / ca. 9 | SEC-81, SEC-86, SEC-87 |
| 78-schwebe.js | 440 | ja | 0 / ca. 20 | SEC-88 |
| 79-lineal.js | 378 | ja | 0 / ca. 26 | SEC-82, SEC-85 |
| 80-pruefregeln.js | 774 | ja | 0 / ca. 26 | SEC-83, SEC-86 |
| 81-stilsuche.js | 295 | ja | 3 + 1 Schreibstelle / ca. 20 | SEC-86, SEC-89 |
| 82-autotext.js | 198 | ja | 2 insertHTML (maskiert) / ca. 9 | SEC-86 (Teil) |
| 83-grafik.js | 168 | ja | 0 / ca. 4 | kein Fund |
| 88-sprache.js | 255 | ja | 0 / ca. 17 | SEC-86 (Teil) |
| 89-sprache-rechtschreibung.js | 464 | ja | 3 + 1 Schreibstelle / ca. 28 | SEC-84, SEC-86 |
| 93-vergleich.js | 899 | ja | 8 / ca. 27 | keine XSS; SEC-86 (Teil) |
| 94-sonderzeichen.js | 115 | ja | 0 / ca. 4 | kein Fund |
| 98-wellen.js | 315 | ja | 0 / ca. 6 | kein Fund (SEC-86 klein) |
| 99-start.js | 7 | ja | 0 / 1 | kein Fund |
| **Summe** | **6551** | | **18 (davon 6 nur lesend, 2 konstant) + 2 insertHTML** | |

## 5. Was mir ausserdem aufgefallen ist

- **Dieselbe Ursache wie SEC-82 an der Haupt-Oberfläche** (nicht mein Paket, nur die Zeilen gelesen): `12-text.js:328` (`d.vorlagen[opt.vorlage]`), `:333` (`var v = d.vorlagen[id]`) und `:340` (`doc.vorlagen[id][feld] = w`). Hier ist `id = LW.zielVorlage()` (:302 prüft nur `d.vorlagen[akt]`). Die Menüband-Knöpfe für Schrift, Grösse, Farbe und Zeilenabstand würden bei einem Absatz mit `vorlage: "__proto__"` `Object.prototype.schrift`, `.groesse`, `.farbe` oder `.zeilenhoehe` setzen. Das ist leichter erreichbar als das Lineal. Der Besitzer des Pakets sollte nachsehen. `93-vergleich.js:656` prüft `!d.vorlagen[b.vorlage]` auf dieselbe Art.
- **Dieselbe Ursache wie SEC-81 im PDF-Export:** `40-export-pdf.js:1762`.
- **`LW.SCHRIFT_ERSATZ[n]`** (`06-modell.js:561`): Bei `n = 'constructor'` oder `'__proto__'` landet Funktions- oder Objekttext im CSS. Die Deklaration fällt weg, die Klammern bleiben ausgeglichen. Ein Ausbruch ist nicht erkennbar (vermutet, CSS-Parser nicht geprüft).
- **`83-grafik.js:20–28`:** `G.bearbeitenOk()` und `G.aktiv()` prüfen `doc.schutz` nicht, nur Modus und `nurLesen`. Das Schutzziel hält nur, weil `LW.aendern` im geschützten Dokument ablehnt (`00-kern.js:491`). Vorher wird das PNG schon in der Ablage gespeichert (:88, :110), es bleiben verwaiste Medien.
- **`78-schwebe.js:69, 78, 101`:** Die gespeicherten Fensteroptionen (`vorher`) gehen ungeprüft an `setOptions`. Beschreiben kann sie nur Code im selben Ursprung (mit `full-access`, siehe SEC-01).
- **Tote Stelle:** `80-pruefregeln.js:264` (`phrasenListe`) wird nirgends benutzt.
- **IDEE-81:** Eine zentrale Eingangsprüfung für fremde Dokumente (`LW.migriere` oder `pruefeProjekt`) würde SEC-06, SEC-81, SEC-82, SEC-83, SEC-85 und SEC-89 an der Wurzel lösen: Ids `/^[\w-]{1,64}$/`, `sprache` gegen das PPTX-Muster, `format` und `raender` als Zahlen in festen Grenzen, `block.vorlage` nur auf eigene Vorlagen, Listenlängen begrenzen.
- **IDEE-82:** Ein Playwright-Test «feindliche Projektdatei» in Etappe 4 (`ziel/tests/`): Datei mit Ids `__proto__`, `sprache` mit `)`, `format.h = 1e999`, Animation mit Zeilenumbruch in `ziel`, `eigeneWoerter` mit 200 000 Einträgen. Erwartet: `Object.keys(Object.prototype).length === 0`, 0 `pageerror`, keine fremden Einträge im Handzettel-PDF, die Wortliste der Person bleibt unverändert.

## 6. Was ich nicht geprüft habe

- **Ausführung:** Nichts gestartet, nichts gemessen (kein Browser, kein Node). Alle Wirkungen (Verschmutzung von `Object.prototype`, Laufzeiten der Muster, Endlosschleife bei `Infinity`, PDF-Betrachter) sind aus dem Code hergeleitet.
- **Browser- und Betrachterverhalten:** CSS-Parser, `CSS.highlights`, Autoplay-Regeln, Acrobat/PDF-JavaScript, `localeCompare`-Kosten.
- **68c-Daten:** Die Zeilen 17–66 (50 Zeilen) nur per Muster, nicht Zeile für Zeile.
- **Fremdcode:** `pdf-lib` nur an den Stellen `setLanguage`, `setTitle`, `PDFString`. `hyphen`, `hunspell-wasm`, `fontkit` gar nicht (gehört zu `86-sprache-lib.js` und `original/lib/`).
- **Ausserhalb des Pakets nur punktuell:** `12-text.js` (Zeilen 263–345), `40-export-pdf.js` (1754–1768 plus Suche), `06-modell.js` (nur die genannten Bereiche), `34-fassungen.js` (215–315). Andere Importe (Word, PPTX, HTML, Lernpfad) nicht.
- **Nicht gelesen, weil nicht im Paket:** `80-pruefregeln-daten.js` (nur die Zeilen 521–522), `80-pruefregeln-lp.js`, `87-sprache-daten.js`, `84-diagramme.js`, `85-formeln.js`, `84b-mermaid.js`, `08-medien.js` (nur Mustersuche), `15-schau.js` (nur die Aufrufstellen), `17-panel.js` (nur die Hinweis-Zeile).
- **Die echte App-Schnittstelle** (`LW.app.roh()`, Rechte «overlay» und «shortcuts») und die Artefakt-Laufzeit.
- **Ob Fremdbibliotheken** bei präparierten Wörtern (Hunspell-WASM) oder präparierten Daten Fehler zeigen.

## 7. Was ich für unklar halte

- **SEC-81:** Ob und welche PDF-Betrachter einen so eingeschleusten Katalogeintrag ausführen (Acrobat mit PDF-JavaScript, andere nicht), ist abhängig von Betrachter und Einstellung. Die Schwere «mittel» gilt unter der Annahme, dass mindestens ein verbreiteter Betrachter ihn ausführt.
- **SEC-83:** Was `Object.prototype.n = NaN` in anderen Modulen auslöst (z. B. `for…in`-Schleifen oder `if (x.n !== undefined)`), habe ich nicht untersucht.
- **SEC-85:** Ob die Seite bei `format.h = Infinity` überhaupt gezeichnet wird, und ob `format.b` wirklich nirgends sonst begrenzt wird (ich habe nur `06-modell.js:428–451` und `34-fassungen.js:224–282` gelesen).
- **SEC-88:** Ob `LW.app.roh()` und `setOptions` in der echten App so wie im Nachbau arbeiten (der Kopfkommentar in `78-schwebe.js` sagt selbst «in der echten App ungeprüft»).
- **SEC-84:** Ob die Übernahme der Wörter aus dem Dokument für alte Dokumente gewollt bleiben muss (der Kommentar `89-sprache-rechtschreibung.js:46–48` nennt Migration älterer Dokumente). Die Frage an den Auftraggeber: Soll sie auch für fremde Dateien still gelten?
- **Ob der Vorbericht** an anderen Stellen noch Prototype Pollution übersehen hat. Ich habe nur mein Paket und die drei genannten Zeilen in `12-text.js` mit diesem Blick gelesen.
