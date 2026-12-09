# Runde 2: Material im Lernwerkzeug. Regeln und Verträge für alle Pakete

Auftrag von David (28.11.2026, freigegeben, kein Rückspiegeln, kein Warten auf ein OK):
1. Fotos, Icons und mehr aus `/Users/davidbasic/Desktop/BFS/lernende-app/inhalte/` einbinden.
2. Material von den freien Plattformen seiner Liste einbinden: Icons, Piktogramme, Emojis, Figuren, Formen, Diagramme, Muster, Farben. «Maximale Gestaltungsmöglichkeiten».
3. Das Werkzeug muss beim Benutzen schnell bleiben.
4. Knöpfe: Darüberfahren zeigt die 10 häufig genutzten Dinge zum direkten Einfügen. Klick zeigt die ganze, übersichtliche Vorschau.
5. **Nichts still weglassen.** Was nicht geht, braucht eine sehr gute, belegte Begründung im Bericht (Lizenzklausel mit Fundstelle, Messwert, Fehlermeldung). «Zu aufwendig» ist keine Begründung.

Es gelten weiter alle Regeln aus `UMBAU-REGELN.md` (Stil ES5, Deutsch Schweiz, `ss`, «…», Tokens, `node --check`, kein `</script` im JS, nur eigene Dateien ändern, Bericht schreiben). Lies sie zuerst.

Ordner: `P` = `/Users/davidbasic/Desktop/Basic Skills Studio Umzug/Lernwerkzeug-Ueberarbeitung`.
- `P/src/…`: Code (ändern nur laut Paketliste). `P/src-runde1/`: Stand vor dieser Runde (nicht ändern).
- `P/material/…`: Nebendateien, die mit dem Artifact veröffentlicht werden. Im Werkzeug erreichbar über den relativen Pfad `material/…`.
- `P/material-bau/roh/<paket>/`: Heruntergeladenes (je Paket ein eigener, leerer Ordner). `P/material-bau/werkzeug/`: eigene Skripte. Python immer mit `python3 -I`. Skripte nie im Download-Ordner ablegen oder von dort starten.
- `P/aenderungen/runde2-<paket>.md`: dein Bericht.

## Was ein Artifact darf (gelesen in der offiziellen Anleitung, 28.11.2026)
- `fetch` zu fremden Servern ist gesperrt. Fremde Bilder laden nicht. Erlaubt: eigene Dateien über relativen Pfad (`fetch('material/x.json')`), `data:` und `blob:`.
- Darum: Alles Material liegt als eigene Datei bei. Keine Live-Suche. Links nach aussen gehen als `<a target="_blank" rel="noopener noreferrer">` (so macht es `55-verweise.js:229`).
- Seite höchstens 16 MiB (jetzt 9,5 MB): **nichts Grosses in die index.html**. Nebendateien: je Datei höchstens 4 MB, damit das Laden kurz bleibt.

## Tempo (Pflicht)
- Beim Start des Werkzeugs wird für Material **nichts** geladen und nichts gerechnet, ausser dem Anmelden der Befehle.
- Pakete laden erst, wenn man sie braucht (erstes Darüberfahren, erstes Öffnen des Reiters), und bleiben danach im Speicher.
- Raster zeichnet höchstens 120 Kacheln auf einmal, weitere beim Scrollen. Suche wartet 120 ms nach dem letzten Tastendruck.
- Keine Bibliothek in die index.html einbetten. Bibliotheken liegen unter `lib/` und laden beim ersten Gebrauch (Muster: wie Chart.js in `84-diagramme.js`).

## Datenvertrag der Pakete (Paket-Bauer liefern, Kern liest)

`P/material/verzeichnis.json` setzt die Leitung aus Teilstücken zusammen. Jeder Paket-Bauer schreibt sein Teilstück nach `P/material-bau/verzeichnis/<name>.json` als Liste solcher Einträge:

