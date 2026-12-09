<!-- Rohbericht des Subagenten #4b Paket 3 (Sonnet), unverändert. Befund des Subagenten, Nachprüfung durch A siehe docs/etappe-2-funde-a.md. 786 228 Tokens, 149 Aufrufe. Der Lauf wurde durch einen Neustart des Containers unterbrochen und fortgesetzt, die Dauer ist deshalb nicht sauber ablesbar. -->

# Etappe 2, Welle 1b: Funde Sicherheit (Prüfer #4b, Paket 3 von 4)

Branch `claude/quirky-cannon-tbkewm`. Strikt nur lesend (Read, Grep, Glob), keine Datei geändert. **Gemessen habe ich nichts.** Alles ist **gelesen** oder **vermutet**; was ich nicht weiss, heisst «unklar». IDs ab SEC-61. Die Gegenprüfung steht überall auf «offen».

**Stand nach dem Neustart:** Das Lesen war abgeschlossen. Danach habe ich die Zeilenzahlen (8 318 in 25 Dateien) und sieben Schlüsselzitate neu abgeglichen: alles unverändert. Neu nachverfolgt habe ich nur noch die Aufrufer von `D.htmlStellen` (korrigiert SEC-65 und die Antwort zu «Suche/Ersetzen»).

## 1. Kurzfazit

- **Gelesen:** alle 25 Dateien, 8 318 Zeilen, Zeile für Zeile. Ausnahme: drei lange Datenzeilen in `58-vorrat.js` (nur Anfang, Ende und Mustersuche, siehe Abdeckung). Zusätzlich las ich gezielt Ausschnitte in Nachbardateien, um Herkunft und Bereinigung zu verfolgen (Abschnitt 8).
- **Funde:** 8 (SEC-61 bis SEC-68): 1 mittel (SEC-62), 7 niedrig. Keiner kritisch, keiner hoch.
- **Kein XSS-Weg gefunden.** Alle 12 schreibenden `innerHTML`-Stellen des Pakets sind unkritisch: 5 nach `LW.saeubern`, 4 in inerte `template` (dort wird nur Text gelesen), 3 Konstanten. `ui.el` mit `html:` kommt im Paket nicht vor, ebenso kein `new RegExp`, `eval`, `new Function`, `fetch`, `XMLHttpRequest`, `window.open`, `postMessage`, `sendBeacon`.
- **Wichtigster Fund:** SEC-62. Die Id des Hauptrahmens einer Lernpfad-Seite kommt ungeprüft aus dem Dokument. Sie kann die Elemente `lw-dialoge` und `lw-toasts` des Werkzeugs verdecken, die im Gerüst hinter `#lw-seiten` stehen (Dialoge und Meldungen landen dann in der Seite).
- **Prototype Pollution** (SEC-61): an drei Stellen, mit Schlüsseln aus dem Dokument. Ein Weg zu Code-Ausführung ist nicht gefunden.
- **Datenabfluss:** keine Netzstelle im Paket. Die Zwischenablage wird nur gelesen (reiner Text, `59-lernpfad.js:246`). Dauerhaft gespeichert werden: Oberflächen-Merker (`LW.ablage.merke`: Werkzeuggruppe, Absatzmarken) und die Sammlung «Bausteine» (`57-bausteine.js:125`).
- **Rechte:** Alle Änderungen am Dokument laufen über `LW.aendern`, das Modus und Schutz prüft (`00-kern.js:489-491`). Ausnahmen sind nur vorübergehende, wiederhergestellte Zustände beim Zeichnen (`67b-muster.js:334-337`, `67b-musteransicht.js:65-75`). Ein Befehl ohne Modusprüfung: SEC-68.
- **15 Dateien ohne Befund**, 10 mit Befund (siehe Abdeckung).

| ID | Ort | Schwere | Stand |
|---|---|---|---|
| SEC-61 | `52-fussnoten.js:126`; `67b-musteransicht.js:22,49,137`; `67b-muster.js:124,145`; `68-designs.js:93` | niedrig | Code gelesen, Wirkung vermutet |
| SEC-62 | `59-lernpfad.js:182` | mittel | Code gelesen, Wirkung vermutet |
| SEC-63 | `59-lp-export.js:340`; `59-lernpfad.js:180`; `62-formen.js:501`; `58-werkzeugleiste.js:424-427` | niedrig | gelesen, Wirkung vermutet |
| SEC-64 | `59-lp-export.js:110` | niedrig | Muster gelesen, Laufzeit vermutet |
| SEC-65 | `59-lp-export.js:457-467` | niedrig | gelesen, Wirkung unklar |
| SEC-66 | `58-werkzeugleiste.js:439`; `59-lernpfad.js:483`; `59-lp-suchen.js:43,44` | niedrig | gelesen |
| SEC-67 | `59-lp-export.js:326-335,430-435`; `59-lernpfad.js:17-22` | niedrig | gelesen, Wirkung vermutet |
| SEC-68 | `57-bausteine.js:343-346` | niedrig | gelesen |

## 2. Schwerpunkt: Nachbarn von SEC-03 (Lernpfad)

- **Export als HTML.** In den Dateien, die `LW.lpZeichner`, `lpExport`, `lpPdf` oder `lpSuchen` benutzen (Suche über `ziel/src/js`), steht kein HTML-Export für Lernpfad-Dossiers. Gelesen habe ich `49-lp-frei.js` und `59-lp-einfuegen.js` nicht.
  - Exportiert wird nach Word und PowerPoint über `LW.lpExport.flach` (`59-lp-export.js:345-363`; Aufrufer `45-export-word.js:2300`, `42-export-pptx.js:1991`) und nach PDF über `59-lp-pdf.js`.
  - Rohes HTML (`html_legacy`, `props.html`) geht in Word und PowerPoint nur als Text: `legacyAbsaetze` parst in ein `<template>` (inert), übernimmt Text mit `esc` und nur `<b>`, `<i>`, `<u>`, `<br>` (`:105-144`), danach `LW.saeubern` (`:154`). **Im Export bleibt kein aktiver Inhalt.** gelesen.
  - Eine HTML-Datei als Ausgabe gibt es nur beim HTML-Dossier 1:1 (`35-htmldossier.js:125`, nicht mein Paket, laut Vorbericht Iframe ohne Skripte).
