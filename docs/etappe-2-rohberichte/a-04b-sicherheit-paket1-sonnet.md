<!-- Rohbericht des Subagenten #4b Paket 1 (Sonnet), unverändert. Befund des Subagenten, Nachprüfung durch A siehe docs/etappe-2-funde-a.md. 720 406 Tokens, 107 Aufrufe, 21 min 2 s. -->

# Sicherheitsprüfung #4b, Paket 1 von 4, Etappe 2

Branch `claude/quirky-cannon-tbkewm`. Strikt lesend (nur Read, Grep, Glob). **Nichts ausgeführt, nichts gemessen.** «gelesen» heisst: im Code gesehen. «vermutet» heisst: aus dem Code gefolgert, nicht ausgeführt. Alle Pfade liegen unter `ziel/src/js/`, wenn nichts anderes steht.

## 1. Kurzfazit

- Alle 23 Dateien des Pakets (8 698 Zeilen) habe ich **ganz gelesen**, Zeile für Zeile bis zum Dateiende, in Abschnitten zu 150 bis 250 Zeilen. Die Zeilenzahlen stimmen mit `docs/etappe-1-karte-dateien.md` überein. Grep habe ich nur für Zählungen, zur Gegenkontrolle und zum Verfolgen der Herkunft benutzt.
- **6 Funde:** 1 mittel (SEC-21), 5 niedrig (SEC-22 bis SEC-26). Eine ausnutzbare Skript-Lücke (XSS) habe ich im Paket nicht gefunden.
- **HTML-Senken:** In diesem Paket gibt es nur 3 (`innerHTML`). Keine davon nimmt einen ungeprüften Dokumentwert:
  - `10d-fluss.js:333` kopiert Inhalt von einem DOM-Element in ein anderes.
  - `13d-ketten.js:199` übergibt die Ausgabe von `LW.saeubern`.
  - `13i-anker.js:401` übergibt eine Konstante.
  - Es gibt kein `ui.el(..., { html })`, kein `outerHTML`, kein `insertAdjacentHTML`, kein `new RegExp`, kein `eval`.
- **Netz und Ausgabe:** Es gibt kein `fetch`, `XMLHttpRequest`, `import()`, `postMessage`, `window.open`, `sendBeacon` und keinen `Worker`. Die einzigen Bildquellen sind `data:`-URLs aus dem eigenen Medienspeicher. Stilwerte werden fast überall per CSSOM gesetzt (`el.style.x = …`, Kapitel 5), dort ist ein Ausbruch aus dem Wert nicht möglich.
- **Der Hauptfund (SEC-21)** ist ein CSS-Textbau ohne Bereinigung. Er trifft Felder, die der Projektimport nicht prüft.
- **Korrektur zum ersten Bericht:** Der Bericht `a-04` schreibt in Punkt 2, es gebe «keine Stelle für globale Verschmutzung» (Prototype Pollution). Das stimmt nicht ganz: SEC-22 ist ein Schreibpfad auf `Object.prototype` (gelesen).
- **Rechte und Schutz:** Alle Schreibwege des Pakets laufen über `LW.aendern` oder `O.aendere`. Der Dokumentschutz wird dort geprüft. Die wenigen Ausnahmen mit reiner DOM-Änderung und die drei Stellen mit `auchGesperrt: true` stehen in Kapitel 6. Eine Umgehung habe ich nicht gefunden. Inhalte «Nur Lehrperson» gelangen in diesem Paket nirgends in die Lernenden-Sicht.

## 2. Befunde

### SEC-21 · CSS-Einschleusung über `schrift` einer Zeichenvorlage

- **Ort:** `06c-kaskade.js:98` und `:104`; `00-kern.js:153-155`; Senke `10-editor.js:259-260` (aufgerufen über `06-modell.js:658`).
- **Zitat:**
  - `if (v.schrift && LW.schriftCss) d.push('font-family:' + LW.schriftCss(v.schrift));`
  - `: '"' + name + '",' + (GENERISCH[name] || 'sans-serif');` (`LW.schriftCss`, nicht gefiltert)
  - `st.textContent = css;`
- **Schwere:** mittel
- **Stand:** Code **gelesen**. Die Wirkung (Ausbruch aus der Regel, Anfragen nach aussen) ist **vermutet**.
- **Auslöseweg:**
  - Fremde Projektdatei `.lernwerk.json` mit `doc.vorlagen["z1"] = { "art": "zeichen", "schrift": "x\"}…" }`.
  - `pruefeProjekt` (`34-fassungen.js:224-282`) prüft `vorlagen` nicht. `LW.migriere` lässt es durch. Es wird nur der Text der Blöcke bereinigt.
  - `E.zeichne()` ruft `setzeVorlagenCss()` auf (`10-editor.js:271`) und baut aus `LW.vorlagenCss` → `LW.zeichenvorlagenCss` den Text für `<style id="lw-vorlagen">`.
  - Ein `"` und ein `}` im Namen schliessen Wert und Regel. Danach steht beliebiges CSS in der Hauptseite. Als Beispiel: aus `schrift = x"}body{…}` wird `…{font-family:"x"}body{…}","sans-serif"}`.
