# Etappe 2, Welle 1: Funde Sicherheit (Prüfer #4)

Branch `claude/quirky-cannon-tbkewm`. Strikt nur lesend (Read, Grep, Glob). **Gemessen habe ich nichts.** Alles ist **gelesen** oder **vermutet**. Das Grep-Werkzeug kennt kein Look-around, deshalb sind meine Muster einfach gehalten. Mustersuchen sind Untergrenzen, keine Beweise der Abwesenheit.

## 1. Kurzfazit

- **Keine Funde «kritisch» oder «hoch».** 15 Funde: 3 mittel (SEC-01 bis SEC-03), 12 niedrig. Eine ausnutzbare XSS-Stelle habe ich nicht gefunden.
- **Hauptpfad solide (gelesen):**
  - Zentrale Positivliste `LW.saeubern` (`00-kern.js:244`).
  - `absatz`, `tabelle`, `kasten` und Fussnoten werden bei jedem Zeichnen bereinigt, nicht nur beim Laden.
  - Die Importe (Word, PowerPoint, HTML) bauen aus eigenen, maskierten Zeichenketten.
  - Fremdes HTML 1:1 läuft in einem Iframe ohne `allow-scripts`, mit eigener CSP.
- **Schwächen am Rand:**
  - Lernpfad-Rohblöcke werden mit einer Sperrliste in die Hauptseite gehängt (SEC-03, SEC-04).
  - Keine CSP, keine Prüfsummen, keine Isolierung, bei weitem Recht `full-access` (SEC-01, SEC-02).
  - Privatsphäre in Exporten und Ablage (SEC-08 bis SEC-11).
- **Datenabfluss nach aussen:** Nur Claude, und erst nach Klick im Dialog. Im eigenen Code stehen keine fremden Netzadressen ausser Links, die man selbst anklickt. Echte Secrets gibt es keine.

## 2. Checkliste: was ich je Punkt abgesucht habe

### Punkt 1: XSS und Injection

| Muster | Treffer | Ergebnis |
|---|---|---|
| `innerHTML` | 97 Treffer in 38 Dateien, alle einzeln eingeordnet | siehe unten |
| `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval(`, `new Function`, `srcdoc`, `javascript:`, `createContextualFragment`, `DOMParser`, `setHTML` | 31 Treffer in 12 Dateien | siehe unten |
| `setTimeout`/`setInterval` mit Zeichenkette, `setAttribute('on…')`, `.onX='…'`, `Function(`, `with(` | 0 | nichts gefunden |

Die 97 `innerHTML`-Stellen verteilen sich so:
- Sie lesen nur (`return x.innerHTML`).
- Sie schreiben in ein `template` oder `textarea`, also in inerte Behälter.
- Sie schreiben Konstanten (SVG-Symbole).
- Sie schreiben das Ergebnis von `LW.saeubern`.
- Sie schreiben das Ergebnis von `rein()` in `59-kasten.js:24`, das zuerst `LW.saeubern` aufruft.
- Offene Punkte: nur `59-lp-zeichner.js` (SEC-03, SEC-04) und `84b-mermaid.js:436` (SEC-07, `importNode`).

Der einzige Aufruf von `ui.el` mit dem Schlüssel `html` (`71-referent.js:115`) übergibt eine Konstante.

Weitere Ergebnisse zu Punkt 1:
- **Zwischenablage** (`10-editor.js:1080-1105`): `text/html` geht durch `absaetzeAusHtml` und `LW.saeubern`, Reintext durch `LW.esc`. `drop` wird verhindert (`:1143`). `00b-zitat-einfuegen.js` filtert auf `p, blockquote, em, strong, br`, ohne Attribute ausser `data-vorlage`, mit Schutz gegen DOM-Clobbering (`:141-152`).
- **Word, PowerPoint, HTML-Import:**
  - `44-import-word.js:804-837`, `46-import-pptx.js:129-155` und `48-import-html.js:61-125` bauen Zeichenketten mit `LW.esc`; Links nur `https?:`/`mailto:`; am Ende `LW.saeubern`.
  - Die HTML-Importe parsen inert (DOMParser).
- **HTML 1:1** (`35-htmldossier.js`):
  - Gebaut: Iframe `sandbox: 'allow-same-origin allow-modals'` (`:155`), also ohne Skripte. `D.bereinige` (`:34-64`) entfernt Skripte, Rahmen, `on*`, aussen liegende URLs und `meta[http-equiv]`. Eigene CSP `default-src 'none'; img-src data:…` als erstes Kind von `<head>`.
  - Beim Speichern wird nochmals bereinigt (`:92`).
  - «Frei gestalten» misst in einem Iframe mit `sandbox="allow-same-origin"` (`49-lp-frei.js:430`).
- **Vault** (`31-vault-suche.js:590-662`): Markdown wird erst durch `esc` gemaskiert, dann `einfuegenHtml`. Anzeige per DOM-Text.
- **Claude-Antworten** (`91-hilfe-auftraege.js`, `92-hilfe.js`):
  - JSON streng geprüft. Text kommt nur als Textknoten (`ersetzeImHtml`) oder über `LW.saeubern`/`LW.esc`. Bei Übersetzungen mit Auszeichnung müssen die Marken gleich bleiben (`:149-151`).
  - Übernommen wird nur nach Klick.
  - Die `<text>`-Begrenzer lassen sich zwar durch Dokumenttext schliessen (`:34-36`), aber die Wirkung bleibt auf einen prüfbaren Vorschlag beschränkt. Kein Fund.
- **MathJax** (`85-formeln.js`): Es wird zu PNG gerastert; nachgeladen wird nur Eingebautes.
- **Mermaid** (`84b-mermaid.js:161`): `securityLevel: 'strict'`, `htmlLabels: false`. Siehe SEC-07.

### Punkt 2: Eingabeprüfung