- **PDF über SVG und foreignObject** (`59-lp-pdf.js:104-170,183-205`). Der Klon der schon gezeichneten (bereinigten) Seite wird mit `XMLSerializer` in ein SVG gelegt. Das SVG wird als `data:image/svg+xml` in ein `Image` geladen und auf eine Leinwand gezeichnet. CSS steht in `<![CDATA[…]]>`, ein enthaltenes `]]>` wird maskiert (`:100`). Die übrigen Werte sind berechnete Werte (`getComputedStyle`) oder Zahlen. Rohes HTML erreicht diesen Weg nur nach `bereinige`. **Kein Befund.** Der Schutz vor Skripten und Netz im SVG hängt am Browser («SVG als Bild führt nichts aus und lädt nichts», nicht ausprobiert), nicht an einer Bereinigung im Code.
- **Suche und Ersetzen.**
  - `59-lp-suchen.js` ist unauffällig, ausser den Selektoren (SEC-66). Die Suche (`32-suchen.js:30`) übergibt lp-Blöcke an `LW.lpSuchen.einheiten`. Das überspringt rohe Stellen ohne Zeiger (`59-lp-suchen.js:17`). Ersetzen erreicht rohes HTML also nicht.
  - Rohe Stellen erreichen `setze` über andere Aufrufer von `D.htmlStellen`: SEC-65.
- **CSS aus dem Dossier.**
  - `L.css` (`59-lernpfad.js:150-157`) reicht `Z.css` durch. `Z.css` schreibt per CSSOM neu (`begrenzeDossierCss`, `59-lp-zeichner.js:1248-1269`). `deklarationen` verwirft `url(`, `@import`, `expression` (`:1230-1245`). `10-editor.js:264` setzt das Ergebnis per `textContent`. gelesen.
  - Bilder aus Medien kommen als `url("data:…")` hinein (`:1171`). Typ und Base64 der Projektdatei sind per Positivliste geprüft (`34-fassungen.js:278`). Ein `"` im Typ kann nur die Deklaration ungültig machen, weil `(`, `)`, `:` im erlaubten Zeichensatz fehlen.
  - Die Roh-Bereinigung `bereinige` selbst (`59-lp-zeichner.js:125-198`) habe ich gelesen, aber nicht auf Umgehungen untersucht (nicht mein Paket, Vorbericht SEC-03). Auffällig ist nur: Sie entfernt `id` mit Vorsilbe `lw-` aus Roh-HTML (`:181`). Die Seiten-Id an anderer Stelle bekommt diese Prüfung nicht (SEC-62).

## 3. Befunde

### SEC-61 · Prototype Pollution: Schlüssel aus dem Dokument gehen als `obj[schlüssel].feld = wert` auf Standard-Objekte

- **Ort:**
  - (a) `ziel/src/js/52-fussnoten.js:126`
  - (b) `ziel/src/js/67b-musteransicht.js:22,49,137` und `ziel/src/js/67b-muster.js:124,145`
  - (c) `ziel/src/js/68-designs.js:93`
- **Zitate:**
  - (a) `var o = d.fussnoten[opt.id] || {}; o.html = textZuHtml(wert); d.fussnoten[opt.id] = o;`
  - (b) `return d.muster && d.muster[id] ? d.muster[id] : null;` (67b-musteransicht.js:22) · `m.elemente = klon(s.rahmen).map(function (r) {…` (:49) · `holeOderLege(dd, k).hintergrund = sel.value === '' ? null : sel.value;` (:137) · `doc.muster[id].name = name;` (67b-muster.js:124) · `doc.muster[id].basis = basis;` (:145)
  - (c) `Object.keys(df).forEach(function (id) { var v = doc.vorlagen[id]; if (v && String(v.farbe || '').toUpperCase() === String(df[id]).toUpperCase()) v.farbe = kernFarbe(id); });`
- **Schwere:** niedrig (kein Weg zu Code-Ausführung gefunden; Nutzeraktion nötig; der Wert ist fest oder vom Nutzer getippt)
- **Stand:** Code **gelesen**, Wirkung **vermutet**
- **Beleg:** `JSON.parse` legt `__proto__` als eigenen Schlüssel an. Fehlt der Schlüssel im Zielobjekt, liefert `obj['__proto__']` `Object.prototype`. Das ist «wahr», also greifen `|| {}` und `? :` nicht, und die Zuweisung setzt eine Eigenschaft auf `Object.prototype`.
  - (a) `LW.saeubern` lässt `data-*` an `<span>` durch (`00-kern.js:191`, Vorbericht SEC-05). `D.index` nimmt `data-lw-fn` als Id (`07-dossier.js:122`), `finde(opt.id)` findet sie (`52-fussnoten.js:29`). Folge: `Object.prototype.html` ist der Text, den die Nutzerin im Dialog «Fussnote bearbeiten» tippt (bereinigt). Das Hinweisfenster «Fussnote … hat noch keinen Text. Doppelklick auf die Ziffer öffnet sie.» (`52-fussnoten.js:211`) führt dorthin.
  - (b) Eine Seite mit `"musterSeite": "__proto__"` plus `"muster": {}`. Die Musteransicht steht beim Öffnen offen (`67b-musteransicht.js:194`). «Musteransicht schliessen» setzt `Object.prototype.elemente` auf die Rahmenliste der Seite (Inhalt vom Angreifer). Die Leiste (`:140-192`) bietet für diese Seite «Hintergrund», «Umbenennen», «Beruht auf» an: weitere Eigenschaften (`hintergrund`, `name`, `basis`).
  - (c) `designFarben: {"__proto__": ""}` plus `design` oder `farben` am Dokument. «Design entfernen» setzt `Object.prototype.farbe = '#2C100E'`.
  - **Gadget:** keines gefunden. Im Paket gibt es kein `for … in`. `ui.el` liest nur eigene Schlüssel (`02-ui.js:10`). `D.htmlStellen` prüft `b.typ` (`07-dossier.js:52-69`). Im Gesamtcode habe ich nicht danach gesucht.