- **Beleg:**
  - Alle anderen Felder der Zeichenvorlage sind geprüft: `+v.groesse` ist eine Zahl, `fett` und `kursiv` sind Boolesche Werte, `farbe` geht durch Muster und `LW.farbe`, die Id durch `nur()`. Nur `schrift` nicht.
  - Dagegen filtert die lokale Funktion `schriftCss` in `06-modell.js:559-562` mit `String(name || 'Inter').replace(/[^a-zA-Z0-9 _-]/g, '')`. Absatzvorlagen sind also sicher.
  - Es gibt zwei Funktionen für denselben Zweck. Die ungefilterte ist die exportierte.
  - Es gibt keine CSP (a-04, SEC-01). Eingeschleustes CSS könnte daher:
    - Anfragen nach aussen auslösen (`@font-face{src:url(https://…)}`, `background:url(…)`), als Zählpixel mit IP und Zeitpunkt. Ob die Laufzeit des Artefakts das erlaubt, ist unklar.
    - Attributwerte per Attributselektor nach aussen tragen. Die Seitenkarte zeigt zum Beispiel in `aria-label` den Seitentitel (`11-seiten.js:161`), also Text, den die Nutzerin nach dem Öffnen selbst schreibt.
    - Oberfläche verdecken oder ausblenden (Anzeigen des Modus «Lernende», Hinweise).
  - Dasselbe Feld fliesst auch in den PDF-Messbereich, die Word-Vorschau und die HTML-Vorschau (`40-export-pdf.js:1549`, `44-import-word.js:1159`, `48-import-html.js:607`, `34-fassungen.js:347`), dort ebenfalls als Text einer `<style>`.
- **Vorschlag:**
  1. `LW.schriftCss` (`00-kern.js:153`) wie `06-modell.js:559-562` filtern oder nur Namen aus `LW.SCHRIFTEN` zulassen. Die zwei Funktionen zu einer machen.
  2. Beim Projektimport `doc.vorlagen` Feld für Feld prüfen: `schrift` gegen `LW.SCHRIFTEN` oder `^[A-Za-z0-9 _.-]{1,40}$`, Zahlen klemmen, Schlüssel nach `^[\w-]{1,60}$` (siehe SEC-23).
  3. Als Tiefenverteidigung eine CSP (`font-src data:`, `img-src data:`), falls die Laufzeit sie erlaubt (a-04, SEC-01).
  - **Prüfung danach:** Testprojektdatei mit `schrift: 'x"}body{display:none}'` laden. `#lw-vorlagen` darf kein `body{` enthalten. Das Netzprotokoll muss leer bleiben.
- **Gegenprüfung:** offen

### SEC-22 · Schreibzugriff auf `Object.prototype` über `doc.vorlagen[<Wert aus dem Dokument>]`

- **Ort:**
  - `12-text.js:302` und `:328-340`: `merkeZiel`, `LW.vorlageAendern`
  - `12-text.js:439` (mit `:516-518`): Dialog «Formatvorlagen»
  - `06c-kaskade.js:220` und `:228`: `LW.neuDefinieren`
- **Zitat:**
  - `if (akt && d.vorlagen[akt]) zielGemerkt = akt;`
  - `var ok = LW.aendern(titel, function (doc) { doc.vorlagen[id][feld] = w; }, …);`
  - `Object.keys(w).forEach(function (k) { v[k] = w[k]; });` (mit `v = vs && block && vs[block.vorlage]`)
- **Schwere:** niedrig. Wenn eine Gadget-Kette gefunden wird, höher. Die Gadget-Suche habe ich nicht gemacht (unklar).
- **Stand:** Code **gelesen**. Das Verhalten folgt aus der Sprachsemantik, **vermutet**.
- **Auslöseweg:**
  - Fremde Projektdatei, in der Absätze `"vorlage": "__proto__"` tragen. Die Datei enthält keinen eigenen Schlüssel `__proto__` in `vorlagen`; sonst wäre es kein Prototyp-Zugriff.
  - Die Nutzerin setzt die Schreibmarke in so einen Absatz. Das setzt `zielGemerkt = '__proto__'`, weil `d.vorlagen['__proto__']` den Prototyp liefert und damit «wahr» ist.
  - Dann ändert sie Schriftgrösse, Farbe, Schriftart oder Zeilenabstand im Band (`12-text.js:352-359`). Das ist eine alltägliche Handlung. `LW.vorlageAendern` schreibt `Object.prototype.groesse = …`.
  - Zweiter Weg: «Neu definieren» (`12-text.js:251-262`) schreibt in `v = Object.prototype` die Werte `ausrichtung`, `zeilenhoehe`, `umbruch`, `schrift`, `groesse`, `farbe` aus dem Absatz. Dort bestimmt das Dokument die Werte, auch deren Typ.
  - Dritter Weg: Eine Vorlage mit `"id": "__proto__"` erscheint im Dialog `vorlagen.verwalten` (`gewaehlt = v.id`, `:518`). Jede Änderung in der Maske schreibt dann in `Object.prototype`.