- **Dateinamen:**
  - `LW.dateiname` (`00-kern.js:762`) ersetzt Pfadzeichen, kürzt und entfernt führende Punkte.
  - `20-app.js:33-39` (`saeubere`, `pfadOk`) erlaubt nur flache Namen in `Ausgabe` und `Sicherung`.
  - `03-ablage-datei.js:18-30` kodiert alles ausser `[a-z0-9_-]`.
  - `43-pdfwerkstatt.js:29-35` erzwingt `.pdf`.
  - Pfad-Traversal: nichts gefunden.
- **Pfade:** `31-vault-suche.js:75-89` (`normiere`) sperrt `..` und `\`. `lstat` lehnt Verknüpfungen ab. Die `realpath`-Prüfung entfällt still, wenn `D.fs.realpath` fehlt (`:580`, vermutet folgenlos). `98b-material.js:169` (`R.pfadOk`) erlaubt nur `material/…`.
- **URLs:**
  - `55-verweise.js:49-67` und `98b-material.js:172` (`R.linkOk`) lassen nur `https:`/`http:`/`mailto:` zu.
  - `40-export-pdf.js:1287` und `45-export-word.js:1200` prüfen ebenfalls.
  - `LW.saeubern` lässt nur `https?:`, `mailto:`, `#` zu (`00-kern.js:186-187`).
- **JSON:**
  - Rund 100 `JSON.parse`-Stellen, fast alle sind Tiefenkopien.
  - Fremde Eingaben: Projektdatei (`34-fassungen.js:224-282`, strukturell geprüft, neue Dokument-Id, nur `absatz`/`tabelle` bereinigt, Medientypen per Positivliste), Claude-Antwort, Ablage (eigene Daten, ohne Schema).
  - **Prototype Pollution:** abgesucht mit `__proto__`, `setPrototypeOf`, `constructor.prototype`, `obj[a][b] =` und mit Namen wie `merge`, `extend`, `setPath`. Keine rekursive Mischfunktion, keine Stelle für globale Verschmutzung. Schlüssel aus Dateien setzen höchstens den Prototyp eines lokalen Objekts. Bei `ersetzeInhalt` (`16-rahmen.js:331-341`) kann `__proto__` das eigene Dokument-Objekt umhängen, ohne Rechtegewinn. Nichts gefunden.
- **Grössenlimits:**

| Eingabe | Grenze |
|---|---|
| Word, PowerPoint, HTML | 40 MB (entpackt 600 MB) |
| Projektdatei | 54/40 MB |
| Bild | 25 MB |
| CSV (Seriendruck) | 2 MB, 500 Zeilen, 40 Spalten |
| PDF | 64 MB, 30 Dateien |
| Medien | 4 MB (Konto) bzw. 20 MB (Datei-Ablage) |
| Claude-Text | 12 000 Zeichen |
| Formel | 2000 Zeichen |

  Ungeprüft bleibt die Grösse eines Dokuments im Speicher (nur `QuotaExceededError`).
- **RegExp mit Nutzereingabe:**
  - `new RegExp(` an 41 Stellen in 12 Dateien.
  - Nutzereingaben sind maskiert (`32-suchen.js:49`, `31-vault-suche.js:440`, `80-pruefregeln.js:525-531` über `maske`). Übrige Muster sind konstant oder stammen aus der Regeltabelle.
  - Ein ReDoS ist nicht belegt (siehe Abschnitt 8).

### Punkt 3: Anmeldung, Sitzung, Rechte

- **Keine eigene Anmeldung.** Die Identität kommt aus `window.claude.use('user').id()` (`04-ablage.js:36-45`). Fehlt sie, wird in `localStorage` gespeichert.
- **Fähigkeiten:**

| Fähigkeit | Wo | Wofür |
|---|---|---|
| `db` | `04-ablage.js:36` | Konto-Speicher `data/users/<uid>` |
| `user` | `04-ablage.js:36`, `96-kommentare.js:64` | Id, Name |
| `desktop` | `04-ablage.js:50`, `20-app.js:467`, `31-vault-suche.js:36` | fs, shell, notification, tray, Menu, window, screen, install, permissions |
| `assets` | `04-ablage.js:574` | Videos bis 20 MB |
| `downloads` | `00-kern.js:781` | Speichern |
| `sample` | `90-hilfe-adapter.js:25` | Claude |

- **Manifest** (`00-kopf.html:8`): `full-access, shortcuts, notifications, menu-bar, overlay`.
- **Schutz-Mechanismus** (`97-schutz.js`): wirkt wie dokumentiert (`:3-4`, «schützt vor Versehen»). Die Sperre sitzt im Kern (`LW.gesperrt`, `00-kern.js:303`, `10-editor.js:251`). Rückgängig umgeht sie nicht (`00-kern.js:577-581`). PBKDF2 mit 210 000 Runden. Die «Brücke» (`:434-505`) ist toter Code. Zugriffskontrolle ist es nicht (SEC-15).
- **Getrennt pro Nutzer:** nur im Konto-Modus (`data/users/<uid>`). Alles andere siehe SEC-11.
- **Verschlüsselte Projektdatei** (`34-fassungen.js:80-141`): AES-GCM 256, PBKDF2 600 000 Runden, Zufallssalz und -IV, Kennwort nicht gespeichert. Gut. Nur gibt es keine Mindestlänge (IDEE-06).

### Punkt 4: Datenabfluss