- **Auslöseweg:** fremde `.lernwerk.json` (`34-fassungen.js:249-273` prüft diese Felder nicht). Für (a) vermutlich auch Einfügen aus einer fremden Webseite (`LW.saeubern` lässt `data-*` durch; Einfügeweg `10-editor.js:1021` nicht nachgelesen).
- **Vorschlag:** Die Maps (`doc.fussnoten`, `doc.muster`, `doc.designFarben`, `doc.vorlagen`) vor dem Schreiben mit `Object.prototype.hasOwnProperty.call` prüfen oder mit `Object.create(null)` führen. Beim Projektimport Ids und Schlüssel auf `/^[\w-]{1,64}$/` prüfen und `__proto__`, `constructor`, `prototype` ablehnen (IDEE-05 des Vorberichts, IDEE-61).
- **Prüfung danach:** Testdokument mit den drei Schlüsseln, jede Aktion ausführen. Danach müssen `({}).html`, `({}).elemente`, `({}).farbe` `undefined` sein.
- **Gegenprüfung:** offen

### SEC-62 · Id des Hauptrahmens einer Lernpfad-Seite kommt aus dem Dokument (verdeckt `lw-dialoge`, `lw-toasts` und weitere)

- **Ort:** `ziel/src/js/59-lernpfad.js:182` (daneben `:183` als Attribut)
- **Zitat:** `haupt.id = seite.lp.id || seite.id;`
- **Schwere:** mittel
- **Stand:** Zuweisung, Gerüst und Abfragen **gelesen**, Wirkung **vermutet**
- **Beleg:**
  - Im Gerüst steht `#lw-app` (`20-geruest.html:60`) mit `#lw-seiten` (`:113`). Danach folgen im selben Gerüst unter anderem `lw-zoomleiste` (`:115`), `lw-panel` und `lw-panel-inhalt` (`:123,129`), `lw-status` (`:139`), `lw-dialoge` (`:154`), `lw-menues` (`:155`), `lw-toasts` (`:156`) und `lw-ansage-alarm` (`:157`). `document.getElementById` liefert das erste Element in Dokumentreihenfolge. Hat der Hauptrahmen einer Seite diese Id, findet das Werkzeug ihn statt des echten.
  - Gelesen habe ich die Zugriffe für Dialoge und Meldungen: `ui.dialog` hängt jeden Dialog an `document.getElementById('lw-dialoge') || document.body` (`02-ui.js:304`), `ui.toast` an `document.getElementById('lw-toasts')` (`02-ui.js:94`). Die übrigen Ids habe ich nicht Zugriff für Zugriff geprüft.
  - Folge für Dialoge: Sie liegen dann innerhalb von `#lw-app`. Solange ein Dialog offen ist, setzt das Werkzeug `#lw-app` auf `inert` (`02-ui.js:269-277`), der Dialog ist dann selbst nicht bedienbar. Er steckt ausserdem in der Lernpfad-Seite, deren Dossier-CSS (Vorsatz `.lw-lp.lw-lp.lw-lp`, `59-lp-zeichner.js:24`) ihn umgestalten kann. Ein Neuzeichnen der Seiten (`10-editor.js:268`) räumt ihn weg.
  - Ebenso Namen, die der Code als «Bibliothek schon geladen» liest, solange die Bibliothek fehlt (`JSZip`, `PDFLib`, …; Vorbericht SEC-03 b).
  - **Weg ins Dokument:** Der HTML-Import vergibt Ids `'p_' + pid` (`48-lp-import.js:1397`), das ist sicher. Die Projektdatei übernimmt `seiten[].id` und `seiten[].lp` ungeprüft: nur `typeof s.id !== 'string'` wird geprüft (`34-fassungen.js:266`). `59-lp-zeichner.js:1082` setzt `haupt.id = seite.id` ebenso (anderes Paket, im Editorweg nicht benutzt).
- **Auslöseweg:** fremde `.lernwerk.json` mit `doc.lernpfad` und einer Seite `{"id":"lw-dialoge", "lp":{…}, …}`.
- **Vorschlag:** Die Id nie unverändert aus dem Dokument setzen. Entweder weglassen (`data-lp-seite` genügt, `:183`) oder `'p_' + id.replace(/[^\w-]/g, '')` (wie der Import) und nie mit `lw-`. Das Dossier-CSS braucht `#p_…` (`59-lp-zeichner.js:1174`).
- **Prüfung danach:** Projektdatei mit Seiten-Id `lw-dialoge`, `lw-toasts`, `lw-panel-inhalt`, `JSZip`. `document.getElementById(…)` muss das echte Element liefern, ein Dialog muss bedienbar sein.
- **Gegenprüfung:** offen

### SEC-63 · Nachschlagetabellen mit Namen aus dem Dokument: Fehler oder still verlorener Inhalt

- **Ort:**
  - `ziel/src/js/59-lp-export.js:340` (Aufruf über den Namen)
  - `ziel/src/js/59-lernpfad.js:180`
  - `ziel/src/js/62-formen.js:501` (erreichbar über `ziel/src/js/13e-umfluss.js:148`)
  - `ziel/src/js/58-werkzeugleiste.js:424-427` (kosmetisch)