- **Beleg:**
  - Die Namen sind fest (`schrift`, `groesse`, `farbe`, `zeilenhoehe`; über «Neu definieren» zusätzlich `ausrichtung`, `umbruch`, über die Maske die Felder der Formatvorlage wie `fett`, `nummer`).
  - Eigenschaften wie `html`, `src` oder `innerHTML` lassen sich so nicht setzen. Ob jemand eines dieser Felder von einem Objekt ohne eigenen Wert liest und weiterverwendet, habe ich nicht untersucht.
  - Folge in der Sitzung: Alle Objekte erben den Wert, bis die Seite neu geladen wird.
  - Die Ablage speichert das nicht, weil `JSON.stringify` nur eigene Eigenschaften schreibt.
  - Dieselbe Bauart steckt wahrscheinlich in `17c-bereich-formatvorlagen.js` und `68b-vorlagenpakete.js` (nicht gelesen).
- **Vorschlag:**
  - Einen Zugriff `LW.vorlage(doc, id)` einführen, der `Object.prototype.hasOwnProperty.call(doc.vorlagen, id)` und `typeof === 'object'` prüft. Alle Lesezugriffe (`vorlageWerte`, `folgeVorlage`, `merkeZiel`) darüber führen.
  - Beim Import `block.vorlage` auf bekannte Schlüssel beschränken, sonst `'standard'`.
  - `doc.vorlagen` als `Object.create(null)` oder `Map` führen.
  - **Prüfung danach:** Testprojektdatei, Absatz mit `vorlage: '__proto__'`, Schriftgrösse im Band ändern. Danach muss `({}).groesse === undefined` gelten.
- **Gegenprüfung:** offen

### SEC-23 · Absturz beim Zeichnen, wenn eine Id wie ein Name aus `Object.prototype` heisst

- **Ort:**
  - `13i-anker.js:46`, `:166`, `:213`
  - `12c-nummerierung.js:46` und `:51-53`
  - `13-objekte.js:127`
  - Auslöser der Prüflücke: `06-modell.js:347` (`idOk`) und `:377` (`normAnker`)
  - Aufrufer ohne Fehlerfang: `10-editor.js:40`, `:65`, `:275`
- **Zitat:**
  - `(bloecke[a.block] = bloecke[a.block] || []).push(e);`
  - `function def(id) { if (!(id in defs)) defs[id] = LW.nummerierung(doc, id); return defs[id]; }`
  - `if (idx[g] == null) { idx[g] = out.length; out.push([r]); } else out[idx[g]].push(r);`
  - `function idOk(k) { return typeof k === 'string' && /^[\w-]{1,60}$/.test(k); }`
- **Schwere:** niedrig
- **Stand:** Code **gelesen**. Der `TypeError` ist aus der Sprachsemantik gefolgert, **vermutet**.
- **Auslöseweg:** Fremde Projektdatei.
  - **(a) Anker.** Ein Rahmen hat `anker: { block: "__proto__" }` (oder `constructor`, `toString`, …). `idOk` lässt diese Namen zu (`_` zählt zu `\w`). `V.index` ruft dann `.push` auf einem Prototyp auf. Zweiter Weg: Ein Block hat die Id `constructor` und das Dokument hat mindestens einen Anker. Dann ruft `V.platz(ix.proBlock['constructor'])` `.forEach` auf `Object` auf. In beiden Fällen wirft `zeichneBlock` (`10-editor.js:65`, ohne `try/catch`). `E.zeichne` (`:266-281`) fängt nichts ab. Der Editor bleibt leer, der Rest der App läuft weiter.
  - **(b) Nummerierung.** Das Dokument hat eine gültige Definition in `nummerierungen`, und ein Absatz hat `liste.def = "constructor"` (Feld wird nicht bereinigt). Dann liefert `id in defs` den eingebauten `Object`. `d.ebenen.length` wirft. `LW.listenZeichen` wird beim Zeichnen (`10-editor.js:40`, `:528`), bei Word und PowerPoint (`45-export-word.js:657`, `:671`; `42-export-pptx.js:1082-1083`) und im Fluss (`10d-fluss.js:454`) aufgerufen.
  - **(c) Gruppen.** Zwei Rahmen mit `gruppe: "constructor"` und Mehrfachauswahl: `L.einheiten` wirft (`out[idx[g]].push`).
  - **(d) Ketten, nur vermutet.** `06b-story.js:13`, `:16` und `:90-95` fragen `doc.stories[r.story]`, `inKette[r.id]` und `da[r.id]` mit Dokument-Schlüsseln ab. Eine Rahmen-Id wie `constructor` lässt den Rahmen aus der Kette fallen (`delete r.story`). Ich habe es nicht weiter verfolgt.
- **Beleg:** Der Projektimport prüft Ids nur auf `typeof === 'string'` (`34-fassungen.js:266-267`, `:270`). Die Schlüssel von `doc.stories` prüft er auf Form (`:243-247`), nicht auf Namen.
- **Vorschlag:**
  - Prototyp-Namen in einer gemeinsamen `LW.idOk` ablehnen (nicht nur `[\w-]`). Beim Import alle Ids damit prüfen oder neu vergeben (siehe auch SEC-26).
  - Karten, die nach Dokument-Ids indiziert sind (`V.index`, `zaehlung.defs`, `L.einheiten.idx`, `S.rahmenListe.wo`), mit `Object.create(null)` bauen.
  - In `zeichneBlock` den Aufruf von `blockAnwenden` mit `try/catch` kapseln, damit nicht die ganze Seite ausfällt.
  - **Prüfung danach:** Je eine Testdatei für (a) bis (c) öffnen. Es darf kein `pageerror` kommen und die Seiten müssen gezeichnet sein.