- **Netzstellen im eigenen Code**, abgesucht mit `fetch(`, `XMLHttpRequest`, `import(`, `sendBeacon`, `WebSocket`, `EventSource`, `new Worker`, `postMessage`, `message`:
  - `fetch` an 4 Stellen mit konstanter oder gleich-ursprünglicher Adresse (`01-lib-eingebettet.js:68`, `08-medien.js:101`, `76-handzettel.js:155`, `98b-material.js:348`).
  - `import()` einmal (`43-pdfwerkstatt-renderer.js:19`, `lib/pdfjs-pdf.min.js`).
  - `XMLHttpRequest`, `fetch` und `import(` stehen sonst nur in Fremdcode (`86-sprache-lib.js:488`, Emscripten); dort wird das Wasm als `wasmBinary` übergeben (`89-sprache-rechtschreibung.js:28`).
  - `postMessage` und `message`-Hörer: keine. `BroadcastChannel` nur in `71-referent.js` (selber Ursprung, Meldungen geprüft).
  - `https?://` im JS: nur XML-Namensräume und Beispieltexte. CSS: keine externe `url(`/`@import`.
- **Was an Claude geht:** Text von Absätzen und Zellen (markiert oder ganzes Dokument), Wort und Satz, übersetzter Text. Der Dialog zeigt den Text und die ganze Anfrage, gesendet wird erst nach Klick (`90-hilfe-adapter.js:124-172`). Warnung vor Namen steht da.
- **Zwischenablage:** «Kontext für Claude» legt Titel, alle Absätze, Tabellen und Formatvorlagen ohne Rückfrage in die Zwischenablage (`92-hilfe.js:392-406`). Der Hinweis zu Namen folgt erst nach dem Kopieren.
- **Exporte:**
  - Metadaten sind sauber: PDF Titel, Creator, Producer, Daten (`40-export-pdf.js:1759-1764`); DOCX `creator`/`lastModifiedBy` 'Lernwerkzeug' (`45-export-word.js:2230`); PPTX `author = ''` (`42-export-pptx.js:2032`).
  - Ausnahme: Kommentar-Autor (SEC-08).
  - Lokaler Pfad `/Users/…`: nur in totem Datenfeld (SEC-12).
- **In `localStorage`** (nur im Browser-Modus Dokumente):
  - `lw1:` (Dokumente, Fassungen, Medien, Bausteine, Wörter), unverschlüsselt.
  - `lw1-ui:` (Oberflächenzustand, gemerkte Ordnerpfade `~/Desktop/BFS/…`).
  - Einzelschlüssel `lw-hilfe-aus`, `lw-hilfe-sprache`, `lw-datei-recht-gefragt`, `lw-autokorrektur-aus`.
- **Konto-Modus:** Alle Dokumente (auch Seriendruck-Listen mit Namen) liegen in der Konto-Datenbank.
- **Weitere Quellen von Daten nach aussen:**
  - Vorlesen (SEC-10).
  - Web-Suche im Material: nur beim Klick auf einen Link.
  - Bildschirm- und Mikrofonaufnahme (`77-aufnahme.js`): lokal, Dateien gehen in den Download.

### Punkt 5: Abhängigkeiten

- `LW.ladeSkript` (`00-kern.js:708`) hat 17 Aufrufzeilen in 10 Dateien. Alle übergeben konstante relative `lib/…`-Pfade. Fremde Skript-, Link- oder Bildquellen gibt es nicht.
- Eine Integritätsprüfung gibt es nirgends: keine `integrity=`, keine Prüfsummen in `bauen.py`. Siehe SEC-01 und SEC-02.
- `new Function`/`eval` stehen in 8 Fremddateien unter `original/lib/`. Für eine strenge CSP wäre `unsafe-eval` nötig (unklar, Abschnitt 8).
- Versionen:
  - Chart.js 4.6.2, JSZip 3.10.2, PptxGenJS 3.12.0, MathJax 4.1.3 (bestätigt).
  - **Neu:** `mammoth.browser.min.js:7` bündelt JSZip **3.7.1**, `pptxtojson.umd.js:1` JSZip 3.10.1 (SEC-02).
  - Version unbekannt (gelesen: keine Angabe): docx, mammoth, pptxtojson. Mermaid fehlt im Repo.

### Punkt 6: Sonstiges

- **Secrets:** Muster für Schlüssel, Token, Bearer, private Schlüssel, Anbieterpräfixe über `ziel/src`: 0 echte Treffer. Die Wörter «Token» und «token» stehen in CSS und JS-Kommentaren, die Base64-Fetzen in `90-ende.html:40` sind Zufall.
- **`target=_blank`:** nur an 3 Stellen, alle mit `rel="noopener noreferrer"` (`55-verweise.js:229`, `98b-material.js:878`, `:1473`). `window.open` einmal (`49-beamer.js:137`, eigene Adresse, selber Ursprung). Sanitizer-Links haben kein `target`.
- **`#lw-beamer=<id>`** (`49-beamer.js:281-297`): öffnet nur ein eigenes Dokument mit bekannter Id.
- **Datei-Ablage und Pfad-Traversal:** nichts gefunden (siehe Punkt 2).
- **`pruefen.sh`:** SEC-14.

## 3. Befunde