- **Zitate:** `(ARTEN[blk.art] || ersatz)(B, p, k);` · `var sv = Z().SEITENVORLAGEN[seite.lp.vorlage] || { klasse: 'page' };` · `if (NEU[form]) {` · `t += cssSeite[s.id];`
- **Schwere:** niedrig
- **Stand:** **gelesen**, Wirkung **vermutet**
- **Beleg:** Die Tabellen sind einfache Objekte, der Name kommt aus dem Dokument (`blk.art`, `seite.lp.vorlage`, `r.form`, Seiten-Id).
  - `ARTEN` (`59-lp-export.js:192`): `__proto__`, `hasOwnProperty`, `valueOf`, `isPrototypeOf`, `propertyIsEnumerable`, `toLocaleString` lösen einen `TypeError` aus. Word- und PowerPoint-Export brechen ab (`X.flach` → `X.wandle`, `:336-363`). `constructor` und `toString` laufen leer: der Block verschwindet still aus dem Export, der Ersatzweg `ersatz` («nichts geht verloren», `:325`) greift nicht.
  - `SEITENVORLAGEN` (`59-lp-zeichner.js:1015`) ist ein einfaches Objekt. `sv.klasse.split` wirft `TypeError`. `10-editor.js:204` fängt das ab: die Seite bekommt kein Register und keine Fussleiste.
  - `62-formen.js`: `werte()` prüft den Namen (`def(r.form) ? r.form : 'rechteck'`, `:522`). `13e-umfluss.js:148` ruft `LW.formen.pfad(r.form || 'rechteck', …)` mit dem Rohwert; `profilVon` fängt den Fehler (`:163`).
  - `58-werkzeugleiste.js:424-427`: Bei Seiten-Id `__proto__` hängt `t += cssSeite[s.id]` den festen Text `[object Object]` an das CSS an. Die nächste Regel geht verloren, einschleusen lässt sich nichts.
- **Auslöseweg:** fremde Projektdatei mit einem solchen Namen.
- **Vorschlag:** `Object.prototype.hasOwnProperty.call(TABELLE, name) ? TABELLE[name] : ersatz`, oder `Object.create(null)` (`66-folien.js:19` macht es schon so).
- **Prüfung danach:** Lernpfad-Block mit `art: "hasOwnProperty"` und `"__proto__"`: Word-Export läuft und enthält den Text über den Ersatzweg.
- **Gegenprüfung:** offen

### SEC-64 · Quadratische Laufzeit in `legacyAbsaetze` (Word- und PowerPoint-Export eines Lernpfads)

- **Ort:** `ziel/src/js/59-lp-export.js:110`
- **Zitat:** `cur.replace(/^(\s|<br>)+|(\s|<br>)+$/g, '')`
- **Schwere:** niedrig
- **Stand:** Muster **gelesen**, Laufzeit **vermutet** (nicht gemessen)
- **Beleg:** Der zweite Zweig `(\s|<br>)+$` ist am Anfang nicht verankert. Steht mitten im Absatz eine lange Kette `<br>` oder Leerraum (`x` + n × `<br>` + `y`), probiert die Engine an jeder Stelle der Kette die ganze Restkette und fällt zurück: Aufwand etwa n². `<br>` in Roh-HTML hängt je 4 Zeichen an `cur` an (`:123`). Bei n = 100 000 (rund 400 kB Eingabe) wären das etwa 10^10 Schritte: Das Fenster friert beim Export ein.
- **Auslöseweg:** fremdes Lernpfad-Dossier. Der HTML-Import lässt `<br>` zu: `pruefeRoh` verbietet nur Kommentare, gefährliche Tags und `on*` (`48-lp-import.js:606-632`). Auch ein `html_legacy`-Block in der Projektdatei genügt. Auslöser: «Als Word-Datei speichern» oder «Als PowerPoint speichern».
- **Vorschlag:** Das Kürzen am Ende linear machen (Schleife von hinten über `cur`, oder `/(?:\s|<br>)+$/` nur auf das letzte Stück anwenden). Die Kettenlänge begrenzen.
- **Prüfung danach:** Roh-Block mit 100 000 `<br>` mitten im Text. Der Export darf nicht merklich länger dauern.
- **Gegenprüfung:** offen

### SEC-65 · Rohes Dossier-HTML wird in das Hauptdokument übernommen und zurückgeschrieben

- **Ort:** `ziel/src/js/59-lp-export.js:457-467` (Kern `:464`). Aufrufer: `ziel/src/js/07-dossier.js:377-387` (`F.filtere`), `:326-336` (`D.neueIds`), `ziel/src/js/37-serie.js:265-268`.
- **Zitat:** `var d = document.createElement('div'); d.appendChild(t.content.cloneNode(true)); p.html = d.innerHTML;`
- **Schwere:** niedrig
- **Stand:** Aufbau und Aufrufer **gelesen**, Wirkung **unklar** (Browser)
- **Beleg:**
  - `t.innerHTML = p.html` parst das rohe `props.html` in ein inertes `<template>` (gut: nichts läuft, nichts lädt).
  - `setze(neu)` klont den Inhalt aber in ein `div` des Hauptdokuments (Übernahme, «adopt») und liest `innerHTML` zurück. Laut HTML-Standard laufen bei der Übernahme eines `img` dessen «adopting steps», also das Bild laden. Ob Chrome oder Firefox das tun, habe ich nicht geprüft.
  - Elemente mit `onerror=` und fremder `src` bleiben im Modell unverändert stehen. Der Zeichner entfernt sie erst beim Zeichnen (`59-lp-zeichner.js:181`). Die Importprüfung `48-lp-import.js:643` gilt nur für den HTML-Import.
  - **Wann `setze` für rohe Stellen läuft:** Jeder Aufrufer ruft `setze` nur auf, wenn der Text einer Stelle einen Markertext enthält (`hatMarke`, `07-dossier.js:71`). Dieser Text steht im Textknoten des Roh-HTML und lässt sich vom Angreifer selbst schreiben, z. B. `data-lw-fassung`. Dann gilt:
    - `F.hat` hält das Dokument für «mit Fassungen» (`07-dossier.js:360`).
    - Beim Wechsel in den Modus «Lernende» (`10-editor.js:244-248`) und bei jedem Export in einer Fassung ruft `F.filtere` `setze` auf (`07-dossier.js:377-387`).
    - Die Nutzerin muss also nur umschalten. Ebenso läuft der Weg beim Kopieren von Blöcken (`D.neueIds`, `:326-336`) und beim Seriendruck (`37-serie.js:265-268`).
    - Weitere Aufrufer (`55-verweise.js:399,609`, `96-kommentare.js:212,431`) habe ich nicht einzeln gelesen.