- **Gegenprüfung:** offen

### SEC-24 · Felder ohne Typprüfung: ein falscher Eintrag lässt Zeichnen oder Dialog abstürzen

- **Ort:**
  - `13f-ebenen.js:25` und `:30`, aufgerufen aus `10-editor.js:198`
  - `13-objekte.js:195` und `:199`
  - `12-text.js:184` mit `:515-517`
  - `13g-hilfslinien.js:68` und `:146`
- **Zitat:**
  - `for (var i = 0; i < doc.ebenen.length; i++) if (doc.ebenen[i].id === 'e_1') return i;`
  - `Object.keys(g).some(function (q) { return q !== k && g[q].eltern === k; })`
  - `.filter(function (v) { return !v || v.art !== 'zeichen'; });` (liefert auch `null`-Einträge)
- **Schwere:** niedrig
- **Stand:** Code **gelesen**. Der Absturz ist **vermutet**.
- **Auslöseweg:** Fremde Projektdatei.
  - **(a)** `"ebenen": [null]`. `LW.modellFelderBereinigen` (`06-modell.js:401-418`) bereinigt `ebenen` nicht. `E.standardIndex` wirft für jede Seite mit mindestens 2 Rahmen. `10-editor.js:198` hat keinen `try/catch`. Die Seite wird nicht gezeichnet.
  - **(b)** `"gruppen": { "g1": null }` auf einer Seite: `L.bereinige` wirft beim Löschen oder Gruppieren.
  - **(c)** `"vorlagen": { "x": null }`: Der Dialog «Formatvorlagen» wirft (`v.id`). Das Dokument selbst bleibt benutzbar.
  - **(d)** `"hilfslinien": [null]`: `H.ziele` und `linienEl` werfen. `H.ziele` läuft im `try/catch` von `rastZiele` (`13-objekte.js:804`), die Linien werden nicht gezeichnet.
- **Vorschlag:** Nach `LW.migriere` eine Strukturprüfung der optionalen Felder (`ebenen`, `gruppen`, `hilfslinien`, `vorlagen`, `raender`, `format`): nur Objekte, Pflichtfelder vom richtigen Typ, sonst Eintrag verwerfen. Das passt in dieselbe Prüfung wie bei SEC-21 und SEC-23.
- **Gegenprüfung:** offen

### SEC-25 · Endlosschleife und Speicherbedarf durch `doc.format` ohne Grenzen

- **Ort:** `13g-hilfslinien.js:71-72`. Gleiche Ursache, ausserhalb des Pakets: `79-lineal.js:346`.
- **Zitat:**
  - `for (i = 0; i * a <= doc.format.b + 1e-6; i++) z.x.push(Math.round(i * a * 1000) / 1000);`
  - `doc.format = doc.format || JSON.parse(JSON.stringify(LW.FORMATE[doc.art] || LW.FORMATE.dokument));` (`06-modell.js:437`, ohne Wertprüfung)
  - `for (var c = 0; c * 10 <= doc.format.h; c++) {` (`79-lineal.js:346`)
- **Schwere:** niedrig
- **Stand:** Code **gelesen**. Die Wirkung ist **vermutet**.
- **Auslöseweg:**
  - Fremde Projektdatei mit `"format": {"b": 210, "h": 297}` und `b` oder `h` als `1e999`. JSON erlaubt das, `JSON.parse` liefert `Infinity`.
  - Wer «Am Raster ausrichten» eingeschaltet hat (Gerät, Vorgabe aus) und ein Objekt zieht, löst `rastZiele` → `H.ziele` aus. Die Schleife läuft ohne Ende und füllt ein Array, bis die Seite abstürzt.
  - Dasselbe gilt für `79-lineal.js:346`, wenn das senkrechte Lineal eingeschaltet ist (Vorgabe aus, `79-lineal.js:17`): Es hängt dann schon beim Zeichnen des Lineals.
  - Auch mit endlichen, aber riesigen Werten (`1e9`) entstehen hunderte Millionen Einträge.
- **Beleg:** Der Abstand ist geprüft (`H.rasterAbstand`, 2 bis 100 mm), die Grenze der Schleife nicht. `doc.raender` hat ebenfalls keine Prüfung (`07b-abschnitte.js:61` kopiert unbesehen). Andere Schleifen im Paket sind begrenzt: `L.oberste` (50), `n < 120` in `13e-umfluss.js:59`, `i < 9` in `12c-nummerierung.js`, Seiten-Nachführen (50), Schwingschutz (8, 6, 60).
- **Vorschlag:** `format.b`, `format.h` und `raender` beim Einlesen auf einen endlichen Bereich klemmen (z. B. 10 bis 5000 mm, `isFinite`). In `H.ziele` und `79-lineal.js:346` die Schrittzahl zusätzlich begrenzen. Test: `1e999` in `format.h`.
- **Gegenprüfung:** offen

### SEC-26 · Ids in Selektoren, Ergänzung zu SEC-06: die 25 Stellen im Paket

- **Ort:**