```json
{ "id": "lucide", "name": "Lucide", "reiter": "icons",
  "art": "linie", "anzahl": 1600,
  "vb": "0 0 24 24",
  "wurzel": "fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"",
  "teile": [ { "datei": "material/lucide.json", "anzahl": 1600 } ],
  "index": null,
  "sprache": "en",
  "lizenz": "ISC", "lizenzDatei": "material/lizenzen/lucide.txt",
  "quelle": "https://lucide.dev", "urheber": "Lucide Contributors", "fassung": "0.460.0",
  "nennung": null, "geprueft": "2026-11-28", "beleg": "LICENSE im npm-Paket lucide-static@0.460.0" }
```
- `reiter`: `fotos` | `illustrationen` | `icons` | `piktogramme` | `emojis` | `figuren` | `muster` | `farben`.
- `art`: `linie` (einfarbig, Strich, färbbar über `currentColor`), `flaeche` (einfarbig, gefüllt, färbbar), `farbe` (mehrfarbiges SVG, nicht färbbar), `bild` (Rasterbild als Datei), `kachel` (Muster, das sich wiederholt).
- `nennung`: `null`, wenn keine Namensnennung nötig ist. Sonst der fertige Satz für die Quellenzeile, z. B. `"Symbol: Mulberry Symbols, CC BY-SA 2.0 UK"`.
- `sprache`: Sprache der Suchwörter (`de`, `en`).

Teil-Datei (`material/<paket>[-NN].json`), kompakt geschrieben (`separators=(',',':')`, `ensure_ascii=False`):
```json
{ "v": 1, "paket": "lucide", "k": "Gebäude", "eintraege": [
  { "id": "house", "n": "house", "w": "home building living", "k": "Gebäude", "s": "<path d=\"…\"/>" } ] }
```
- `id`: eindeutig im Paket. `n`: Anzeigename. `w`: Suchwörter als ein String, klein, mit Leerzeichen. `k`: Kategorie (deutsch, wenn möglich).
- SVG: `s` = Innenleben des `<svg>`. `vb` nur, wenn es vom Paket-Standard abweicht. Mehrfarbige SVG: alles Innenleben in `s`, `vb` setzen, wenn nötig.
- Rasterbild: statt `s`: `d` (Datei, relativer Pfad `material/…`), `t` (Vorschau als `data:image/jpeg;base64,…`, längste Kante 240 px, Qualität um 60), `b`, `h` (Pixel), `alt` (Alternativtext).
- Hat ein Paket mehr als 1,5 MB: in Teile nach Kategorie schneiden (je höchstens 3 MB) **und** eine Suchdatei `material/<paket>.index.json` liefern: `{ "v":1, "paket":"…", "teile":["material/x-01.json", …], "eintraege":[ ["id","n","w","k",teilNummer], … ] }`. Im Verzeichnis dann `"index": "material/<paket>.index.json"`.

**SVG säubern (Pflicht):** `<script>`, `<foreignObject>`, `on…`-Attribute, `href`/`xlink:href` auf fremde Adressen, `<style>` mit `@import`/`url(` entfernen. Kommentare, Metadaten, Editor-Reste (inkscape, sodipodi) entfernen. Zahlen auf 2 Nachkommastellen runden, wenn das Bild gleich bleibt. Stichprobe ansehen (10 Dateien je Paket als PNG rendern oder Quelltext lesen).

**Lizenz (Pflicht je Paket):** Lizenztext aus dem Paket selbst oder von der offiziellen Seite lesen, nach `P/material/lizenzen/<paket>.txt` kopieren, im Verzeichnis `beleg` ausfüllen (wo gelesen). Davids Liste ist nur ein Hinweis und laut eigener Angabe teilweise ungeprüft. Passt die Lizenz nicht (nur nicht kommerziell, keine Weitergabe als Sammlung, unklar): nicht einbauen und im Bericht die Klausel wörtlich (höchstens ein kurzer Satz) mit Fundstelle nennen.

**Herunterladen:** nur von der offiziellen Quelle (npm-Registry `registry.npmjs.org`, das offizielle GitHub-Repo, die offizielle Seite). Kein Code aus den Paketen ausführen (`npm pack` + entpacken, kein `npm install` mit Skripten; `--ignore-scripts`). Geht das Netz nicht: genaue Fehlermeldung in den Bericht, nichts erfinden.

## Screen-Spec: Fenster «Material» (screenspec, Tiefe: Light)

**Primary user:** David (Lehrperson, baut Dossiers und Folien) | **Platform:** Web, Desktop | **Depth:** Light | **Status:** Draft

### Purpose
Material suchen, ansehen und in die Seite oder Folie einfügen, ohne das Werkzeug zu verlassen. Ohne das Fenster gibt es nur 146 Symbole, 21 Formen und eigene Bilddateien.
**Out of scope:** Material bearbeiten (Zuschneiden bleibt im Bild-Werkzeug), eigenes Material hochladen und verwalten, Live-Suche im Netz.