- **Auslöseweg:** `.lernwerk.json` mit einem `html_legacy`-Block, dessen `props.html` den Markertext in einem Textknoten und ein `<img src="https://…" onerror="…">` enthält.
- **Vorschlag:** `p.html = t.innerHTML;` schreiben (das `template` serialisieren, ohne zu übernehmen). Beim Projektimport `lp`-Blöcke durch `bereinige` führen (Vorbericht SEC-03).
- **Prüfung danach:** Test mit einem lokalen Empfänger für `<img src="http://127.0.0.1:…">`. Beim Umschalten auf «Lernende» darf keine Anfrage kommen.
- **Gegenprüfung:** offen

### SEC-66 · Ergänzung zu SEC-06: Ids aus dem Dokument gehen in Selektoren

- **Ort:**
  - `ziel/src/js/58-werkzeugleiste.js:439`
  - `ziel/src/js/59-lernpfad.js:483`
  - `ziel/src/js/59-lp-suchen.js:43,44`
  - Aufrufer von `E.seiteEl` (`10-editor.js:254`, das die Seiten-Id verkettet): `51-kopffuss.js:284`, `52-fussnoten.js:97` (Seiten-Id), `54b-navigation-suchen.js:39`, `67b-musteransicht.js:78,94`
- **Zitate:**
  - `fl.querySelector('.lw-seite [data-block="' + String(id).replace(/["\\]/g, '') + '"]')`
  - `sEl.querySelectorAll('[data-block="' + blockId + '"] [data-lp-edit]')`
  - `document.querySelector('#lw-seiten .lw-seite[data-seite="' + t.seite + '"]')`
  - `s.querySelector('[data-block="' + t.block + '"]')`
- **Schwere:** niedrig
- **Stand:** **gelesen**, Wirkung **vermutet** (`SyntaxError`)
- **Beleg:** Seiten- und Block-Ids werden beim Projektimport nur auf `typeof … === 'string'` geprüft (`34-fassungen.js:266,270`). Ein Wert mit `"]` oder Zeilenumbruch macht den Selektor ungültig, der Aufruf wirft `SyntaxError`. In `58-werkzeugleiste.js:439` entfernt das `replace` nur `"` und `\`, ein Zeilenumbruch bleibt. Folge: Die Funktion fällt aus. Betroffen sind das Lücke-Werkzeug, Enter im Lernpfad-Text (`neuerAbsatz` → `setzeMarke`), Springen aus der Suche, Hinweise zu Kopf- und Fusszeile (`51-kopffuss.js:284` im Zeitgeber). Kein Skript.
- **Auslöseweg:** fremde Projektdatei.
- **Vorschlag:** wie im Vorbericht (Ids beim Import prüfen oder neu vergeben). Oder eine Hilfsfunktion, die per `getAttribute` vergleicht statt einen Selektor zu bauen. Sonst `CSS.escape` (IDEE-61).
- **Prüfung danach:** Block-Id `x"]` und Seiten-Id mit Zeilenumbruch. Lücke-Werkzeug, Suche und Enter im Lernpfad-Text müssen laufen.
- **Gegenprüfung:** offen

### SEC-67 · Rekursion über fremde Daten ohne Tiefengrenze (Lernpfad-Props)

- **Ort:** `ziel/src/js/59-lp-export.js:326-330` (`alleTexte`) und `:430-435` (`textStellen`); `ziel/src/js/59-lernpfad.js:17-22` (`sortiert`, `gleich`)
- **Zitat:** `else if (w && typeof w === 'object') Object.keys(w).forEach(function (kk) { alleTexte(w[kk], fn); });`
- **Schwere:** niedrig
- **Stand:** **gelesen**, Wirkung **vermutet**. Ob `JSON.parse` oder `JSON.stringify` bei dieser Tiefe vorher selbst scheitern, habe ich nicht geprüft.
- **Beleg:** `props` eines `lp`-Blocks wird bis ins Blatt rekursiv durchlaufen. `textStellen` läuft über `X.htmlStellen` bei jeder Suche, Zählung, Sprachprüfung, beim Indexieren (`07-dossier.js:67`) und in `F.hat` (`:360`), also bei jedem Zeichnen im Modus «Lernende» und bei Exporten. Bei sehr tiefer Verschachtelung ist ein `RangeError` (Stapel voll) zu erwarten: Die Ansicht «Lernende» (`sichtDoc`, `10-editor.js:244-248`) bleibt dann leer. Zudem wächst `pfad` je Ebene.
- **Auslöseweg:** fremde Projektdatei (bis 40 MB).
- **Vorschlag:** Tiefengrenze (z. B. 40) und Abbruch. `props` beim Import auf bekannte Felder beschränken (IDEE-05 des Vorberichts).
- **Gegenprüfung:** offen

### SEC-68 · Bausteine-Fenster ohne Modusprüfung zeigt Vorschautext von Lehrperson-Bausteinen