| Datei | Zeilen |
|---|---|
| `06b-story.js` | 303 |
| `10d-fluss.js` | 137 (`rahmenEl`), 215, 221, 289, 311, 314, 331 |
| `12b-autofit.js` | 102, 146, 175 |
| `13-objekte.js` | 417, 614, 707, 714, 896, 1060 |
| `13d-ketten.js` | 182 |
| `13e-umfluss.js` | 166, 334 |
| `13g-hilfslinien.js` | 205, 206 |
| `13i-anker.js` | 273, 296, 342 |

  Nicht betroffen sind `13i-anker.js:173` (die Anker-Id ist auf `[\w-]` geprüft), `11-seiten.js:400` (erzeugte Id) und `:489` (Konstante). Die zentrale Stelle ausserhalb des Pakets ist `E.seiteEl` (`10-editor.js:254`), die alle Module benutzen.
- **Zitat:** `return sEl ? sEl.querySelector('.lw-rahmen[data-rahmen="' + rid + '"]') : null;` (`10d-fluss.js:137`)
- **Schwere:** niedrig
- **Stand:** Code **gelesen**. Der `SyntaxError` ist **vermutet**.
- **Auslöseweg:**
  - Fremde Projektdatei. Der Import setzt nur fehlende Ids (`34-fassungen.js:266-267`, `:270`). Jede Zeichenkette bleibt. Ids der Hilfslinien (`13g`), Gruppen und Story-Schlüssel werden nirgends geprüft.
  - Eine Id mit `"` oder `]` lässt `querySelector` werfen.
  - Folge: Die Objektauswahl bricht ab (`O.waehle` → `zeichneGriffe`, `13-objekte.js:417`, kein Fangnetz). Die Messung des Textflusses und der Hilfslinien fällt aus.
  - In `12b-autofit.js` und `13e-umfluss.js:166` fängt ein `try/catch` den Fehler.
  - Eine Id mit Selektorzeichen kann auch ein anderes Element treffen. Skript läuft dabei nicht, eine Schutzumgehung habe ich nicht gefunden.
- **Vorschlag:**
  - Ids beim Import auf `^[\w-]{1,60}$` prüfen oder neu vergeben (wie SEC-06, mit Prototyp-Namen aus SEC-23).
  - Die Stellen so umstellen, wie `domZu` in `13c-rahmenstil.js:23-25` es richtig macht: alle Kandidaten holen und das Attribut per `getAttribute` vergleichen. Oder `CSS.escape`.
  - Zuerst `E.seiteEl` und `rahmenEl`.
- **Gegenprüfung:** offen

## 3. Feldweise Herkunft (was aus dem Dokument in welche Senke geht)

| Dokumentfeld | Senke | Prüfung vorher | Ergebnis |
|---|---|---|---|
| `vorlagen[*].schrift` (Zeichenvorlage) | CSS-Text `<style>` | keine | SEC-21 |
| `vorlagen[*].farbe`, `groesse`, `fett`, `kursiv` | CSS-Text | `LW.farbe`, Muster, Zahl, Boolesch | sicher |
| `block.vorlage` | Attribut `data-vorlage`, Schlüssel in `doc.vorlagen` | keine | Attribut sicher; Schlüssel SEC-22 |
| `block.html`, `zelle.html` | `LW.saeubern` beim Zeichnen; `textAus`, Regex-Zerlegung | Positivliste | sicher |
| `rahmen.x/y/b/h/drehung`, `hilfslinien[*].pos` | CSSOM `el.style.left = x + 'mm'` | keine, nicht nötig | sicher (ein ungültiger Wert wird ignoriert) |
| `rahmen.stil.*` | `E.stilCss` (CSSOM) | `LW.farbe`, `+Zahl` | sicher |
| `rahmen.link` | Attribut `data-link`, Dialog `55-verweise.js:211-242` | nur `https?:`/`mailto:` werden Knopf | sicher |
| `rahmen.id`, `block.id`, `seite.id`, Story-Id | Attribut `data-*` (sicher), Selektor | nur `typeof string` | Attribut sicher; Selektor SEC-26 |
| `rahmen.anker.block`, `liste.def`, `gruppe` | Schlüssel in Karten | `idOk` oder keine | SEC-23 |
| `doc.nummerierungen`, `objektformate`, `bogen` | CSS, Zahlen, Auswahl | `norm*` klemmt, Muster | sicher |
| `doc.ebenen`, `seite.gruppen`, `hilfslinien` | Struktur | keine | SEC-24 |
| `doc.format`, `doc.raender` | Schleifen, CSSOM | keine | SEC-25 |
| `doc.stories[*]` | Karten, `.rahmen`/`.bloecke` | Form geprüft (`34-fassungen.js:240-248`), Namen nicht | SEC-23 (d) |
| `lernziele[*]`, `feld.beschriftung`, `lp.label` | `textContent` | – | sicher |

## 4. Geprüft ohne Fund (Datei für Datei)