### Assumptions and Open Questions
| # | Annahme | Folge, wenn falsch | Stand |
|---|---|---|---|
| A1 | Eine Person nutzt das Werkzeug; «häufig genutzt» wird im Browser gemerkt (localStorage). | Zähler müsste in die Datenbank. | Angenommen |
| A2 | Bis rund 25 000 Einträge über alle Pakete. | Suche bräuchte einen Index im Hintergrund. | Angenommen |
| A3 | Suchwörter vieler Pakete sind englisch; ein deutsch-englisches Wörterbuch übersetzt die Eingabe. | Deutsche Suche fände wenig. | Angenommen |

### Layout Structure
```emmet
materialFenster[overlay, col]
  > kopf[row, justify=between, align=center, gap=md]
    > titel[hug]
    + suchfeld[fill]
    + schliessen[hug]
  + koerper[row, fill, gap=md]
    > reiterLeiste[col, gap=xs, hug, scroll=y]
      > reiter*
    + mitte[col, fill, gap=sm]
      > filterZeile[row, wrap, gap=sm, align=center]
        > quellenWahl[hug]
        + kategorien[row, wrap, gap=xs, fill]
          > kategorie*
        + trefferZahl[hug]
      + raster[grid, cols=auto, gap=sm, fill, scroll=y]
        > kachel*
        + mehrLaden?
      + zustand?
    + vorschau[col, gap=sm, w=30%, scroll=y]
      > grossBild
      + name
      + herkunft
      + farbWahl?
      + groesse
      + ortWahl[row, gap=sm]
        > imText
        + frei
      + einfuegen[sticky=bottom]
  + fuss[row, justify=between, align=center, gap=md]
    > quellenLink[hug]
    + hinweis[fill]
```

### Component Details
| Component | Type | Why it exists | Behavior |
|---|---|---|---|
| suchfeld | Suchfeld | Unter Tausenden von Einträgen das Passende finden | Sucht im aktiven Reiter in Name, Suchwörtern, Kategorie; deutsche Eingabe wird über das Wörterbuch um englische Wörter ergänzt; 120 ms Wartezeit; Esc leert zuerst das Feld |
| reiter | Reiter (senkrecht) | Arten von Material trennen, damit das Raster ruhig bleibt | Fotos, Illustrationen, Icons, Piktogramme, Emojis, Figuren, Formen, Schaubilder, Diagramme, Muster, Farben, Im Web suchen. Merkt Suche und Filter je Reiter |
| quellenWahl | Auswahl | Ein Reiter hat mehrere Pakete (z. B. Lucide, Tabler) | «Alle Quellen» oder ein Paket; lädt nur gewählte Pakete |
| kategorie | Umschalt-Chip | Grob eingrenzen ohne Suchwort | Ein Chip aktiv oder keiner |
| trefferZahl | Text (live) | Zeigt, ob die Suche greift | «312 Treffer» |
| kachel | Knopf mit Vorschaubild | Material auf einen Blick vergleichen | Klick wählt und füllt die Vorschau; Doppelklick oder Enter fügt direkt ein |
| mehrLaden | Knopf | Tempo: nicht alles auf einmal zeichnen | Erscheint, wenn es mehr als 120 Treffer gibt; lädt die nächsten 120, auch automatisch beim Scrollen ans Ende |
| vorschau | Feld | Vor dem Einfügen gross sehen, was man bekommt, und woher es stammt | Grosses Bild, Name, Paket, Lizenz, Urheber |
| farbWahl | Farbknöpfe | Einfarbige Icons an das Dokument anpassen | Nur bei `linie`/`flaeche`: Farben des Designs (LW.FARBROLLEN) und Schwarz, Grau, Weiss |
| groesse | Zahl in mm | Passende Startgrösse | Vorgabe je Art; merkt den letzten Wert je Reiter |
| ortWahl | Umschalter | Bild im Text oder frei auf der Seite | Vorgabe: Dokument «im Text», Präsentation «frei»; bei Formen entfällt die Wahl |
| einfuegen | Hauptknopf | Die eine Hauptaktion | Fügt ein, schliesst das Fenster, zeigt eine Meldung, zählt die Nutzung |
| quellenLink | Knopf | Lizenzen offenlegen | Öffnet «Quellen und Lizenzen» |
| Reiter «Im Web suchen» | Linkliste | Stockfotos von Plattformen, die sich nicht einbetten lassen | Suchwort plus je Plattform ein Link, der die Suche im Browser öffnet; darunter die Erklärung «Bild speichern, dann hierher ziehen oder über ‹Eigene Datei› einfügen» und der Lizenzhinweis je Plattform |