- **Ort:** `ziel/src/js/57-bausteine.js:343-346` (Befehl), `:22-36` und `:269-273` (Vorschau)
- **Zitat:** `LW.befehl('bausteine.zeigen', { titel: 'Bausteine', funktion: 'W30', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },`
- **Schwere:** niedrig
- **Stand:** **gelesen**
- **Beleg:**
  - Der Befehl prüft weder Modus noch Schutz. `LW.befehlAktiv` bestätigt ihn auch in geschütztem Dokument, weil `aktiv` den Modus nicht liest (`00-kern.js:669-684`).
  - In «Lernende» öffnet sich die Liste der gespeicherten Bausteine. Jede Zeile zeigt Name und Vorschau (`textAnfang`, bis 60 Zeichen des ersten Blocks mit Text, `:33-36`).
  - `blockText` filtert `fassung: 'lehr'` nicht. Auch der Standardname eines neuen Bausteins ist dieser Text (`:185`).
  - Einfügen und Sichern sind gesperrt (`kannAendern`, `:262`), Lesen ist es nicht.
- **Auslöseweg:** Gerät der Lehrperson im Modus «Lernende» (Vorführung). Befehlsfeld oder Band.
- **Einordnung:** SEC-15 des Vorberichts (der Modus ist keine Zugriffskontrolle) gilt. Der Fund zeigt, dass die Ansicht «Lernende» diese Stelle nicht schliesst.
- **Vorschlag:** `aktiv` auf `grund() === true` setzen, oder die Vorschau im Modus «Lernende» auslassen. `blockText` für `fassung: 'lehr'` leer lassen, wenn der Modus nicht «bearbeiten» ist.
- **Gegenprüfung:** offen

## 4. Ideen

- **IDEE-61:** Ein zentraler Helfer für Ids und Schlüssel aus Dokumenten:
  - `LW.sicherId(s)`: Muster `/^[A-Za-z][\w-]{0,63}$/`, lehnt `__proto__`, `constructor`, `prototype`, `lw-…` ab.
  - `LW.eigen(obj, k)`: `hasOwnProperty`.
  - `LW.dom.nach(wurzel, attribut, wert)`: sucht ohne Selektor.
  - Einmal beim Projektimport (`34-fassungen.js:249-273`) auf alle Ids, Muster-, Layout- und Vorlagenschlüssel und `designFarben` anwenden. Das deckt SEC-61, -62, -63, -66 und Vorbericht SEC-06 ab.
- **IDEE-62:** Tests unter `ziel/tests/` (Playwright, freigegeben):
  - Prototype Pollution mit `data-lw-fn="__proto__"`, `musterSeite:"__proto__"`, `designFarben:{"__proto__":""}`.
  - Seite `lp.id = "lw-dialoge"`: Ein Dialog muss bedienbar sein.
  - Block-Id `x"]`.
  - `html_legacy` mit 100 000 `<br>`: Der Export darf nicht merklich länger dauern.
  - `art:"hasOwnProperty"`.
  - Übernahme von `img` beim Wechsel auf «Lernende».
- **IDEE-63:** `pruefen.sh` um zwei Warnzeilen ergänzen: Selektor-Bau `\[data-[a-z-]+="' \+` ohne `CSS.escape`, und `doc.\w+\[[^\]]+\]` gefolgt von Schreibzugriff (kein Abbruch).

## 5. Dateien ohne Befund (ausdrücklich)

- `50-funktionen.js`: nur `text:` und `data:`; die Daten sind Konstanten.
- `51-kopffuss.js`: Dokumentwerte nur über `.value` und `text:`. Die Vorschau rechnet an einer Kopie, das Zeichnen in `07-dossier.js:431-447` läuft über `textContent`. (Nur als Aufrufer in SEC-66.)
- `53-verzeichnis.js`: nur `text:` und Auswahllisten mit festen Werten.
- `54-navigation.js`: Ids nur als `data-ziel`-Wert; der Sprung `E.springeZu` hat sein Problem in `10-editor.js` (SEC-06).
- `54b-navigation-suchen.js`: Treffertexte als Textknoten; der einzige Selektor nimmt einen eigenen Zahlenindex. (Nur als Aufrufer in SEC-66.)
- `58-vorrat.js`: Daten. Gelesen habe ich Code und Rand der Datenzeilen, dazu Mustersuchen über die ganze Zeile:
  - Alle Tags sind `path`, `circle`, `line`, `rect`.
  - Es gibt kein `on…=`, `href`, `style`, `url(`, `data:`, `script`.
  - `fill` ist nur `currentColor`.
  - Alle 42 Designfarben sind `#RRGGBB`.
  - In Namen und Beschreibungen kommen kein `<`, `>`, `&`, `\` vor.
  - `symbolSvg` prüft Farbe (`^#[0-9a-fA-F]{6}$`) und Strichbreite (Zahl).
- `58c-zeichenwerkzeuge.js`: SVG nur aus `LW.formen.pfad` und Zahlen.
- `59-kasten-daten.js`: reine Daten. Ins DOM gelangen sie nur über `59-kasten.js` mit Positivliste `FARBEN` und als Text.
- `59-lp-pdf.js`: siehe Abschnitt 2.
- `59-sonderbausteine.js`: `innerHTML` nur Konstanten und ein inertes `template`; `data-feld` durch `ein()` auf `[a-zäöü-]` beschränkt.
- `60-absatzmarken.js`: kein Dokumentwert in Markup, Selektor oder Stil, `cssText` nur aus Zahlen und Konstanten.
- `63-ausrichten.js`: Befehle und feste Texte.
- `66-folien.js`: `style: 'fill:' + LW.hintergrund(doc)` ist unkritisch, denn `LW.hintergrund` liefert nur `#RRGGBB` (über `LW.farbe`, `06-modell.js:168-179`).
- `67-master.js`: Selektor nur mit eigenen Merkern. Das `eig[lid][…]`-Schreiben ist geschützt, weil `LW.layout` bei unbekannten Namen vorher wirft (`06-modell.js:33-34`).
- `68b-vorlagenpakete.js`: Die Pakete sind Konstanten aus `68c` und `SCHUL` (`:103`). Das CSS für die Miniatur nimmt nur `LW.farbe`-Werte und `LW.vorlagenCss`, und der Nachbar `LW.vorlagenCss` ist sorgfältig bereinigt (`06-modell.js:639-667`).

## 6. Abdeckung