- `05-symbole.js`: Konstante SVG-Pfade, 2 Aufrufe von `LW.glas.symbol`. Keine Eingabe. **Ergibt nichts.**
- `06b-story.js`: Modell der Ketten. Keine Senke. Ausser SEC-26 (Zeile 303) und der unklaren Beobachtung SEC-23 (d) nichts.
- `06c-kaskade.js`: Ausser SEC-21 und SEC-22: `ofPrueft` (Farbe, Zahl, Auswahl, Boolesch) und `LW.farbe` bereinigen die Formatwerte sauber. Der Umbau der Absatz-HTML in `spanTag` maskiert `"`, und der Text geht beim Zeichnen durch `LW.saeubern`.
- `06d-migrationen.js`: **Ergibt nichts.** Die Stufen laufen über `LW.MIGRATIONEN[v]` mit Zähler `v`, nicht mit Dokumentnamen.
- `07b-abschnitte.js`: **Ergibt nichts.** Ränder und Ausrichtung sind durch `randOk` und `ausrOk` geprüft.
- `09-feld.js`: **Ergibt nichts.** Beschriftung per `textContent`, Zeilenzahl auf 2 bis 12 geklemmt, `data-wert` zeigt den Optionswert, nicht die Lösung.
- `10c-ferne-seiten.js`: **Ergibt nichts.** Nur Beobachter und Klassen.
- `10d-fluss.js`: Ausser SEC-26: Die Kopie `o.innerHTML = f.innerHTML` geht zwischen zwei bereits gezeichneten Blöcken (DOM zu DOM). Die automatische Seitenanlage ist auf 50 je Lauf begrenzt (`:492`).
- `11-seiten.js`: **Ergibt nichts.** Alle Ausgaben per `text:`, Drag und Drop nutzt nur eigene Merker, die Seitenliste im Modus «Lernende» liest `E.gezeigtesDoc()` (gefilterte Fassung).
- `11b-bogen.js`: **Ergibt nichts.** `LW.bogen` liefert den bereinigten Wert (`normBogen`, `06-modell.js:382-387`), `setProperty('--bundsteg', …)` bekommt eine Zahl.
- `12-text.js`: Ausser SEC-22 und der Beobachtung in Kapitel 6 (Pinsel): Markierungsfarbe auf die 5 festen Namen beschränkt, Zeichenvorlagen-Id vorher gegen `LW.zeichenvorlagen(d)` geprüft.
- `12b-autofit.js`: Ausser SEC-26: Nur Zahlen gehen in `--lw-fs` und die Höhe.
- `12c-nummerierung.js`: Ausser SEC-23 (b): `nummerierungCss` baut aus `d.id` (nur `[\w-]`) und Zahlen. `start` ist auf 0 bis 9999 geklemmt, daher keine Endlosschleife in `buchstaben` oder `roemisch`.
- `13-objekte.js`: Ausser SEC-23 (c) und SEC-26: kein HTML, Lage und Grösse immer als Zahl per CSSOM, `data-link` nur als Attribut.
- `13b-fuehrungslinien.js`: **Ergibt nichts.** Reine Rechnung, Ausgabe per `textContent` und CSSOM. Nebenbei: Der Aufwand ist O(n³) in der Zahl der Rahmen einer Seite (Kapitel 6).
- `13c-rahmenstil.js`: **Ergibt nichts.** Die zwei `style:`-Zeichenketten sind Konstanten, Farben gehen durch `hexOk` und `LW.farbe`.
- `13d-ketten.js`: Ausser SEC-26: `textLaenge` setzt `LW.saeubern(...)` in ein losgelöstes `div`. Der Zweig ohne Bereinigung ist toter Code, weil `LW.saeubern` immer da ist.
- `13e-umfluss.js`: Ausser SEC-26: `shape-outside` und Masse stammen aus gerechneten Zahlen. Die Hülle prüft `isFinite` (`:45`).
- `13f-ebenen.js`: Ausser SEC-24: Der Export entfernt ausgeblendete oder nicht druckbare Rahmen (`LW.ebenen.ausgabe` in PDF, Word, PowerPoint verwendet).
- `13g-hilfslinien.js`: Ausser SEC-25 und SEC-26: Linien per CSSOM, Einstellungen nur im Geräte-Speicher.
- `13h-gruppen.js`: **Ergibt nichts.** Nur Geometrie, die Schleife in `L.oberste` ist auf 50 begrenzt.
- `13i-anker.js`: Ausser SEC-23 (a) und SEC-26: Das einzige `innerHTML` (`:401`) ist eine Konstante.
- `13i-objektformate.js`: **Ergibt nichts.** Alle Werte laufen durch `ofPrueft`/`normObjektformat`, Ausgabe per `text:`.

## 5. Abdeckung

«Style» und «setAttr» sind Zeilen, die ein Suchmuster trifft, jede Zeile einzeln gelesen. «Sel» sind Selektoren mit Id aus dem Dokument. «CSSOM» heisst, dass die Zuweisung nicht aus dem Wert ausbrechen kann.