### Interaction Rules
| Trigger | Result | Feedback | Reversible |
|---|---|---|---|
| Klick auf Band-Knopf | Fenster öffnet auf dem passenden Reiter | Fokus im Suchfeld | Esc schliesst |
| Darüberfahren über Band-Knopf (200 ms) oder Pfeil nach unten bei Fokus | Schwebe-Auswahl mit 10 Kacheln | erscheint unter dem Knopf | Maus weg (250 ms) oder Esc |
| Klick auf Kachel in der Schwebe-Auswahl | Fügt sofort ein | Meldung «… eingefügt» | Rückgängig (⌘Z) |
| «Einfügen» im Fenster | Fügt ein, Fenster zu | Meldung | Rückgängig |
| Material mit Namensnennung | Bild im Text bekommt die Quellenzeile als Bildbeschriftung; jedes Material trägt das Feld `quelle` | Meldung nennt die Quellenzeile | Beschriftung lässt sich ändern |

### Screen States
| State | Wo | Was man sieht | Was man tun kann |
|---|---|---|---|
| Lädt | Raster, Schwebe-Auswahl | Graue Platzhalter-Kacheln (`.lw-laedt`) | Reiter wechseln, schliessen |
| Keine Treffer | Raster | `ui.leer`: «Keine Treffer für ‹…›» und Knopf «Suche leeren» | Suche leeren, andere Quelle |
| Fehler beim Laden | Raster | `ui.leer` mit `LW.fehlerText` und Knopf «Noch einmal versuchen» | wiederholen |
| Kein Dokument offen oder gesperrt | Einfügen | Knopf aus, Satz mit dem Grund | Dokument öffnen |
| Noch nichts benutzt | Schwebe-Auswahl | Die 10 Vorgaben je Reiter | einfügen |

### Responsive Behavior
- Schmales Fenster: Vorschau wandert unter das Raster und wird niedriger; Reiterleiste zeigt nur Symbole mit Namensschild.
- Niedriges Fenster: Raster scrollt, Kopf und «Einfügen» bleiben sichtbar.

### Accessibility
- Fenster ist ein Dialog (`ui.dialog`), Fokus startet im Suchfeld, kehrt beim Schliessen zum Knopf zurück.
- Reiter: `role=tablist` senkrecht, Pfeiltasten. Raster: Kacheln sind Knöpfe mit Namen (`aria-label` = Name und Paket), Pfeiltasten bewegen im Raster, Enter fügt ein.
- Schwebe-Auswahl ist auch ohne Maus erreichbar (Pfeil nach unten auf dem Knopf), `aria-haspopup`, Esc schliesst und gibt den Fokus zurück. Sie öffnet nie von selbst bei Tastaturfokus.
- Trefferzahl und Ladezustand in einer Live-Region. Bewegung nur mit `--t-schnell`/`--t-mittel`; bei «Bewegung reduzieren» ohne.
- Eingefügte Bilder bekommen einen Alternativtext (aus `alt` oder dem Namen).

Light spec. Not covered: Users and Goals, Entry and Exit Points, Data Requirements, Layout Breakdown, User Flow, Validation Rules, Future Extensibility.

## Tokens (design-system: drei Ebenen)
Das Werkzeug hat schon Grundwerte und Bedeutungs-Tokens in `css/00-werte.css` (`--sand`, `--innen` … und `--text`, `--akzent`, `--kachel`, `--linie`, `--r1…3`, `--a1…12`, `--t-schnell` …). Neu kommt nur die dritte Ebene dazu, im neuen CSS-Modul, und sie verweist ausschliesslich auf vorhandene Tokens:
```css
:root{
  --mat-kachel:96px;                 /* Kantenlänge einer Kachel im Raster */
  --mat-kachel-klein:56px;           /* Kachel in der Schwebe-Auswahl */
  --mat-kachel-f:var(--kachel);      --mat-kachel-f-hover:var(--auswahl);
  --mat-kachel-rand:var(--linie-leise); --mat-kachel-gewaehlt:var(--akzent-rahmen);
  --mat-papier:#FFFFFF;              /* heller Grund hinter dunklen Symbolen (wie .lw-hell) */
  --mat-luecke:var(--a2);            --mat-radius:var(--r1);
  --mat-vorschau-b:300px;
}
```
Keine neuen Farben ausser `--mat-papier` (vorhandene Klasse `.lw-hell` benutzen, wenn sie dasselbe leistet). Zustände je Kachel: normal, hover, gedrückt, gewählt, Fokus, lädt.