Alle Gegenprüfungen stehen auf «offen» (Prüfer #8). **gelesen** heisst: im Code gesehen. **vermutet** heisst: aus dem Code geschlossen, nicht ausgeführt.

### SEC-01 · Weites Recht, ein Skriptraum, keine CSP

- **Ort:** `ziel/src/rest/00-kopf.html:8`; `ziel/src/js/01-lib-eingebettet.js:56-58`; `ziel/src/js/20-app.js:53,64-77,166`; `ziel/src/js/03-ablage-datei.js:206-220`
- **Zitat:** `{"permissions": ["full-access", "shortcuts", "notifications", "menu-bar", "overlay"]}` · `s.textContent = t + '\n//# sourceURL=lw-eingebettet/' + norm(url); … document.head.appendChild(s)`
- **Schwere:** mittel
- **Stand:** Zustand **gelesen**, Ausnutzung **vermutet**
- **Beleg:**
  - Eigener Code (rund 100 000 Zeilen), 8 Fremdbibliotheken und `window.claude` laufen in einem Skriptraum.
  - In `ziel/` (ohne `original/` und `referenz/`) gibt es keine CSP, keine Referrer-Policy und kein `integrity=`. Die einzigen CSP-Zeilen stehen in den zwei Dossier-Bereinigern (`35-htmldossier.js:60`, `49-lp-frei.js:407`).
  - Nach der Zustimmung zu `full-access` kann jeder Code in dieser Seite Dateien lesen und schreiben und mit `D.shell.openPath` Dateien öffnen.
  - Der Dialogtext (`20-app.js:53`, «schreibt nur in diese Ordner») beschreibt Code-Disziplin, keine technische Grenze.
- **Auslöseweg:**
  - Eine veränderte Bibliotheksdatei.
  - Oder eine künftige Lücke in der Bereinigung.
  - Dann `window.claude.use('desktop').fs…` oder `LW.app.roh()` (`20-app.js:452`).
- **Vorschlag:**
  - CSP prüfen: `object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'self'; connect-src 'self'`. Ob die Laufzeit das erlaubt, ist **unklar**.
  - `LW.app.roh()` nicht im globalen Objekt anbieten.
  - Dateirecht erst nach Klick anfordern.
- **Prüfung danach:** `rauch.js` (0 `pageerror`) und je Export eine Datei.
- **Gegenprüfung:** offen

### SEC-02 · Lieferkette: keine Prüfsummen, Herkunft nicht nachvollziehbar

- **Ort:** `ziel/bauen.py:12-13`; `ziel/src/js/01-lib-eingebettet.js:1`; `ziel/src/rest/90-ende.html:2-40`; `ziel/original/lib/mammoth.browser.min.js:7`; `ziel/original/lib/pptxtojson.umd.js:1`
- **Zitat:** `for d in ("lib","schriften"): if not (ziel/d).exists(): shutil.copytree(W/"original"/d, ziel/d)` · `i.version="3.7.1"` (in mammoth) · `zs.version="3.10.1"` (in pptxtojson)
- **Schwere:** mittel
- **Stand:** Zustand **gelesen**; Auswirkung **vermutet**
- **Beleg:**
  - Kein Hash-Vergleich beim Bauen.
  - Das Einbett-Skript `bauen-einbetten.py` fehlt (Kopf von `01-lib-eingebettet.js`). Zwei der vier eingebetteten Bibliotheken sind nicht zeichengleich mit `original/lib/` (Karte, Abschnitt 11, gemessen von A).
  - Die Versionen von docx, mammoth, pptxtojson sind unbekannt.
  - mammoth bündelt JSZip 3.7.1. Nach meinem Wissen, ohne Netz nicht nachgeprüft, behebt erst 3.8.0 eine Pfadangabe-Lücke (CVE-2022-48285, «Zip Slip»). Im Browser ohne Dateizugriff vermutlich folgenlos.
  - PptxGenJS 3.12.0 mit dem Unterpaket `image-size` (Baseline 9).
- **Auslöseweg:** manipulierte oder unbemerkt ausgetauschte Datei im Repo oder im Bauablauf. Jede Bibliothek läuft mit den Rechten aus SEC-01.
- **Vorschlag:**
  - `lib-pruefsummen.json` im Repo; `bauen.py` bricht bei Abweichung ab.
  - Einbett-Skript ins Repo.
  - Versionsliste in `LIZENZEN.md`.
- **Gegenprüfung:** offen

### SEC-03 · Lernpfad-Rohblöcke: Sperrliste in der Hauptseite, ohne Isolierung

- **Ort:** `ziel/src/js/59-lp-zeichner.js:125,133,169-198,655-658,1241`; `ziel/src/js/48-lp-import.js:643`; `ziel/src/js/34-fassungen.js:269-273`
- **Zitat:** `B.html_legacy = (b, k) => { const t = k.dok.createElement('template'); t.innerHTML = b.props.html; bereinige(t.content);` · `const ENTFERNEN = new Set(['script', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'foreignobject']);`
- **Schwere:** mittel
- **Stand:** Aufbau **gelesen**; eine Umgehung habe ich **nicht** gefunden; die Randlücken sind **vermutet**
- **Beleg:**
  - Der Import bewahrt das fremde HTML als `props.html`. Es wird bei jedem Zeichnen mit einer Sperrliste bereinigt und direkt in die Hauptseite gehängt. Im Unterschied zu `35-htmldossier.js:155` gibt es keinen Iframe.
  - Die strenge Prüfung beim Import (`pruefeSicher`, `pruefeRoh`) läuft nur im Duldsam-Modus (`48-lp-import.js:643`). Die Oberfläche nutzt immer diesen (`59-lernpfad.js:117`, `48-lp-import.js:1600`).
  - Der Projektimport bereinigt nur `absatz` und `tabelle` (`34-fassungen.js:271-272`). Ein `lp`-Block aus einer fremden Projektdatei wird allein von `bereinige` gehalten.
  - Geprüft sind unter anderem `on*`, `script`/`iframe`/`object`/`embed`/`foreignObject`, `javascript:`, `vbscript:`, `data:text/html`, `url()` ausser `#` und `data:image`, Formulare werden zu `div`, Animationsziele.
  - Randlücken:
    - (a) `style="position:fixed;inset:0;z-index:…"` im Attribut wird nicht entschärft. Das tut nur die Regel für `<style>` (`:1241`). Mögliche Überdeckung der Oberfläche.
    - (b) `id` und `name` ausser `lw-…` bleiben. DOM-Clobbering von `window.JSZip` und ähnlichen Namen: Der Code prüft `window.JSZip ? … : LW.ladeSkript(…)` (`45-export-word.js:833`), also bricht der Export (Selbst-DoS).
    - (c) `<a href="data:image/svg+xml,…">` bleibt erlaubt (`gefaehrlich` sperrt nur `text/html` und `xhtml`).
- **Auslöseweg:** ein fremdes Lernpfad-Dossier (HTML) oder eine fremde `.lernwerk.json`.
- **Vorschlag:**
  - Rohblöcke in einem Iframe mit `sandbox` zeigen oder per Positivliste bereinigen.
  - `lp`-Blöcke beim Projektimport durch `bereinige` führen.
  - `position:fixed`/`sticky` auch in `style`-Attributen entschärfen.
  - ids und names mit Präfix versehen.
- **Prüfung danach:** Beispiel-Dossier mit `<a href=javascript:…>`, `<img onerror>`, `style=position:fixed` importieren; es darf nichts laufen und nichts überdecken.
- **Gegenprüfung:** offen

### SEC-04 · SVG-Symbol aus ungeprüften Attributwerten

- **Ort:** `ziel/src/js/48-lp-import.js:396,410-411`; `ziel/src/js/59-lp-zeichner.js:430-434`
- **Zitat:** `var datei = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + a.viewbox + '" fill="' + a.fill + '" stroke="' + a.stroke + …`
- **Schwere:** niedrig
- **Stand:** **gelesen**; Wirkung **vermutet**
- **Beleg:**
  - `nurAttrs` prüft nur die Namen der Attribute, nicht die Werte.
  - `viewbox` aus der fremden Datei kann `"` enthalten, ein Wert bricht dann aus dem Attribut aus.
  - Die Asset-Datei wird beim Zeichnen als Inline-SVG eingesetzt (`t.innerHTML = text.trim(); bereinige(t.content);`). Allein `bereinige` hält sie.
- **Auslöseweg:** Lernpfad-Dossier mit präpariertem `<svg class="ic" viewbox='…">…'>`.
- **Vorschlag:** Werte mit `escapeHtml(v, true)` schreiben oder per Muster prüfen (`viewBox` nur Zahlen, Farben nur Farbwörter).
- **Gegenprüfung:** offen

### SEC-05 · `LW.saeubern` übernimmt alle `data-*` von `<span>` und kann an einem Attributnamen scheitern

- **Ort:** `ziel/src/js/00-kern.js:190-192`; Aufrufer `ziel/src/js/10-editor.js:1021`, `ziel/src/js/34-fassungen.js:271`, `ziel/src/js/91-hilfe-auftraege.js:150`
- **Zitat:** `if (/^data-/.test(a.name) && a.name !== 'data-fmt') { neu.setAttribute(a.name, a.value); behalten = true; }`
- **Schwere:** niedrig
- **Stand:** **gelesen**; Fehlverhalten **vermutet**
- **Beleg:**
  - Interne Marker wie `data-lw-fassung`, `data-lw-fn`, `data-lw-ref`, `data-lw-kommentar`, `data-zv` kommen so aus fremdem HTML ins Dokument. Ein eingefügtes `<span data-lw-fassung="lehr">` verschwindet in der Lernenden-Fassung (`07-dossier.js:380-386`).
  - Ein Attributname mit `"` ist im HTML-Parser erlaubt. `setAttribute` wirft dann, vermutlich `InvalidCharacterError`. Einfügen und Projektimport brechen ab. Das ist ein Selbst-DoS ohne Skript.
- **Auslöseweg:** Kopieren aus einer fremden Webseite oder Datei; fremde Projektdatei.
- **Vorschlag:** Positivliste der bekannten `data-*`-Namen; `try/catch` um `setAttribute`.
- **Gegenprüfung:** offen

### SEC-06 · Ids aus Dateien gehen ungeprüft in Selektoren

- **Ort:** `ziel/src/js/34-fassungen.js:269-273`; `ziel/src/js/10-editor.js:811`
- **Zitat:** `if (typeof b.id !== 'string') b.id = LW.neueId('b');` · `sEl.querySelector('[data-block="' + blockId + '"]')`
- **Schwere:** niedrig
- **Stand:** **gelesen**; Wirkung **vermutet**
- **Beleg:**
  - Mindestens 93 Stellen in 40 Dateien verketten Ids in `querySelector(All)` (Mustersuche, Untergrenze). `CSS.escape` kommt nur einmal vor (`96-kommentare.js`).
  - Eine Projektdatei mit Block-Id `x"]` löst beim Springen oder Navigieren einen `SyntaxError` aus.
  - Kein Skript, nur Funktionsausfall dieses Dokuments.
- **Vorschlag:** Beim Projektimport alle Ids auf `/^[\w-]{1,64}$/` prüfen oder neu vergeben (IDEE-05).
- **Gegenprüfung:** offen

### SEC-07 · Mermaid-Vorschau hängt SVG als DOM in die Hauptseite

- **Ort:** `ziel/src/js/84b-mermaid.js:432-436` (Einstellungen `:161`, Laden `:298`)
- **Zitat:** `svg.removeAttribute('style'); buehne.appendChild(document.importNode(svg, true));`
- **Schwere:** niedrig
- **Stand:** **gelesen**; Wirkung **unklar**
- **Beleg:** Der Schutz hängt allein an `securityLevel: 'strict'` der Bibliothek. `lib/mermaid.min.js` fehlt im Repo, die Version steht nur im Kommentar (11.17.2).
- **Vorschlag:** Vorschau als `<img src="data:image/svg+xml…">` oder als PNG zeigen, wie im Export.
- **Gegenprüfung:** offen

### SEC-08 · Konto-Name als Kommentar-Autor in Projektdatei und Word-Datei

- **Ort:** `ziel/src/js/96-kommentare.js:64-73,374`; `ziel/src/js/45-export-word.js:270`
- **Zitat:** `var namen = ['name', 'displayName', 'fullName'] …` · `author: String(k.autor || 'Unbekannt')`
- **Schwere:** niedrig
- **Stand:** **gelesen**
- **Beleg:**
  - Der Name aus `user` wird ohne Rückfrage als `autor` in `doc.kommentare` geschrieben.
  - Er steht in der Projektdatei und, bei Fassung «Alles» oder «Lehrperson», in `comments.xml` der Word-Datei. Die Fassung «Lernende» entfernt Kommentare (`07-dossier.js:397-398`).
- **Vorschlag:** Anzeigename abfragen oder «Lehrperson» als Vorgabe. Beim Export ein Hinweis.
- **Gegenprüfung:** offen

### SEC-09 · Export-Voreinstellung «Alles» nimmt «Nur Lehrperson»-Stellen, Notizen und Kommentare mit

- **Ort:** `ziel/src/js/07-dossier.js:411-419`; `ziel/src/js/17-panel.js:519-527`
- **Zitat:** `F.wahl = function () { if (LW.zustand.modus === 'lernende') return 'lern'; var w = LW.zustand.exportFassung; return w === 'lehr' || w === 'lern' ? w : 'alle'; };`
- **Schwere:** niedrig
- **Stand:** **gelesen** (Design)
- **Beleg:**
  - Vorgabe ist «alle».
  - Lösungen der Kästen sind trotzdem aus (`59-kasten.js:153-157`).
  - «Nur Lehrperson»-Textstellen, Notizen und Kommentare bleiben in der Datei.
  - Die Auswahl «Welche Fassung?» erscheint nur, wenn das Dokument Fassungsmarken hat. Der Hinweistext ist klar («beide Fassungen zusammen»).
- **Auslöseweg:** Lehrperson exportiert für Lernende, ohne auf «Lernende» zu stellen.
- **Vorschlag:** Rückfrage, wenn Lehrperson-Inhalt da ist und «Alles» gilt (IDEE-07).
- **Gegenprüfung:** offen

### SEC-10 · Vorlesen: Netzstimmen nicht ausgeschlossen, Kopfkommentar sagt das Gegenteil

- **Ort:** `ziel/src/js/95-vorlesen.js:5,52-68,277-280`
- **Zitat:** `Durch dieses Modul geht nichts ins Netz.` · `a.voice = st;` (Wahl ohne Prüfung von `localService`)
- **Schwere:** niedrig
- **Stand:** **gelesen**; Wirkung **vermutet**
- **Beleg:** In Browsern mit Netzstimmen (z. B. Chrome) geht der vorgelesene Text an den Stimmendienst. Das Werkzeug wählt dort nach Sprache, nicht nach «lokal».
- **Vorschlag:** `v.localService === true` bevorzugen; bei Netzstimme Hinweis. Kommentar anpassen.
- **Gegenprüfung:** offen

### SEC-11 · Ablage nicht je Nutzerin getrennt (ausser im Konto-Modus)

- **Ort:** `ziel/src/js/03-ablage-datei.js:9,163`; `ziel/src/js/04-ablage.js:20-21,693-694`
- **Zitat:** `var ORDNER = '~/Bau/Lernwerkzeug-Artefakt/Daten';` · `laeuft = F.exists(ORDNER + '/' + MARKE).then(…)`
- **Schwere:** niedrig
- **Stand:** **gelesen**; Folge **vermutet**
- **Beleg:**
  - Konto-Modus: `data/users/<uid>`, getrennt.
  - Datei-Modus: ein Ordner je Mac-Benutzer, ohne Konto-Kennung.
  - Browser-Modus: `localStorage` je Ursprung und Profil.
  - Einstellungen (`lw1-ui:`, `lw-hilfe-aus` …) sind nie je Konto getrennt.
  - Die einmalige Übernahme aus dem Konto wird von einer einzigen Marke gesteuert. Ein zweites Konto auf demselben Mac-Benutzer sieht die Dokumente des ersten und seine eigenen werden vermutlich nicht übernommen.
- **Vorschlag:** Konto-Kennung im Ordnernamen oder Dateinamen; Marke je Konto.
- **Gegenprüfung:** offen

### SEC-12 · Lokaler Benutzername und Ordner in ausgelieferten Daten

- **Ort:** `ziel/src/js/80-pruefregeln-daten.js:11`; `ziel/src/js/80-pruefregeln-lp.js:21,33`
- **Zitat:** `"vorlage": "/Users/davidbasic/Desktop/BFS/lernende-app/app/src/dossier_pruefen.js"`
- **Schwere:** niedrig
- **Stand:** **gelesen**
- **Beleg:**
  - Das Feld `herkunft.vorlage` wird zur Laufzeit nicht gelesen. `VORLAGE` in `80-pruefregeln-lp.js:32-36` ist nirgends benutzt.
  - Der Pfad steht in der gebauten Seite und im öffentlichen Repo. Er geht nicht in Exporte.
- **Vorschlag:** Felder und tote Konstante entfernen; Herkunft nur als Datei und Prüfsumme nennen.
- **Gegenprüfung:** offen

### SEC-13 · Schutz vor Zip-Bomben stützt sich auf Kopfangaben

- **Ort:** `ziel/src/js/44-import-word.js:7,583`; `ziel/src/js/46-import-pptx.js:7,32-33`
- **Zitat:** `var MAX_ENTPACKT = 600 * 1024 * 1024;   // Schutz vor ZIP-Bomben` · `summe += (f._data && f._data.uncompressedSize) || 0;`
- **Schwere:** niedrig
- **Stand:** **gelesen**; Wirkung **vermutet**
- **Beleg:**
  - Die Summe stammt aus den Angaben im ZIP-Kopf, die ein Angreifer setzt.
  - 600 MB entpackt ist für einen Browser-Tab hoch.
  - Ob JSZip abweichende Angaben vor dem Entpacken erkennt, habe ich nicht geprüft.
- **Vorschlag:** Grenze deutlich tiefer (z. B. 150 MB), Einzeldateien begrenzen.
- **Gegenprüfung:** offen

### SEC-14 · `pruefen.sh` schreibt in festen Pfad unter `/tmp`

- **Ort:** `ziel/pruefen.sh:5`
- **Zitat:** `node --check "$j" >/dev/null 2>/tmp/lw-check.txt`
- **Schwere:** niedrig
- **Stand:** **gelesen**
- **Beleg:** Ein vorbereiteter Symlink `/tmp/lw-check.txt` liesse eine Fremddatei überschreiben. Das braucht einen zweiten Benutzer auf demselben Rechner.
- **Vorschlag:** `mktemp`.
- **Gegenprüfung:** offen

### SEC-15 · Dokumentschutz und Modus «Lernende» sind keine Zugriffskontrolle

- **Ort:** `ziel/src/js/16-rahmen.js:216-224`; `ziel/src/js/97-schutz.js:3-4,18`
- **Zitat:** `LW.setzeModus = function (m) { if (m !== 'bearbeiten' && m !== 'lernende') return; if (LW.zustand.modus === m) return; …` · `Das Kennwort schützt vor Versehen, nicht vor jemandem, der sich auskennt.`
- **Schwere:** niedrig
- **Stand:** **gelesen**; dokumentiertes Verhalten, kein Mangel
- **Beleg:**
  - Der Moduswechsel hat keine Prüfung.
  - `doc.schutz` liegt im Dokument selbst (Datei oder Projektdatei bearbeitbar).
  - Word-Export schreibt Dokumentschutz ohne Kennwort (`45-export-word.js:9`).
  - Wer das Gerät an Lernende gibt, gibt auch Lösungen frei.
- **Vorschlag:** Nur klar benennen, nicht als Sicherheitsmerkmal zeigen.
- **Gegenprüfung:** offen

## 4. Ideen

- **IDEE-01:** Isolierung und CSP (siehe SEC-01), `LW.app.roh()` nicht öffentlich.
- **IDEE-02:** Im Dialog «An Claude senden» den Text gegen Spaltenwerte von `doc.serie` und Kommentar-Autoren abgleichen und «Namen gefunden: …» warnen.
- **IDEE-03:** Beim Speichern der unverschlüsselten Projektdatei warnen, wenn `doc.serie`, Kommentare oder Lösungen drin sind.
- **IDEE-04:** `01-lib-eingebettet.js:17-21`: `script[data-url]` nicht auf die eingebetteten Knoten eingrenzen heisst, dass ein früher im Dokument stehendes `script[data-url]` den Treffer übernähme. Auf `script[id^="lw-lib-"]` einengen.
- **IDEE-05:** Schema-Prüfung der Projektdatei: erlaubte Schlüssel, Ids `/^[\w-]{1,64}$/`, Längen.
- **IDEE-06:** Kennwort für Projektdatei: Mindestlänge und Stärkeanzeige.
- **IDEE-07:** Export mit «Alles» fragt nach, wenn Lehrperson-Inhalt vorhanden ist.

## 5. Was mir ausserdem aufgefallen ist

- **SONST-01:** Die Projektdatei erlaubt als Medientyp nur `image/png`, `image/jpeg`, Video und Audio (`34-fassungen.js:278`). Lernpfad-Symbole sind SVG (`48-lp-import.js:357`, `59-lernpfad.js:104`). Vermutlich gehen sie beim Rundlauf «Projektdatei speichern, dann übernehmen» verloren. Kandidat für BUG, an #6.
- **SONST-02:** `bauen.py:8` prüft nur `</script`. Der HTML-Zustand «Skriptdaten doppelt maskiert» (`<!--` … `<script ` ohne `-->`) könnte das Skriptende verschlucken. Heute nicht ausgelöst: das einzige `<script` im JS (`48-lp-import.js:692`) steht in einem `-->`-Paar und hat `\b` dahinter. Vermutet (nach der HTML-Spezifikation, nicht ausgeführt).
- **SONST-03:** Drei Schlüsselfamilien in `localStorage` (`lw1:`, `lw1-ui:`, einzelne `lw-…`). Das erschwert Löschen und Export.
- **SONST-04:** Toter Code mit Sicherheitsbezug: die «Brücke» in `97-schutz.js:434-505`. Sie würde bei fehlendem `LW.gesperrt` still aktiv.
- **SONST-05:** `LW`, `LW.faehigkeit` und `LW.app.roh()` sind global zugänglich. Das liegt an der Bauart, der Zugriff auf `window.claude` ist ohnehin frei.
- **SONST-06:** Eingebettete Schriften fehlen im Repo (`original/schriften/` leer). Die Mermaid-Datei fehlt. Das Verhalten der dann fehlschlagenden Zweige ist nicht geprüft.

## 6. Was ich nicht geprüft habe

- **Nichts ausgeführt:** kein Browser, kein Test, keine Messung. Ob eine der Lücken im echten Artefakt wirkt (Laufzeit, CSP, Sandbox des Artefakts), weiss ich nicht.
- **Ganz gelesen:** `00-kern.js`, `01-lib-eingebettet.js`, `03-ablage-datei.js`, `04-ablage.js`, `08-medien.js`, `10b-zitat-anbindung.js`, `20-app.js`, `34-fassungen.js`, `35-htmldossier.js`, `48-import-html.js`, `56-fassung.js`, `90-hilfe-adapter.js`, `91-hilfe-auftraege.js`, `92-hilfe.js`, `97-schutz.js`, `bauen.py`, `pruefen.sh`, `src/rest/00-kopf.html`.
- **Teilweise gelesen:** `00b-zitat-einfuegen.js`, `02-ui.js`, `03-glas.js`, `06-modell.js`, `07-dossier.js`, `10-editor.js`, `16-rahmen.js`, `17-panel.js`, `31-vault-suche.js`, `32-suchen.js`, `37-serie.js`, `40-export-pdf.js`, `42-export-pptx.js`, `43-pdfwerkstatt.js`, `43-pdfwerkstatt-renderer.js`, `44-import-word.js`, `45-export-word.js`, `46-import-pptx.js`, `48-lp-import.js`, `49-beamer.js`, `49-lp-frei.js`, `55-verweise.js`, `59-kasten.js`, `59-lp-einfuegen.js`, `59-lp-zeichner.js`, `60-bilder.js`, `61-spruenge.js`, `64-symbole.js`, `65-schaubild.js`, `70-notizen.js`, `71-referent.js`, `77-aufnahme.js`, `80-pruefregeln-daten.js`, `80-pruefregeln-lp.js`, `84-diagramme.js`, `84b-mermaid.js`, `85-formeln.js`, `95-vorlesen.js`, `96-kommentare.js`, `98b-material.js`.
- **Nie geöffnet, nur mit Mustern abgesucht (rund 100 Dateien):** `05-symbole`, `06b-story`, `06c-kaskade`, `06d-migrationen`, `07b-abschnitte`, `09-feld`, `10c-ferne-seiten`, `10d-fluss`, `11-seiten`, `11b-bogen`, `12-text`, `12b-autofit`, `12c-nummerierung`, `13-objekte`, `13b` bis `13i` (alle 13x), `14-band` und `14c` bis `14i`, `15-schau`, `16b-schnellzugriff`, `17b` bis `17e`, `18-befehlsfeld`, `19-zoomleiste`, `19b`, `19c`, `21b-seitengestalt`, `30-tabellen`, `33-zaehlen`, `36-felder`, `38-barrierefrei`, `41-bibliothek-plus`, `43-pdfwerkstatt-kern`, `47-direktformat`, `48-lp-import-arten`, `50-funktionen`, `51-kopffuss`, `52-fussnoten`, `53-verzeichnis`, `54-navigation`, `54b`, `57-bausteine`, `58-vorrat` (nur Kopf), `58-werkzeugleiste`, `58c-zeichenwerkzeuge`, `59-kasten-daten`, `59-lernpfad`, `59-lp-export`, `59-lp-pdf`, `59-lp-suchen`, `59-sonderbausteine`, `60-absatzmarken`, `62-formen`, `63-ausrichten`, `66-folien`, `67-master`, `67b-muster`, `67b-musteransicht`, `68-designs`, `68b-vorlagenpakete`, `68c-vorlagenpakete-daten`, `69-seitenvorlagen`, `69-seitenvorlagen-daten`, `72-uebergaenge`, `73-animationen`, `74-medien`, `75-zeichnen`, `76-handzettel`, `78-schwebe`, `79-lineal`, `80-pruefregeln`, `81-stilsuche`, `82-autotext`, `83-grafik`, `86-sprache-lib` (Fremdcode, nur Kopf), `87-sprache-daten` (Daten, nur Kopf), `88-sprache`, `89-sprache-rechtschreibung`, `93-vergleich`, `94-sonderzeichen`, `98-wellen`, `99-start`.
- **CSS (81 Dateien):** nur auf externe URLs abgesucht. **HTML-Teile:** `10-nach-css.html`, `20-geruest.html`, `30-daten.html`, `90-ende.html` nur auf Skripte, Handler, Formulare und Verknüpfungen abgesucht.
- **Fremdcode** unter `original/lib/` nur auf Versionszeilen und `eval`/`new Function` untersucht.
- **Grosse Dateien** (`87-sprache-daten`, `58-vorrat`, `68c`, `86-sprache-lib`) fehlten in einigen Mustersuchen. Dafür habe ich je eigene Kontrollen gemacht: in 87, 58, 68c, 69, 59-kasten-daten und 80-daten stand nichts Ausführbares ausser dem Namensraum `www.w3.org`. In 86 steht Emscripten-Code mit `fetch` und `XMLHttpRequest`, der bei übergebenem `wasmBinary` nicht benutzt wird.

## 7. Was ich für unklar halte

1. Ob die Laufzeit des Artefakts die Seite sandboxt (eigener Ursprung für `localStorage`, eigene CSP) und was `full-access` genau erlaubt.
2. Ob die Konto-Datenbank die Trennung `data/users/<uid>` selbst erzwingt.
3. Ob `lib/*.js` im Artefakt neben der Seite ausgeliefert wird. Fällt es weg, fehlen Word-Import und -Export, Diagramme, Formeln und die PDF-Vorschau ohne Ersatz. Wird es ausgeliefert, ist die Herkunft ungeprüft (SEC-02).
4. Ob eine strenge CSP trotz `new Function` und `eval` in 8 Bibliotheken möglich ist (`unsafe-eval`).
5. Ob `setAttribute` bei Attributnamen mit `"` tatsächlich wirft (SEC-05).
6. Ob im Zielbrowser Netzstimmen für `speechSynthesis` angeboten werden (SEC-10).
7. Ob die Regex `V_TAG` (`48-lp-import.js:693`) bei bösartigen Dossiers katastrophal zurückläuft. Die Eingabe wird vorher durch `pruefeRoh` auf wohlgeformte Tags beschränkt; unbelegt.
8. Ob der Mermaid-Pfad (SEC-07) mit der echten Datei sicher ist.
9. Ob JSZip abweichende Grössenangaben im ZIP-Kopf vor dem Entpacken erkennt (SEC-13).

## 8. Vorschläge fürs Gedächtnis (Entscheid beim Auftraggeber)

- Das Programm bereinigt fremdes HTML zentral mit `LW.saeubern` (Positivliste, `00-kern.js:244`). Neue Stellen müssen dort durch. Ausnahme: Lernpfad `bereinige` (Sperrliste). Quelle: Lektüre von `00-kern.js` und `59-lp-zeichner.js`.
- Das Repo ist laut `ziel/CLAUDE.md` öffentlich. Der Pfad `/Users/davidbasic/…` steht in drei Datenfeldern (SEC-12). Quelle: Baseline 10 und eigene Prüfung.
- Das Grep-Werkzeug kennt kein Look-around (nur einfache Muster). Quelle: zwei Fehlversuche in dieser Sitzung.
- Memory war leer (`memory_list`), nichts Vorhandenes verwendet.