| Datei | Zeilen | ganz gelesen | HTML | Sel | Style | setAttr | JSON.parse | Ergebnis |
|---|---|---|---|---|---|---|---|---|
| 05-symbole.js | 88 | ja (Datentabelle) | 0 (2 Aufrufe `LW.glas.symbol`) | 0 | 0 | 0 | 0 | nichts |
| 06b-story.js | 400 | ja | 0 | 1 | 0 | 0 | 3 | SEC-26; SEC-23 (d) vermutet |
| 06c-kaskade.js | 578 | ja | 0 (CSS-Textbau: 2) | 0 | 0 | 0 | 3 | **SEC-21**, SEC-22 |
| 06d-migrationen.js | 166 | ja | 0 | 0 | 0 | 0 | 2 | nichts |
| 07b-abschnitte.js | 194 | ja | 0 | 0 | 0 | 0 | 0 | nichts |
| 09-feld.js | 64 | ja | 0 | 0 | 4 | 4 | 0 | nichts |
| 10c-ferne-seiten.js | 57 | ja | 0 | 0 | 0 | 0 | 0 | nichts |
| 10d-fluss.js | 670 | ja | 1 (+1 Lesen) | 7 | 8 | 3 | 0 | SEC-26 |
| 11-seiten.js | 686 | ja | 0 | 0 | 4 | 14 | 2 | nichts |
| 11b-bogen.js | 194 | ja | 0 | 0 | 1 | 2 | 0 | nichts |
| 12-text.js | 668 | ja | 0 | 0 | 2 | 8 | 4 | SEC-22 |
| 12b-autofit.js | 242 | ja | 0 | 3 | 8 | 0 | 0 | SEC-26 |
| 12c-nummerierung.js | 442 | ja | 0 (CSS-Textbau: 1, sicher) | 0 | 4 | 5 | 2 | SEC-23 (b) |
| 13-objekte.js | 1328 | ja | 0 | 6 Zeilen (8 Abfragen) | 18 | 5 | 3 | SEC-23 (c), SEC-26 |
| 13b-fuehrungslinien.js | 370 | ja | 0 | 0 | 2 | 1 | 0 | nichts |
| 13c-rahmenstil.js | 367 | ja | 0 | 0 | 1 | 1 | 1 | nichts |
| 13d-ketten.js | 261 | ja | 1 (bereinigt) | 1 | 1 | 5 | 0 | SEC-26 |
| 13e-umfluss.js | 364 | ja | 0 | 2 | 0 (+7 über Alias) | 2 | 0 | SEC-26 |
| 13f-ebenen.js | 255 | ja | 0 | 0 | 2 | 4 | 0 | SEC-24 |
| 13g-hilfslinien.js | 384 | ja | 0 | 2 | 7 | 3 | 0 | SEC-25, SEC-26 |
| 13h-gruppen.js | 115 | ja | 0 | 0 | 0 | 0 | 0 | nichts |
| 13i-anker.js | 471 | ja | 1 (Konstante) | 3 (+1 geprüft) | 12 | 5 | 0 | SEC-23 (a), SEC-26 |
| 13i-objektformate.js | 334 | ja | 0 | 0 | 4 | 1 | 0 | nichts |
| **Summe** | **8 698** | | **3** | **25 Zeilen** | **78** | **63** | **20** | |

Weitere Senken (Dateien des Pakets durchgesucht, jeweils 0 Treffer): `new RegExp`, `eval`, `new Function`, `cssText`, `setAttribute('style'…)`, `on*`-Zuweisungen als Zeichenkette, `fetch`, `XMLHttpRequest`, `import()`, `window.open`, `postMessage`, `sendBeacon`, `Worker`, `outerHTML`, `insertAdjacentHTML`, `srcdoc`, `DOMParser`.

Die 20 `JSON.parse`-Stellen sind alle Kopien eigener Objekte (`JSON.parse(JSON.stringify(x))`), ausser `06d-migrationen.js:133`, das den eigenen Speicher liest (Diagnosebefehl). Kein `JSON.parse` fremder Dateien im Paket.

## 6. Was mir ausserdem aufgefallen ist

- **Dokumentschutz, Stellen mit reiner DOM-Änderung** (alle werden anschliessend von `LW.aendern` abgewiesen oder verworfen, kein Modellzugriff ohne Prüfung):
  - `12-text.js:622-660` (`LW.pinselAnwenden`): ändert das DOM und ruft dann `E.syncAusDom`.
  - `12-text.js:224-232`: Folgevorlage nach Enter setzt `data-vorlage` am neuen Absatz.
  - `10d-fluss.js:325-335`: Übernahme aus der Fortsetzung.
  - Der Pinsel (`pinsel`) wird beim Wechsel des Modus nicht zurückgesetzt (kein Hörer auf `modus`). Nach dem Wechsel zu «Lernende» läuft `LW.pinselAnwenden` bei `mouseup` weiter und ändert das gezeichnete DOM, das Modell nicht. Das ist eine Anzeige-Unstimmigkeit, vermutet.