Legende der «harten» Senken. Die Zahlen habe ich beim Lesen von Hand gezählt (±1 bis 2 je Datei möglich).
- A: `innerHTML` schreibend
- B: CSS-, Stil- oder SVG-Text als Zeichenkette
- C: Selektor mit verketteter Variable
- D: Aufruf oder Nachschlagen über einen Namen aus Daten
- E: Schreibzugriff über einen Dokumentschlüssel
- F: `JSON.parse` aus dem DOM
- G: Daten-URL
- I: DOM-Id aus dem Dokument
- U: Übernahme (adopt) von rohem HTML

«Weiche» Senken (`textContent`, `setAttribute` mit Dokumentwert als reiner Attributwert, `data:`-Attribute) habe ich nicht einzeln gezählt. Alle gelesen, alle ohne Befund.

| Datei | Zeilen | ganz gelesen | harte Senken | Ergebnis |
|---|---|---|---|---|
| 50-funktionen.js | 157 | ja | 0 | kein Befund |
| 51-kopffuss.js | 299 | ja | 0 | kein Befund |
| 52-fussnoten.js | 221 | ja | 4 (A2, C1, E1) | SEC-61 a |
| 53-verzeichnis.js | 208 | ja | 0 | kein Befund |
| 54-navigation.js | 254 | ja | 0 | kein Befund |
| 54b-navigation-suchen.js | 291 | ja | 1 (C1, eigener Index) | kein Befund |
| 57-bausteine.js | 354 | ja | 4 (A2, D2) | SEC-68, SONST-63 |
| 58-vorrat.js | 26 | Code ja; Datenzeilen 8, 9, 18 nur Anfang, Ende und Mustersuche | 1 (B1) | kein Befund |
| 58-werkzeugleiste.js | 740 | ja | 4 (A2, B1, C1) | SEC-66, SEC-63 (Randfall) |
| 58c-zeichenwerkzeuge.js | 352 | ja | 0 | kein Befund |
| 59-kasten-daten.js | 58 | ja (Daten) | 0 | kein Befund |
| 59-lernpfad.js | 526 | ja | 4 (C1, D1, F1, I1) | SEC-62, SEC-63, SEC-66, SEC-67 |
| 59-lp-export.js | 507 | ja | 7 (A4, D1, B1, U1) | SEC-63, SEC-64, SEC-65, SEC-67 |
| 59-lp-pdf.js | 228 | ja | 5 (B4, G1) | kein Befund |
| 59-lp-suchen.js | 80 | ja | 3 (C3) | SEC-66 |
| 59-sonderbausteine.js | 84 | ja | 2 (A2) | kein Befund |
| 60-absatzmarken.js | 701 | ja (Messcode gelesen, nicht nachgerechnet) | 4 (B4) | kein Befund |
| 62-formen.js | 892 | ja (Geometrie Z. 97–432 auf Senken gelesen, nicht nachgerechnet) | 1 (D1) | SEC-63 (Randfall) |
| 63-ausrichten.js | 157 | ja | 0 | kein Befund |
| 66-folien.js | 377 | ja | 1 (B1) | kein Befund |
| 67-master.js | 289 | ja | 2 (C1, E1) | kein Befund |
| 67b-muster.js | 340 | ja | 3 (E3) | SEC-61 b |
| 67b-musteransicht.js | 207 | ja | 2 (E2) | SEC-61 b |
| 68-designs.js | 247 | ja | 3 (B1, C1, E1) | SEC-61 c |
| 68b-vorlagenpakete.js | 723 | ja | 1 (B1) | kein Befund |
| **Summe** | **8 318** | 24 ganz, 1 mit übersprungenen Datenzeilen | **52** | 10 Dateien mit Befund, 15 ohne |

## 7. Was mir ausserdem aufgefallen ist