## Abgleich mit FaBe Basix (fabe-html, gelesen 28.11.2026 im Artefakt «FaBe Basix», `project/tokens.json`)
Basix: dunkelbraun `#241812`, braun `#5B3A29`, mittelbraun `#976B3F`, gold `#C49A6C`, sand `#DCD0C2`, hell `#F4EEE7`. Werkzeug: `#3D1F12`, `#4A2F24`, Sand `#E6D3B5`, Bordeaux `#5C2028`. **Die Werte stimmen nicht überein.** David hat entschieden «wie beim jetzigen Design»: Die Farben des Werkzeugs bleiben. Niemand ändert Farb-Tokens. Schrift Inter stimmt überein.

## Verträge im Code

### `LW.material` (baut Paket «kern», Datei `js/98b-material.js`)
```js
LW.material.anbieter(reiter, def)
// Ein Modul meldet einen Reiter an, dessen Inhalt es selbst zeichnet (Formen, Schaubilder, Diagramme):
// def = { name: 'Formen', symbol: 'formen',
//         liste: function () -> [{ id, name, gruppe, woerter }],
//         vorschau: function (id, px) -> Element (SVG oder Canvas, px = Kantenlänge) oder Promise<Element>,
//         einfuegen: function (id) -> true | false | Promise,   // fügt ein oder öffnet den eigenen Dialog
//         haeufig: ['id1', … bis 10] }                           // Vorgabe für die Schwebe-Auswahl
LW.material.zeige(reiter)          // öffnet das Fenster auf einem Reiter
LW.material.schwebe(anker, reiter) // zeigt die Schwebe-Auswahl unter einem Knopf
LW.material.gezaehlt(reiter, schluessel) // Nutzung zählen (macht der Kern beim Einfügen selbst)
```
Andere Module melden sich so an (weil `98b` nach ihnen lädt): `LW.an('start', function () { if (LW.material) LW.material.anbieter('formen', {…}); });`
Befehle: `material.zeigen` (arg: Reiter), `material.quellen`, `material.quellenliste`.
Speicher: `lw1-ui:material` = `{ haeufig: { reiter: { schluessel: zahl } }, zuletzt: { reiter: {…} } }`.
Einfügen von Bild-Material: als PNG (einfarbige SVG in der gewählten Farbe, mindestens 1024 Bildpunkte Kante, durchsichtig) oder als Originaldatei (Fotos) über `LW.medien.fuegeEin(blob, name)` (im Text) bzw. `LW.bilder.freiEinfuegen(blob, name)` (frei). Zusatzfelder am Block oder Rahmen: `material = { v:1, paket, id, farbe }` und `quelle = { text, lizenz, url }` (unbekannte Felder trägt der Kern weiter, siehe Kopf von `83-grafik.js`).

## Paketliste (wer welche Dateien ändern darf)
| Paket | Dateien |
|---|---|
| kern | neu `src/js/98b-material.js`, neu `src/css/99c-material.css`, `src/js/14-band.js`, `src/css/31-band.css`, `src/js/58-vorrat.js` (nur Befehl `lizenzen.zeigen`), die Stelle des Hilfe-Menüs in `src/js/16-rahmen.js` |
| formen | `src/js/62-formen.js` (+ zugehöriges CSS, falls vorhanden) |
| diagramme | `src/js/84-diagramme.js`, `src/js/65-schaubild.js`, neu `src/js/84b-mermaid.js`, neu `P/lib-neu/` |
| icons, piktogramme, figuren, eigenes, beigaben | nur `P/material/…` und `P/material-bau/…` |

Neue JS- und CSS-Dateien trägt die Leitung in `src/REIHENFOLGE.json` ein. `bauen.py` und `pruefen.sh` führt nur die Leitung aus.