- **`auchGesperrt: true`** (schaltet in `LW.aendern` die Modusprüfung aus) steht an drei Stellen: `12b-autofit.js:142`, `12c-nummerierung.js:151`, `13i-anker.js:331`. Die Aufrufer schützen sich selbst: `bearbeitbar()` (12b), `istBearbeiten(doc)` (13i-anker), in 12c nur mittelbar über den Fall, dass `neuBekannt` die sichtbaren Blöcke enthält. Der Dokumentschutz (`doc.schutz`) gilt in `LW.aendern` weiterhin.
- **`nurLesen`:** `LW.aendern` prüft `doc.nurLesen` nicht. `LW.gesperrt()` tut es. Befehle, deren `aktiv` nur den Modus prüfen (`nurBearbeiten` in `11-seiten.js:19`, `imText` in `12-text.js`), lassen Änderungen im Speicher zu. Gespeichert wird so ein Dokument nie (`16-rahmen.js:253`, `:566`; `04-ablage.js:406`). Also kein Datenverlust, nur Unstimmigkeit.
- **Gleiche Ursache, andere Datei** (nicht verfolgt): `59-lp-export.js:83` benutzt `LW.schriftCss(m.schrift)` für den Lernpfad-Export in ein `style`-Attribut. Dort geht ein Dokumentwert ungefiltert in die Ausgabedatei.
- **Leistung:** `13b-fuehrungslinien.js` rechnet O(n³) in der Zahl der Rahmen auf der Seite, bei jeder Mausbewegung während des Ziehens. Bei tausenden Rahmen friert die Seite ein. `06d-migrationen.js:44-48` (`sortiert`) rekursiert ohne Tiefenbegrenzung, nur im Diagnosebefehl.
- **Ideen** (Nummern in meinem Bereich, damit sie nicht mit `IDEE-05` bis `-07` aus a-04 kollidieren):
  - **IDEE-21:** Eine zentrale Einlese-Prüfung `LW.dokumentPruefen(doc)` nach `LW.migriere`, die für alle Wege gilt (Projektdatei, Fassungen, Ablage): Ids, `format`, `raender`, `vorlagen` (Feldliste), `ebenen`, `gruppen`, `hilfslinien`, `liste.def`. Sie würde SEC-21 bis SEC-26 an einer Stelle schliessen.
  - **IDEE-22:** Ein Hilfsaufruf `LW.eigen(obj, key)` (`hasOwnProperty` mit Typprüfung) für alle Abfragen nach Dokument-Schlüsseln.
  - **IDEE-23:** Für Etappe 4 (Tests) eine kleine Reihe bösartiger Testdateien (Prototyp-Namen als Ids, `1e999` in `format`, `ebenen: [null]`, `schrift` mit `"}`) und die Prüfung «kein `pageerror`, keine Anfrage nach aussen».

## 7. Was ich nicht geprüft habe

- **Nichts ausgeführt.** Kein Browser, kein Node, kein Testlauf. Die Wirkungen (SEC-21 bis SEC-26) sind aus dem Code gefolgert.
- **Gadget-Suche zu SEC-22:** nicht gemacht. Ob jemand `schrift`, `groesse`, `farbe`, `zeilenhoehe`, `ausrichtung`, `umbruch` von einem Objekt ohne eigenen Wert weiterverwendet, ist offen.
- **Dateien ausserhalb des Pakets, nur zur Herkunftsverfolgung und nur in Teilen gelesen:**
  - `00-kern.js` (ganz) und `02-ui.js` (ganz)
  - `06-modell.js`: Zeilen 150-220, 318-515, 518-669
  - `10-editor.js`: Zeilen 14-130, 182-198, 245-290
  - `34-fassungen.js`: Zeilen 205-304
  - `07-dossier.js`: Zeilen 330-430
  - `55-verweise.js`: Zeilen 40-80, 205-250
  - `79-lineal.js`: Zeilen 300-370
  - `45-export-word.js`: Zeilen 538-570
  - Alles andere in diesen Dateien habe ich nicht beurteilt.
- **Aufrufer der Funktionen aus meinem Paket** (z. B. `17c-bereich-formatvorlagen.js`, `68b-vorlagenpakete.js`, `30-tabellen.js`, `14*-band-*.js`): nicht gelesen. Weitere Schreibstellen in `doc.vorlagen[...]` sind dort wahrscheinlich.
- **CSS-Dateien** (`ziel/src/css/*.css`): nicht gelesen. Ich habe nicht geprüft, wie `[data-fassung]` und `lw-fern` dort wirken.
- **Exportwege der Zeichenvorlagen-Schrift** (Word, PowerPoint, PDF): nicht verfolgt.
- **`block.vorgabe` und `block.wert`** der Ausfüllfelder gehen im PDF-Export als Vorgabe in das Formular (`40-export-pdf.js:1439-1456`). Ob das für Lösungen missbraucht werden kann, habe ich nicht untersucht (Export liegt in einem anderen Paket).

## 8. Was ich für unklar halte

- **Ob die Laufzeit des Artefakts** (Iframe, Sandbox, CSP des Hosts) Anfragen aus eingeschleustem CSS blockt. Davon hängt ab, ob SEC-21 nur die Anzeige betrifft oder auch Daten nach aussen trägt.
- **Ob `04-ablage.js` beim Laden** weitere Prüfungen macht (z. B. für `format`). Ich habe die Datei nicht gelesen. Der Bericht a-04 sagt «Ablage (eigene Daten, ohne Schema)».
- **Ob `E.taste`-Hörer** (`10-editor.js:912`) Fehler fangen. Davon hängt ab, wie weit SEC-26 in `13d-ketten.js:182` reicht (`rahmenElVon` im Tastenhörer).
- **Ob SEC-23 (d)** (Ketten mit Prototyp-Namen als Rahmen-Id) einen Verlust im Dokument bewirkt. Aus dem Code folgt «Rahmen fällt aus der Kette», ich habe es nicht durchgespielt.
- **Ob `JSON.parse('1e999')` in der Ablageschicht** zu `Infinity` im Dokument führt oder vorher abgewiesen wird (SEC-25): im Projektimport wird es nicht abgewiesen (gelesen, `34-fassungen.js:224-282`).