- **SONST-61:** Die Projektdatei legt Medien neu ab und trägt die neuen Ids an Blöcken und Rahmen ein (`34-fassungen.js:284-299`). `doc.lernpfad.medien` (Name → Medien-Id) bleibt dabei unberührt. Lernpfad-Bilder zeigen nach «Projektdatei öffnen» vermutlich ins Leere. Kandidat BUG (an #6). Ergänzt SONST-01 des Vorberichts (SVG-Symbole nicht in der Positivliste). gelesen, Wirkung vermutet.
- **SONST-62:** Die Seitenvorlage «loesung» («Lösung · Anhang», `48-lp-import.js:918`, `59-lp-zeichner.js:1017`) wird im Modus «Lernende» und in den Exporten nicht ausgeblendet. `56-fassung.js` kennt `lp`-Blöcke nicht (Suche nach `lp`, `loesung`, `zaehlt`: 0 Treffer), und `lp`-Blöcke tragen kein `fassung`. Ob das gewollt ist, weiss ich nicht (unklar).
- **SONST-63:** `57-bausteine.js:81-85` kopiert bei Blocktypen ausser Absatz und Tabelle alle Felder ungeprüft (`kopie(b)`), auch `lp`-Blöcke mit Roh-HTML. Fremde Rohblöcke landen so in der dauerhaften, dokumentübergreifenden Sammlung (`LW.ablage.sammlungSpeichern('bausteine')`, unverschlüsselt, vgl. Vorbericht SEC-11). Beim Zeichnen wird weiter bereinigt, es ist also kein neuer Weg, aber ein neuer Speicherort.
- **SONST-64:** `LW.lernpfad.ausStudio` (`59-lernpfad.js:99-110`) baut eine `data:`-URL aus `a.mime || a.typ` ohne Prüfung. Heute ruft nur `uebernimm` es mit Werten aus der festen `MIME`-Tabelle auf (`48-lp-import.js:357,1652`). Es ist aber eine öffentliche Schnittstelle.
- **SONST-65:** `VP.anwenden` (`68b-vorlagenpakete.js:411`) nimmt jedes Objekt als Paket (`typeof id === 'object'`), ohne `gueltig()`. Ich fand keinen Aufrufer mit fremden Daten (Suche nach `vorlagenpaket`, `.anwenden`).
- **SONST-66:** `VP.miniatur` (`68b-vorlagenpakete.js:520`) hängt bei jedem Aufruf CSS mit `+=` an `#lw-vp-mini-css` an. Geleert wird erst beim Schliessen (`:586`). Speicherwachstum bei langer offener Galerie, keine Sicherheit.
- **SONST-67:** `59-lp-pdf.js:189-190`: Die Leinwand ist Seitengrösse × 2, drei Seiten parallel, plus eine zweite Leinwand für JPEG. Ein Dokument mit sehr grossem `format` (`34-fassungen.js` prüft `format` nicht) kann beim PDF-Export den Speicher füllen. vermutet; die Leinwandgrenze je Browser habe ich nicht geprüft.
- **SONST-68:** Der Rückweg DOM → Modell im Lernpfad-Text liest `JSON.parse(data-insel)` (`59-lernpfad.js:285`). Geschützt ist das nur durch die gesperrte `drop`-Behandlung (`10-editor.js:1143`) und das Einfügen als reiner Text (`59-lernpfad.js:243-249`). Beides gelesen.
- **SONST-69:** Zeiger-Walk `holeAm` und `setzeAm` (`59-lernpfad.js:26-32`) laufen über `__proto__`, falls ein Zeiger dorthin führt. Der Schreibzugriff ist aber durch `istText(alt)` geschützt (Ziel muss ein Textwert mit `absaetze`-Liste sein). Zeiger kommen vom Zeichner (`data-text`). Kein Fund, nur festgehalten.

## 8. Was ich nicht geprüft habe

- **Nichts ausgeführt:** kein Browser, kein Test, keine Messung. Annahmen über Browser-Verhalten sind nicht ausprobiert:
  - Übernahme von `img` (SEC-65).
  - Dauer von SEC-64.
  - Dialog und `inert` in SEC-62.
  - Die Tiefe, bei der `JSON.parse` selbst scheitert (SEC-67).
  - SVG-als-Bild in `59-lp-pdf.js`.
- **Nachbardateien nur gezielt, Zeilenbereiche gelesen:**
  - `00-kern.js` (1–150, 150–330, 476–605, 660–750)
  - `02-ui.js` (1–60, 85–256, 255–475)
  - `06-modell.js` (13–55, 106–130, 168–210, 560–670)
  - `07-dossier.js` (48–160, 255–340, 322–350, 355–415, 425–525)
  - `10-editor.js` (38–120, 196–290)
  - `13e-umfluss.js` (120–180)
  - `34-fassungen.js` (215–290)
  - `37-serie.js` (255–285)
  - `45-export-word.js` (2285–2325)
  - `48-lp-import.js` (300–370, 560–670)
  - `59-kasten.js` (1–130)
  - `59-lp-zeichner.js` (1–40, 100–250, 1056–1105, 1160–1284)
  - `20-geruest.html` (nur Ids per Mustersuche)
- **Gar nicht gelesen:** `49-lp-frei.js`, `59-lp-einfuegen.js`, `32-suchen.js` (nur Fundstellen), `55-verweise.js`, `96-kommentare.js` (nur Fundstellen), `56-fassung.js` (nur Mustersuche), `64-symbole.js`, `68c-vorlagenpakete-daten.js`, `06c-kaskade.js`, `LW.vorlageZusatzCss`, `LW.ablage`, `LW.medien`, alle CSS-Dateien.
- **Gesamtcode nicht auf Gadgets** für `Object.prototype`-Eigenschaften (`html`, `elemente`, `hintergrund`, `farbe`, `name`, `basis`) durchsucht. Nur im Paket gibt es kein `for … in`.
- **Nicht nachgerechnet:** Geometrie in `62-formen.js` Z. 97–432, Messlogik in `60-absatzmarken.js`, Rechenlogik des Lücke-Werkzeugs in `58-werkzeugleiste.js`.
- **Leistung** der Absatzmarken (Layoutabfrage je Leerzeichen sichtbarer Felder) nicht gemessen.
- **Bereinigung `bereinige`** im Zeichner (`59-lp-zeichner.js:125-198`) nicht auf Umgehungen untersucht (nicht mein Paket, Vorbericht SEC-03).

## 9. Was ich für unklar halte

1. **SEC-65:** Ob Chrome oder Firefox beim Übernehmen eines `img` in ein anderes Dokument das Bild laden. Davon hängt ab, ob der Fund eine Wirkung hat oder nur Härtung ist.
2. **SEC-62:** Ob die Dialoge wirklich so in `#lw-app` landen und `inert` sie unbedienbar macht, sowie welche weiteren Ids hinter `#lw-seiten` (`lw-menues`, `lw-panel-inhalt`, `lw-status`) tatsächlich per `getElementById` gesucht werden. Gelesen habe ich nur Dialog und Meldung.
3. **SEC-67:** Ob `JSON.parse` und `JSON.stringify` bei tiefer Verschachtelung schon vor `textStellen` scheitern.
4. **SONST-62:** Ob Lernpfad-Lösungsseiten für Lernende sichtbar sein sollen.
5. **SEC-61:** Ob die vergifteten Eigenschaften irgendwo im Gesamtcode zu einem Gadget führen (nicht gesucht).
6. **Laufzeit des Artefakts:** Ob sie Sandbox, CSP oder eigene Dokumentwurzel setzt, sodass SEC-62 und SEC-65 anders wirken (Vorbericht Abschnitt 7, Nr. 1). Gilt für alle Funde mit «vermutet».
7. **SEC-66:** Ob ein ausgefallenes `E.seiteEl` (`10-editor.js:254`) bei einer Seite mit Sonderzeichen in der Id nur die Hinweise lahmlegt oder die ganze Ansicht (nur `51-kopffuss.js:284` und `54b:39` im Paket gelesen).
