# Prüfer #5 (Testlücken): Bericht, Etappe 2, Welle 1

Stand: 9.12.2026, Branch `claude/quirky-cannon-tbkewm`. Ich habe nur gelesen (Read, Grep, Glob) und nichts ausgeführt. Deshalb steht bei keiner Aussage «gemessen». Zählungen stammen aus Grep-Mustern, die Zeilen mit einem Treffer finden und Mehrzeiler übersehen können. Sie sind **gelesen**, nicht gemessen.

Kennzeichnung: **gelesen** = Stelle selbst gesehen. **vermutet** = Folgerung ohne Beleg. **unklar** = nicht entscheidbar. Das Feld «Gegenprüfung» ist bei allen Funden offen, es gehört dem Gegenprüfer.

## 0. Kurzfassung

1. Im Auszug gibt es keine Tests. Der Code verweist aber an mindestens 12 Stellen auf Testdateien, die im privaten Repo lagen und im Auszug fehlen (`material-bau/werkzeug/test-*.js`, `werkzeuge/gold`, `werkzeuge/pruefe-*.js`). `STAND-altes-repo.md` nennt Testreihen mit Zahlen (test-fluss 39, test-story 97, test-kaskade 29, test-objekte 83, test-lpfrei 99, test-kern 24). Etappe 4 sollte diese Tests zuerst beschaffen, bevor sie neue schreibt (TEST-02).
2. `pruefen.sh` und der Rauchtest sichern nur ab, dass die Seite baut und startet. Der Massstab «nicht schlechter als Baseline» (Baseline Abschnitt 6) berührt keinen einzigen Ablauf mit Datenwirkung: Speichern, Laden, Rückgängig, Import und Export sind nicht erfasst (TEST-01, TEST-03, TEST-04).
3. Am riskantesten und ungeschützt sind: Speichern und Laden (`04-ablage.js`), Rückgängig (`00-kern.js`), die Überschreibketten mit der Ladereihenfolge, dann Import und Export.
4. Fehler werden an rund 113 Stellen still verschluckt (try/catch) und an 33 weiteren Stellen als leeres `.catch`. Die meisten sind harmlos (Fokus setzen). Einige betreffen Nutzerdaten (TEST-15 bis TEST-19).
5. Der Code ist für Browser-Tests vorbereitet: `navigator.webdriver` schaltet die Bewegung ab (`03-glas.js:27`), `LW.letzterDownload` hält den letzten Download (`00-kern.js:795`), und es gibt etwa 17 Testhaken («für Tests»). Der Plan für 17 Playwright-Tests steht in Abschnitt 4.

## 1. Was prüft `pruefen.sh`, was nicht? Gibt es eingebaute Selbstprüfungen?

### 1.1 `pruefen.sh` und `bauen.py` (gelesen)

| Prüfung | Wo | Was sie findet | Was sie nicht findet |
|---|---|---|---|
| `node --check` je JS-Datei | `pruefen.sh:5` | Syntaxfehler | undefinierte Namen, Tippfehler in Variablen, falsche Aufrufe. Alles läuft mit `'use strict'`, das wirft erst zur Laufzeit |
| Klammerzählung CSS | `pruefen.sh:6-14` | ungleiche `{`/`}` | falsche Selektoren, Werte, Wirkung |
| Zähler `.bloecke` | `pruefen.sh:17-47` | Anstieg direkter Zugriffe (Grundwert 364) | ob die Zugriffe richtig sind |
| `bauen.py` | `pruefen.sh:48` | Bau läuft. `bauen.py:8` bricht ab, wenn `</script` im JS steht (eine echte Selbstprüfung) | ob das Ergebnis startet |
| «geänderte Dateien» | `pruefen.sh:50` | nichts, `src-original` fehlt (bekannt, Baseline Abschnitt 2) | |

- `pruefen.sh` startet die Seite nicht. Den Rauchtest ruft es nicht auf. Er ist ein eigenes Skript (`docs/etappe-1-messung/rauch.js`).
- `bauen.py` iteriert nur über `REIHENFOLGE.json` (`bauen.py:5-6`). Eine Datei in `src/js/`, die dort nicht steht, wird still nicht ausgeliefert. Der Gegenfall (Eintrag ohne Datei) bricht laut ab.
- Es gibt keine CI. Ein Glob über `.github/**` und `.claude/**` ergab nur `.claude/agents/*.md`, keine Workflows (gelesen).

### 1.2 Eingebaute Selbstprüfungen und Debug-Hilfen

Eine Suche nach `assert`, `console.assert`, `debugger`, «Selbsttest» ergab keinen Treffer im eigenen Code (Fremdcode `86-sprache-lib.js` ausgenommen). Gefunden habe ich:

| Fundstelle | Was es ist | Taugt als Test? |
|---|---|---|
| `06d-migrationen.js:96-121` `LW.migrationInvarianten` (I1 bis I11, ohne I6 und I10) | Echte Invarianten für Datenmigration, z. B. «I9 zweimal migrieren = einmal». Befehl `ablage.migration-pruefen` (`:150`) fährt sie über die ganze Ablage, ohne zu schreiben | **Ja, als Prüforakel.** Läuft nur auf Knopfdruck und braucht Dokumente in der Ablage. Die «goldenen Dokumente» (`werkzeuge/gold`) fehlen im Auszug (`:150`, `STAND-altes-repo.md:507`) |
| `00-kern.js:497-507` `LW.aendern` rollt bei einem Fehler in `fn` zurück | Laufzeitschutz | Nein, aber ein guter Prüfgegenstand für einen Test |
| `00-kern.js:654-663` `LW.verlaufZeichen` («reine Messfunktion (Tests)») | Messhilfe | Ja, als Hilfe |
| `04-ablage.js:114` `A.stat`, `:183` `A._einheiten`, `:575` `A.dateienSetzen` | Testhaken («für Tests»). `_einheiten`: Stücke zusammen = `JSON.stringify(doc)` | Ja, als Hilfe |
| `80-pruefregeln.js` (774 Z.), `80-pruefregeln-daten.js` (28 Regeln), `80-pruefregeln-lp.js` (971 Z.), `38-barrierefrei.js`, `81-stilsuche.js` | **Fachprüfungen für das Dokument der Lehrperson** (Operatoren, Zeitbilanz, Barrieren). Keine Programmtests | Nein. Sie selbst haben im Auszug keine Tests. `R.laeufe` (`80-pruefregeln.js:27`) ist ein Zähler «für Tests» |
| `50-funktionen.js:146` | Der Stand «echt / noch gespielt» ist Buchführung. Der Text sagt selbst «nicht getestet» | Nein (siehe TEST-23) |
| `99-start.js:5` | Bei Startfehler erscheint «Das Werkzeug konnte nicht starten: …» im Text | Als Signal für Playwright brauchbar |
| `03-glas.js:23-27` | `navigator.webdriver` schaltet Bewegung ab. `?glas=voll` schaltet sie für Bewegungstests wieder ein | Hilfe, aber siehe TEST-05 |
| `02-ui.js:50` | «in den Tests sofort»: Fenster schliessen ohne Animation | Hilfe |
| `00-kern.js:16` | Fehler in Ereignis-Hörern gehen als `console.error('LW Ereignis …')` in die Konsole. Eine Konsolenwache sieht sie | Hilfe |

Fazit: Selbstprüfungen, die man als Test nutzen könnte, sind nur `LW.migrationInvarianten` und die Testhaken. Die Prüfregeln (PF) sind Produktfunktion, keine Qualitätssicherung.

### 1.3 Tests aus dem Original-Repo (gelesen, Hinweise im Code und im Stand-Dokument)

Im Code stehen diese Verweise: `13-objekte.js:95`, `13e-umfluss.js:23`, `13i-anker.js:36`, `40-export-pdf.js:819`, `49-lp-frei.js:15`, `90-hilfe-adapter.js:175`, `98b-material.js:57` und `:909`, `44-import-word.js:1553` (`W._t` «für material-bau/werkzeug/test-word-import.js»), `06d-migrationen.js:150`. `ziel/README.md:28` sagt, dass `material` und `material-bau` bewusst fehlen. `13b-fuehrungslinien.js:368` hat `module.exports` und ist damit die einzige Datei, die für Node vorbereitet ist.

## 2. Riskanteste ungeschützte Abläufe, nach Risiko geordnet

Reihenfolge nach Schaden bei einem Fehler. «Schutz» heisst: Im Auszug gibt es keinen Test. Wo ich nur Kopfzeilen oder Grep-Treffer gesehen habe, steht «vermutet».

| Rang | Risiko | Modulgruppe | Ablauf und Stelle | Beleg |
|---|---|---|---|---|
| 1 | Datenverlust beim Speichern | AB | `A.speichern`: Teile unter neuer Generation, Kopf zuletzt, alte Teile danach löschen (`04-ablage.js:404-451`). Wiederverwendung über Fingerabdruck `fpMerke` (`:422-426`). Aufräumen bei Fehler `raeumeNeueAuf` (`:237-246`). Schnitt an Seitengrenzen `einheiten` (`:146-182`) und `teileNachSeiten` (`:190-206`) | gelesen. Eine Verwechslung bei der Wiederverwendung würde alte Teile mit neuem Kopf mischen |
| 2 | Datenverlust beim Rückgängig | KE | `LW.aendern` (`00-kern.js:484-565`), `schritt` (`:568-607`), Story-Unterschiede (`:389-429`), Tipp-Zusammenfassung (`:541`, Fristen `:315`) | gelesen. Komplexeste Stelle des Kerns |
| 3 | Überschreibketten und Ladereihenfolge | alle | `E.rendereSeite` 6-mal ersetzt: `12b:168`, `12c:162`, `13i-objektformate:24`, `21b:60`, `30-tabellen:534`, `67b-muster:330`. Original `10-editor.js:182`. `LW.aendern`: `96-kommentare.js:174`. `LW.migriere`: `06b-story.js:395`, `06d-migrationen.js:38` | gelesen. Ein Fehler beim Start bricht den ganzen Skriptblock ab |
| 4 | Import | IE, LP | `W.ausBytes` (`44-import-word.js:1484`), `P.ausBytes` (`46-import-pptx.js:449`), `H.ausText` (`48-import-html.js:660`), `D.ausText` (`35-htmldossier.js:68`). Bei Fehler wird das neue Dokument gelöscht (`44:1474`, `:1545`, `:1548`; `48:680`) | gelesen. Kein Testmaterial im Repo (Baseline 5.3) |
| 5 | Export | IE | `export.docx` (`45-export-word.js:2297-2364`, mit Rückfallpfad `ketteRueckfall`), `export.pdf` (`40-export-pdf.js:2029`), `export.pptx` (`42-export-pptx.js:2071`) | gelesen. Baseline 5.2 prüft nur Dateigrösse |
| 6 | Einfügen | ED | `beiEinfuegen` (`10-editor.js:1080-1105`: `execCommand('insertHTML')`, Teilung langer Absätze), `LW.saeubern` (`00-kern.js:244`), `window.einfuegenHtml` (`00b-zitat-einfuegen.js`, 899 Z., nicht gelesen) | gelesen (Teil) |
| 7 | Seitenumbruch, Rendern | ED, OB | `E.syncAusDom` (`10-editor.js:552-581`), `leseRahmen` (`:461-520`), Textfluss `F.verteile` (`10d-fluss.js:338`), `06b-story.js` | gelesen (Teil). Messung am DOM, daher schrift- und fensterabhängig |
| 8 | Modellversion, Migration | MO | `LW.migriere` (`06-modell.js:428`), `weiter` (`06d:25-34`), `zielVersion` (`04-ablage.js:346-353`). Die Tabelle der Stufen ist leer, `migriereSchritt` wird nie aufgerufen (Karte). Greift ein Paket in Etappe 4 das Modell an, fehlt jede Sicherung | gelesen |
| 9 | Projektdatei | AB | `projektSpeichern` (`34-fassungen.js:34-54`), `pruefeProjekt` (`:224-282`), Kennwort AES-GCM (`:100-134`) | gelesen |
| 10 | Konflikt zweier Fenster | AB, OF | `storage`-Ereignis (`04-ablage.js:389-401`), Band und Dialog (`16-rahmen.js:539-559`), `fremdenStandAblegen` (`04:369-381`) | gelesen |

Übrige Gruppen (kürzer; vermutet, wo nur Kopfzeile oder Grep gelesen):

| Gruppe | Riskantester ungeschützter Ablauf |
|---|---|
| OB (19 Dateien, 8 599 Z.) | Gruppen, Ketten, Umfluss, Anker. Reine Logik hatte Tests im Original (`13-objekte.js:95`), im Auszug fehlen sie. **vermutet** für den Rest |
| BA, OF | Befehle aus Daten: `14c-band-daten.js` nennt Befehls-IDs. Fehlt eine ID, zeigt sich das erst beim Klick («Noch nicht vorhanden.», `00-kern.js:671`). Kein Konsistenztest (TEST-23) |
| DB | Seriendruck (`37-serie.js`) erzeugt Kopien. Abgeleitete Inhalte (Verzeichnis, Verweise, Fussnoten) laufen über `E.schmueckeAlle` (`10-editor.js:619`). **vermutet** |
| LP (7 775 Z.) | Dialog mit 5 Wegen (`48-import-html.js:719-737`), Original 1:1 mit eigenem Speicherweg (`35-htmldossier.js:98-109`). Im Original gab es `test-lpfrei` (99 Prüfungen), im Auszug fehlt er |
| PR | Schau, Referent im zweiten Fenster (`71-referent.js`), Aufnahme (`77-aufnahme.js`: 8 leere try/catch), Medien (`74-medien.js`). Browser-Rechte in headless eingeschränkt, **vermutet** |
| VD | `LW.vorlagenpakete.aufDoc` (`68b-vorlagenpakete.js:157`, «rein, ohne Oberfläche»). Im Original `pruefe-vorlagen-kette.js` (`STAND-altes-repo.md:564`), fehlt hier |
| SP | Rechtschreibung (WASM), Silbentrennung. Geringes Datenrisiko, aber Startkosten. Nicht gelesen |
| HI | «Übernehmen» ändert Text über `LW.aendern`. `91-hilfe-auftraege.js` verwirft ungeeignete Antworten (rein). Der Weg zu Claude braucht `window.claude`, nicht prüfbar (TEST-21) |
| PF | Hinweise der Prüfregeln können falsch positiv sein. Regeln ohne eigene Tests |
| GR | `lib/mermaid.min.js` fehlt (Baseline). Erwartet wird ein Fehlersatz statt eines Absturzes, ungeprüft |
| UE | `97-schutz.js`: der aktive Teil ist klein, die Brücke ist tot (Karte). `96-kommentare.js:174` hängt sich vor jedes `LW.aendern`. `93-vergleich.js` ist rein |
| MA | `98b-material.js` (1 548 Z.). Der Text sagt «Ziehe die Datei auf die Seite», der Editor verhindert `drop` (Karte). Widerspruch ungeprüft |

## 3. Testbarkeit

### 3.1 Rein, ohne DOM oder mit wenig DOM (billig im Browser per `page.evaluate`)

Alle Dateien sind IIFEs, die `window.LW` brauchen, und es gibt keine Exporte. Ein Test in Node ohne Browser bräuchte Attrappen. Die alten Node-Tests nutzten wohl solche (`06d-migrationen.js:150`, **vermutet**). Der billigste Weg ist deshalb: die Seite laden und die Funktionen in der Seite aufrufen.

| Funktion | Stelle | Bemerkung |
|---|---|---|
| `LW.esc`, `LW.dateiname`, `LW.fehlerText`, `LW.neueId` | `00-kern.js:26`, `:762`, `:89`, `:22` | `neueId` hängt an Zeit und Zufall. `fehlerText` schreibt in die Konsole |
| `LW.saeubern` | `00-kern.js:244` | braucht `document`, billig im Browser. Tabellenfälle: `javascript:`-Link (`:187`), Skript, Markerfarbe |
| `E._tippTitel` | `10-editor.js:537` | «Reine Funktion» |
| Kaskade `LW.vorlageWerte` u. a. | `06c-kaskade.js:29` | «reine Funktion» |
| Invarianten `LW.migrationInvarianten` | `06d-migrationen.js:96` | rein, ruft `LW.saeubern` |
| `A._einheiten` | `04-ablage.js:183` | `join('')` muss `JSON.stringify(doc)` ergeben |
| `F.teil`, `F.rechneUebersatz`, `F.seiteVonBlock` | `10d-fluss.js:34`, `:56`, `:69` | «Nur lesen». `F.verteile` misst am DOM |
| `LW.objekte.logik` (`L.*`) | `13-objekte.js:98ff` | «ohne DOM» |
| `13e` Umfluss, `13h` Gruppen, `13i-anker` | Kopfzeilen | «ohne DOM», **vermutet** für den Rest |
| `R.pruefe(doc)` | `80-pruefregeln.js:411` | «reine Funktion» |
| `V.woerter`, `V.dokumente` | `93-vergleich.js:137`, `:368` | «ohne Nebenwirkung» |
| `K.baue`, `K.pruefe`; `A.grammatik.lies` | `90-hilfe-adapter.js:204`, `:258`; `91-hilfe-auftraege.js:40` | ohne Verbindung |
| `W._t` (Word-Import-Hilfen) | `44-import-word.js:1553` | Testhaken |
| PDF-Rechenhilfen | `40-export-pdf.js:819` | «im Test ohne Browser geprüft» |
| SHA-256 | `48-lp-import.js:238` | «zur Kontrolle gegen crypto.subtle im Test» |

### 3.2 Braucht den Browser

`contenteditable` und Eingaben (`10-editor.js`), `E.rendereSeite` und alle ihre Wrapper, `syncAusDom`, Textfluss-Messung (`10d-fluss.js:163`), Export und Import (JSZip, docx, mammoth, `DOMParser`; die Bibliotheken liegen teils als Dateien neben der Seite, `neu/lib/` muss ausgeliefert werden), Projekt-Kennwort (`crypto.subtle`, nur in sicherem Kontext, `localhost` genügt), Schau, Aufnahme, Vorlesen.

### 3.3 Was Tests verhindert oder verteuert

1. **Globaler Zustand ohne Zurücksetzen.** `LW.zustand` (`00-kern.js:6`), 38 direkte Zuweisungen in 14 Dateien. Dazu Closure-Zustände: `verlauf` (`00-kern.js:313`), `blockOrt` (`:274`), `geladen` (`:707`), `faehig` (`:723`), `fpMerke` (`04-ablage.js:115`), `schmutzig` (`10-editor.js:395`), `F.stand` (`10d-fluss.js:16`). Jeder Test braucht eine frische Seite (Median `load` 642 ms, Baseline 5.1), also einen frischen Kontext.
2. **`window.claude` fehlt.** `LW.faehigkeit` wartet 15 × 100 ms (`00-kern.js:735`). Ohne `claude` ist die Ablage `localStorage` mit Vorsilbe `lw1:` (`04-ablage.js:28-44`). Konto, Datei-Ablage, Vault, Claude-Hilfen und Downloads über das Artefakt laufen nicht (siehe TEST-21). Der Ersatz `LW.letzterDownload` (`00-kern.js:795`) ist gut.
3. **Zeit.** 1 500 ms Autospeichern (`16-rahmen.js:596`), 120 ms Überlauf (`10-editor.js:610`), 1 000/3 000 ms Tipp-Zusammenfassung (`00-kern.js:315`), Fristen 12/15/20 s (`00-kern.js:731`, `04-ablage.js:13`, `:23-24`). `Date.now()` oder `new Date(` stehen an 80 Zeilen in 36 Dateien, Timer an rund 196 Zeilen in 82 Dateien. Playwright 1.63 (Baseline 1) hat `page.clock` (**vermutet**, nicht geprüft).
4. **Zufall.** `Math.random` an 8 Stellen in 6 Dateien (`00-kern.js:24`, `04-ablage.js:136`, `:151`, `:420`, …). IDs und Generationen sind nicht reproduzierbar. Vergleiche müssen IDs normalisieren. Mit `addInitScript` lässt sich `Math.random` setzen, ohne Produktcode zu ändern.
5. **Schrift.** `InterVariable.woff2` und `Questrial` liefern 404 (Baseline 4). Der Seitenumbruch hängt am Ersatzschrift-Mass und ist maschinenabhängig. `10c-ferne-seiten.js` blendet weit entfernte Seiten aus, sie werden dann nicht gemessen (**vermutet** aus der Kopfzeile).
6. **Kein gemeinsames «fertig»-Signal.** Gebraucht werden drei Signale: `LW.zustand.speicher` (`'gespeichert'`, `'offen'`, `'fehler'`, `'konflikt'`), `LW.fluss.beschaeftigt()` (`10d-fluss.js:637`) und der Überlauf-Timer (`10-editor.js:605`, nicht von aussen abfragbar). Die Messskripte warten mit `waitForTimeout(500…2500)` (`ablauf2.js:15`, `ablauf3.js:20`, `ablauf4.js:13`).
7. **Selektoren auf Anzeigetexte.** Die Skripte klicken «Neues Dokument» und füllen den Platzhalter «z. B. Arbeitsblatt Hygiene» (`ablauf2.js:9-10`). Der Nutzer will Schaltflächen zusammenlegen. Tests sollten deshalb `LW.fuehreAus(id)` (375 Befehle) und `data-`Attribute (`data-seite`, `data-rahmen`, `data-block`, `10-editor.js:1088`) nutzen und nur wenige Klick-Tests für die Oberfläche haben.
8. **Bewegung.** Unter Playwright gilt «ruhig» (`03-glas.js:27`). Die Bewegung hat nur `?glas=voll` (`:26`).

## 4. Vorschlag: minimale Sicherung vor dem Umbau (Playwright unter `ziel/tests/`, dazu Funktionstests in der Seite)

### 4.0 Gerüst (Grundlage, zählt nicht als Test)

- Eine Fixture öffnet je Test einen frischen Kontext und die gebaute Seite unter `neu/` (mit `lib/`). Sie setzt die Fenstergrösse fest (1440 × 900) und wartet auf `A.bereit`.
- **Wache:** Der Test scheitert bei jedem `pageerror` und bei jedem `console.error`, ausser den zwei bekannten 404 (genau der Massstab aus Baseline Abschnitt 6, nur je Test). Ebenso bei jedem Toast der Art `'fehler'`, den der Test nicht erwartet (`LW.ui.toast` einhängen).
- Helfer `warteRuhe()`: Schreiben fertig (`LW.zustand.speicher === 'gespeichert'`) und `!LW.fluss.beschaeftigt()`.
- Helfer «Dokument vergleichen» ohne IDs, `createdAt`, `geaendert`.
- `addInitScript` für: Ersatz `window.claude` (nur wo nötig), `Math.random` setzen, falls IDs verglichen werden.
- Aufbau: die Messskripte (`docs/etappe-1-messung/`) sind nur Grundstock. Sie haben keine Prüfungen, kein Pass/Fail (`rauch.js` gibt JSON aus und `rauch.js:21` verschluckt das Warten mit `.catch(() => {})`) und die Adresse `localhost:8765` fest (`ablauf2.js:8`, `ablauf3.js:8`, `ablauf4.js:6`, `libs.js:6`). Sie müssen als Prüfungen neu geschrieben werden.
- Testdokumente müssen **erfunden** sein: Das Repo ist öffentlich (`ziel/CLAUDE.md:43`). Keine Dossiers oder Schülerdaten des Auftraggebers.

### 4.1 Die Tests

«[B]» = sichert den Massstab «nicht schlechter als Baseline» (Baseline Abschnitt 6) ab oder erweitert ihn. Aufwandsschätzung S/M/L ist **vermutet**.

| Nr. | Test | Zweck | Betroffene Dateien | Was genau geprüft wird | B | Aufw. |
|---|---|---|---|---|---|---|
| T1 | **Start und Register** | Ladereihenfolge und Gerüst | `REIHENFOLGE.json`, alle 153 JS, `99-start.js`, `00-kern.js:667-693` | Seite lädt, `LW` da, Ansicht «Bibliothek», 0 `pageerror`, nur die 2 bekannten 404. Der Text «konnte nicht starten» fehlt. Pflichtsymbole vorhanden (`LW.aendern`, `LW.ablage.speichern`, `LW.docxExport.erzeuge`, `LW.regeln.pruefe` …) und Pflichtbefehle (`export.pdf`, `export.docx`, `export.pptx`, `import.docx`, `import.pptx`, `import.html`, `projekt.speichern`, `projekt.laden`). Anzahl Befehle mindestens 375. Dazu Dateigrösse `neu/index.html` höchstens +2 % und Prüfung «jede Datei in `src/js` steht in `REIHENFOLGE.json`» | **B** (Rauchtest, Grösse) | S |
| T2 | **Überschreibketten** | Reihenfolge-Umbau absichern | `10-editor.js:182`, `12b:168`, `12c:162`, `13i-objektformate:24`, `21b:60`, `30-tabellen:534`, `67b-muster:330`, `96-kommentare:174`, `06b-story:395`, `06d:38` | Eine Seite mit nummerierter Liste, Tabelle, Objektformat, Seitenfarbe/Wasserzeichen, Muster rendert alle Wirkungen. Die Kommentarmarke einer Kopie wird beim Einfügen aufgeräumt. Ein Dokument v2 wird migriert und bekommt die Story-Ansicht. Der Test zeigt, wenn ein Wrapper wegen `typeof … === 'function'` nicht installiert ist (`12c:162`, `13i:24`) | **B** | M |
| T3 | **Rückgängig und Wiederholen** | Kern der Änderungen | `00-kern.js:484-663`, `10-editor.js:537` | Tippen, Absatz einfügen, Seite löschen, Rückgängig stellt den Stand JSON-gleich her. Wiederholen ebenso. Tipp-Zusammenfassung (kurz hintereinander = ein Schritt). Fehler in `fn`: Dokument unverändert plus Fehlertoast (`:497-507`). Grenze 200 (`:556`). Mit Textfluss (Story). Dazu das Verhalten bei Schutz (`:576-581`): Charakterisierung | **B** | M |
| T4 | **Speichern und Laden** | Datenverlust | `04-ablage.js:404-451`, `:146-206`, `:274-290`, `16-rahmen.js:563-596` | Dokument (60 Seiten, mit Story) speichern, Seite neu laden, laden, JSON gleich. Kein Teil über 190 000 Bytes. `A._einheiten(doc).join('') === JSON.stringify(doc)`. Änderung eines Absatzes schreibt höchstens 2 Teile (`A.stat`). Quota-Fehler (`localStorage.setItem` wirft): Toast «Speicher voll», Dokument bleibt offen, alte Fassung ganz | **B** | M |
| T5 | **Autospeichern und zwei Fenster** | Konflikt, Verlust beim Schliessen | `16-rahmen.js:592-598`, `:715-730`, `04-ablage.js:369-401` | Änderung führt nach etwa 1,5 s zu «gespeichert». `visibilitychange` speichert. Zwei Seiten im selben Kontext: Fenster B speichert, Fenster A zeigt das Band (`ablage-fremd`). «Meinen Stand behalten» legt vorher die Fassung «Stand aus anderem Fenster» ab | | M |
| T6 | **Konto-Ablage mit Ersatz `window.claude`** | Pfad, der sonst nie läuft | `04-ablage.js:20-45`, `00-kern.js:724-740` | Ersatz mit Speicher im Arbeitsspeicher für `db` und `user`: `A.art === 'konto'`, Schreiben, Lesen, Fehler, Zeitüberschreitung (`:11-16`). Die Form des Ersatzes ist aus dem Code abgeleitet, **nicht** gegen die echte Laufzeit geprüft | | M |
| T7 | **Migration** | Altdokumente erhalten | `06-modell.js:428`, `06d-migrationen.js:25-121`, `04-ablage.js:343-364` | Kleine Fixtures v1, v2, v3, v4 (neuer: `nurLesen`). `LW.migrationInvarianten` ohne Fehler. Zweimal migrieren gleich (I9). Mit einer Test-Stufe über `LW.migriereSchritt`: Sicherung vor dem Speichern, `doc.v` | | M |
| T8 | **Export, Inhalt** | Exporte ohne Verlust | `45-export-word.js:2297-2364`, `42-export-pptx.js:2071`, `40-export-pdf.js:2029`, `00-kern.js:769-807` | Dokument mit Überschrift, Liste, Tabelle, Bild, Fussnote, Kopf-/Fusszeile. Befehl ausführen, `LW.letzterDownload.blob` lesen. DOCX/PPTX über JSZip: Text steht in `word/document.xml`, Folien = Seiten. PDF über pdf-lib: Seitenzahl. `LW.docxExport.meldungen` erwartet. Fehlerpfad: Bibliothek fehlt → Satz mit Hinweis (`45:2349-2354`) | **B** | L |
| T9 | **Import und Round-Trip** | Import ohne Verlust und ohne Waisen | `44-import-word.js:1484-1551`, `46-import-pptx.js:449`, `48-import-html.js:660-681`, `35-htmldossier.js:68` | Die Datei aus T8 über `W.ausBytes` zurück: Text, Überschriften, Tabellen, Blockzahlen je Typ gleich, Bericht vorhanden. Fehlerfälle: leere Datei, kein ZIP, nur Bilder (`44:1506`, `:1512`): Fehlersatz, die Liste `A.liste()` bleibt unverändert (keine Waise) | **B** | L |
| T10 | **Projektdatei und Kennwort** | Sichern ausser Haus | `34-fassungen.js:34-54`, `:100-134`, `:224-282` | `projekt.speichern`, dann `LW.projektPruefen`: gleiches Dokument. Defekte Dateien (kein JSON, `v` zu hoch, Block ohne `typ`): Satzfehler, nichts verändert. Verschlüsselt: richtiges und falsches Kennwort (kostet 600 000 Runden, also etwa Sekunden). Bilder (Base64) | | M |
| T11 | **Einfügen und Säubern** | Fremdinhalt | `10-editor.js:1080-1105`, `00-kern.js:244`, `35-htmldossier.js:34-64` | Künstliche `paste`-Ereignisse: Text, Word-HTML (`mso-`), HTML mit `<script>` und `onerror`, Absatz über 20 000 Zeichen (Teilung, ein Rückgängig-Schritt). `LW.saeubern`-Tabelle. `D.bereinige`: Skripte, `on*`, externe URLs fliegen raus | | M |
| T12 | **Textfluss und Seitenumbruch** | Rendern | `10d-fluss.js`, `06b-story.js`, `10-editor.js:552-581` | 40 Absätze: Seitenzahl wächst, **Gesamttext (Zeichenzahl der Story) bleibt gleich**, nichts geht im Übersatz verloren (`10d:8-9`). Einfügen am Anfang verschiebt, Rückgängig stellt her. `F.seiteVonBlock` stimmt. Nur relative Aussagen (Schrift fehlt, TEST-12) | **B** (Tippen, Rückgängig-Zeit) | M |
| T13 | **Lernpfad-Einfügeweg** | Schmerzpunkt «zu viele Buttons» | `48-import-html.js:719-737`, `35-htmldossier.js:98-109`, `49-lp-frei.js`, `59-lernpfad.js` | Fixture-Dossier: Dialog mit 5 Knöpfen, jeder Weg ergibt die erwartete Dokumentform (`art`, Blocktypen). «Original 1:1» speichern, neu laden, HTML gleich. Das ist die Absicherung für eine Zusammenlegung der Wege | | L |
| T14 | **Befehle und Verzeichnis** | Oberfläche umbauen | `00-kern.js:667-696`, `50-funktionen.js:11`, `14c-band-daten.js`, `18-befehlsfeld.js` | Jede `LW.echt[nr]` zeigt auf einen vorhandenen Befehl. Jeder Befehl hat `ausfuehren`. Jede Befehls-ID in Band, Menü und Befehlsfeld existiert. Kein Massenaufruf aller Befehle (viele öffnen Dialoge). Dazu die Zahl sichtbarer Schaltflächen im leeren Editor als Referenzwert (heute 117, Baseline 5.2) | **B** | M |
| T15 | **Reine Funktionen** | billige Grundlage | `00-kern.js:26`, `:89`, `:762`; `06c-kaskade.js:29`; `80-pruefregeln.js:411`; `91-hilfe-auftraege.js:40`; `93-vergleich.js:137`, `:368`; `13-objekte.js:98`; `10-editor.js:537` | Tabellenfälle je Funktion (je 3 bis 10): `LW.fehlerText` (Quota, Abbruch, Zeitüberschreitung), `LW.dateiname` (Pfadzeichen, Länge), Kaskade (Zyklus, fehlende Basis), Vergleich, Prüfregeln (Operator, Zeitbilanz), Antwort-Prüfung der Claude-Hilfe (kaputtes JSON verwerfen) | | S |
| T16 | **Claude-Hilfe und Vault mit Ersatz** | Pfad ohne Laufzeit | `90-hilfe-adapter.js:25`, `:88`, `91`, `92`, `31-vault-suche.js:36` | Ersatz für `sample`: Grammatikvorschlag übernehmen ändert nur Text und ist rückgängig. Kaputte Antwort: kein Absturz. Ersatz `desktop.fs` für eine Vault-Suche. Wie T6 nur aus dem Code abgeleitet | | M |
| T17 | **Leistungsreferenz** | Massstab «Ladezeit» | `rauch.js`, `ablauf2.js`, `ablauf3.js` | Median aus 5 Läufen von `load`, Tippen (270 Zeichen, 40 Absätze), Rückgängig im 10-Seiten-Dokument, Export-Zeiten, jeweils **vorher und nachher in derselben Sitzung**, Schwelle +20 % (Baseline Abschnitt 6). Mit und ohne `?glas=voll` (TEST-05) | **B** | M |

### 4.2 Reihenfolge und Zuordnung zum Massstab

- Vor dem ersten Paket in Etappe 4 mindestens: Gerüst, T1, T3, T4, T8, T9. Die übrigen je nach den Dateien, die ein Paket in `SPEC.md` berührt (Konfliktmatrix).
- Baseline Abschnitt 6 hat vier Punkte. T1 deckt «Rauchtest» und «Seitengrösse» ab. T17 deckt «Ladezeit» ab. «`pruefen.sh` Exit 0» bleibt wie er ist. Alle anderen Tests gehen über die Baseline hinaus und brauchen die Zustimmung zur Erweiterung des Massstabs.
- Wo Charakterisierungstests nötig sind (Plan Etappe 4, Schritt 2): T3 (Schutz), T10 (Projektdatei für `htmldossier`, siehe TEST-13), T14 (Fehlende Befehle).

## 5. Stille Fehler

**Zählung** (Grep, Fremdcode `86-sprache-lib.js` und `87-sprache-daten.js` ausgenommen):

| Art | Anzahl | Dateien |
|---|---|---|
| `try { … } catch (e) { }` ganz leer | 2 | `11-seiten.js:401`, `59-kasten.js:340` |
| `try … catch` mit nur einem Kommentar im Block («egal», «weiter») | etwa 111 | 56 Dateien. Meist Fokus, Scrollen, Auswahl |
| `.catch(function () {})` leer | 33 | 17 Dateien, am meisten `04-ablage.js` (6), `44-import-word.js` (5), `48-import-html.js` (3), `49-lp-frei.js` (3), `57-bausteine.js` (3) |
| alle `catch (`-Stellen zum Vergleich | 527 | 103 Dateien |

Nicht gezählt sind `catch`-Blöcke mit `return false/null/true` ohne Meldung und `.then(null, function () {})`. Die echte Zahl ist grösser.

Die wichtigsten Stellen mit Datenwirkung stehen in TEST-15 bis TEST-19.

## 6. Befunde

### TEST-01 `pruefen.sh` prüft nur Syntax, Klammern und einen Zähler

- **Ort:** `ziel/pruefen.sh:5`, `:6-14`, `:17-47`, `:48`
- **Beleg:** `node --check "$j" >/dev/null 2>/tmp/lw-check.txt`. Kein Start der Seite, kein Aufruf des Rauchtests.
- **Schwere:** hoch. **gelesen.**
- **Folge:** Ein Tippfehler im Namen einer Variablen in einem selten genutzten Pfad besteht `sh pruefen.sh`. Der Massstab «`pruefen.sh` Exit 0» sagt wenig über Verhalten.
- **Vorschlag:** Ein Aufruf des Rauchtests (T1) als zweiter Schritt, nicht in `pruefen.sh` selbst, weil Playwright dort fehlt.
- **Gegenprüfung:** offen.

### TEST-02 Tests des Originals fehlen im Auszug, obwohl der Code auf sie verweist

- **Ort:** `13-objekte.js:95`, `13e-umfluss.js:23`, `13i-anker.js:36`, `40-export-pdf.js:819`, `49-lp-frei.js:15`, `90-hilfe-adapter.js:175`, `98b-material.js:57`, `44-import-word.js:1553`, `06d-migrationen.js:150`, `ziel/README.md:28`, `ziel/referenz/STAND-altes-repo.md:574`
- **Beleg:** «Test: material-bau/werkzeug/test-objekte.js»; «Node-Tests in werkzeuge/gold»; «test-fluss 39, test-story 97, test-kaskade 29, test-objekte 83, test-lpfrei 99, test-kern 24 … alle grün»; «Was bewusst fehlt: Material und Bilder (`material`, `material-bau`)».
- **Schwere:** hoch. **gelesen.**
- **Folge:** Der Satz «Es gibt keine automatischen Tests» (`ziel/CLAUDE.md:65`, Karte Abschnitt 1) stimmt für den Auszug, nicht für das private Repo. Etappe 4 würde Tests neu bauen, die es schon gibt, und die goldenen Dokumente (`gold-60-seiten`, `gold-alles`, `gold-praesentation`, `gold-lernpfad-probe`) fehlen.
- **Vorschlag:** Den Auftraggeber bitten, `werkzeuge/` und `material-bau/werkzeug/` ohne Material mit ins Repo zu geben (oder nur die Tests). Danach prüfen, welche laufen.
- **Gegenprüfung:** offen.

### TEST-03 Der «Rauchtest» ist ein Messskript ohne Pass/Fail und deckt nur den Start

- **Ort:** `docs/etappe-1-messung/rauch.js:19-21`, `:40`, `ablauf2.js`, `ablauf3.js`, `ablauf4.js`
- **Beleg:** `await page.waitForFunction(() => window.LW && …).catch(() => {});` und am Ende `console.log(JSON.stringify(erg, null, 1))`. Kein `process.exit`, keine Prüfung.
- **Schwere:** hoch. **gelesen.**
- **Folge:** Ein Fehlstart wird nicht zum Exit-Code ungleich 0. Wer den Massstab prüft, muss die JSON-Ausgabe von Hand lesen. Dasselbe Skript wird in Etappe 4 von B als Ersatzprüfung genutzt (Baseline Abschnitt 7).
- **Vorschlag:** Als Test mit Prüfungen neu schreiben (T1).
- **Gegenprüfung:** offen.

### TEST-04 Der Massstab «nicht schlechter als Baseline» berührt keinen Ablauf

- **Ort:** `docs/etappe-1-baseline.md:128-137`, `:100-112`
- **Beleg:** Vier Punkte: `pruefen.sh`, Rauchtest, Seitengrösse, Ladezeit. Die Abläufe in 5.2 (Tippen, Rückgängig, Export) sind Messungen, keine Schwellen. Der Export wurde nur an der Dateigrösse gemessen («Datei 32 261 Bytes»). Nach `reload` prüft `ablauf3.js:37` nur die Ansicht und den Text der Bibliothek, nicht, ob das gespeicherte Dokument zurückkam.
- **Schwere:** hoch. **gelesen.**
- **Folge:** Ein Paket, das Speichern, Import oder Export beschädigt, besteht den Massstab. Auch die Prüfung «Ladezeit +20 %» streut selbst um etwa 15 % (Baseline).
- **Vorschlag:** Massstab um T3, T4, T8, T9 erweitern (Abschnitt 4.2). Entscheid beim Nutzer, weil der Massstab sich ändert.
- **Gegenprüfung:** offen.

### TEST-05 Die Baseline wurde im Ruhemodus gemessen, nicht mit der Bewegung des echten Programms

- **Ort:** `ziel/src/js/03-glas.js:23-27`, `docs/etappe-1-baseline.md:80-122`
- **Beleg:** «Ein Testprogramm (navigator.webdriver) wartet vor jedem Klick, bis nichts mehr federt … Darum stehen dort Hintergrund und Übergänge still». `if (navigator.webdriver && !voll) wurzel.classList.add('lw-ruhig');`
- **Schwere:** mittel. Code **gelesen**. Dass Playwright-Chromium `navigator.webdriver` setzt und die Baseline damit im Ruhemodus lief, ist **vermutet** (nicht geprüft).
- **Folge:** Die Baseline-Zeiten gelten für ein Programm ohne die Glas-Bewegung. Der Auftraggeber nennt «Langsamkeit» als Schmerzpunkt und konnte nicht nachgestellt werden (Baseline 5.3). Die Bewegung ist ein möglicher Grund. An #16 weitergeben.
- **Vorschlag:** T17 zusätzlich mit `?glas=voll` messen.
- **Gegenprüfung:** offen.

### TEST-06 Speichern und Laden ohne jede Absicherung

- **Ort:** `ziel/src/js/04-ablage.js:404-451`, `:146-206`, `:237-246`, `:274-290`
- **Beleg:** `A.speichern` schreibt Teile mit neuer Generation, danach den Kopf, danach löscht es alte Teile. Teile werden nicht neu geschrieben, wenn `fpMerke[ak] === fps[i]` (`:424`). Der Hinweis «für Tests (werkzeuge): Stücke zusammen = JSON.stringify(doc)» (`:183`) zeigt, dass es einen Test gab.
- **Schwere:** kritisch (Datenverlust, Kern jeder Arbeit). **gelesen.**
- **Folge:** Ein Umbau von Ablage, Dokumentmodell oder Story kann Dokumente still beschädigen, auch solche, die schon in der Ablage liegen.
- **Vorschlag:** T4, T5, T6.
- **Gegenprüfung:** offen.

### TEST-07 Rückgängig ohne Absicherung

- **Ort:** `ziel/src/js/00-kern.js:484-607`, `:541`
- **Beleg:** `LW.aendern` speichert Abbilder je Seite und je Story-Block, fasst Tippen zusammen (`opt.tippen … schritt.zeit - letzter.zeit < LW.TIPP_PAUSE`) und hängt Folgeänderungen an (`opt.anhaengen`). 203 Aufrufstellen in 70 Dateien (Karte).
- **Schwere:** hoch. **gelesen.**
- **Folge:** Jeder Umbau an einer der 203 Stellen kann das Rückgängig unvollständig machen. Man merkt es erst, wenn der Nutzer etwas braucht.
- **Vorschlag:** T3. Dazu IDEE-01.
- **Gegenprüfung:** offen.

### TEST-08 Überschreibketten: Ein Wrapper wird still nicht installiert, wenn der Vorgänger fehlt

- **Ort:** `12c-nummerierung.js:162`, `13i-objektformate.js:24`, `:33`, `:36`, `06d-migrationen.js:37`; Liste der Ketten in Abschnitt 2, Rang 3
- **Beleg:** `if (typeof seiteVor === 'function') E.rendereSeite = function (seite, opt) { …`. Fehlt `E.rendereSeite` (z. B. weil die Datei später geladen wird), geschieht nichts, keine Meldung. `06d:37`: `if (typeof kern === 'function' && !kern.__mitTabelle)`.
- **Schwere:** hoch. **gelesen.** Folge **vermutet**: Wer `REIHENFOLGE.json` ändert oder Dateien zusammenlegt, kann eine Wirkung verlieren (z. B. Nummerierung), ohne dass der Rauchtest es merkt, weil er nur die Bibliothek zeigt.
- **Vorschlag:** T2.
- **Gegenprüfung:** offen.

### TEST-09 Import ohne Testmaterial

- **Ort:** `44-import-word.js:1484`, `46-import-pptx.js:449`, `48-import-html.js:660`, `docs/etappe-1-baseline.md:119`, `:259`
- **Beleg:** «Import von Word, PowerPoint, PDF, HTML (kein Testmaterial im Repo)» (nicht gemessen).
- **Schwere:** hoch. **gelesen.**
- **Folge:** Die drei Importe, 3 000 Zeilen, wurden in Etappe 1 nie ausgeführt.
- **Vorschlag:** Der Round-Trip aus T8 und T9 braucht kein fremdes Material: Das Programm erzeugt die Datei selbst und liest sie wieder ein. Ein Mehrwert wäre ein Wordexemplar von einer Fremdquelle (erfundene, harmlose Datei).
- **Gegenprüfung:** offen.

### TEST-10 Der Export wurde nur an der Dateigrösse gemessen

- **Ort:** `docs/etappe-1-baseline.md:109-111`, `ablauf4.js:23`
- **Beleg:** `r = { ms: …, datei: d.suggestedFilename(), bytes: …statSync(p).size }`.
- **Schwere:** hoch. **gelesen.**
- **Folge:** Eine Datei mit 10 342 Bytes kann leer oder falsch sein. Der Rückfall in `45-export-word.js:2301-2311` («Die Textfelder liessen sich nicht verketten») läuft ungeprüft. Er nutzt zudem den Modulzustand `ketteStopp` (`:1648`).
- **Vorschlag:** T8.
- **Gegenprüfung:** offen.

### TEST-11 Einfügen und Säubern ohne Tabellenprüfung

- **Ort:** `10-editor.js:1080-1105`, `00-kern.js:244`, `:185-187`, `35-htmldossier.js:34-64`
- **Beleg:** `if (/^(https?:|mailto:|#)/i.test(h)) neu.setAttribute('href', h); else neu = null;`
- **Schwere:** mittel. **gelesen.** Die Säuberung ist eine Whitelist (`ERLAUBT`, `00-kern.js:124`), in der Struktur gut zu prüfen. Sie wirkt aber auf jeden Text, den Nutzer einfügen. Auf das Thema «Sicherheit» schaut #4.
- **Vorschlag:** T11 (Tabelle von Eingaben und erwarteten Ausgaben).
- **Gegenprüfung:** offen.

### TEST-12 Seitenumbruch hängt an der Schrift, die im Testlauf fehlt

- **Ort:** `docs/etappe-1-baseline.md:76-78`, `ziel/original/schriften/.gitkeep`, `10d-fluss.js:163`
- **Beleg:** `schriften/InterVariable.woff2` (404), «Im Bild erscheint eine Ersatzschrift».
- **Schwere:** mittel. 404 **gelesen** (Baseline). Wirkung auf den Umbruch **vermutet**.
- **Folge:** Absolute Seitenzahlen («nach 40 Absätzen 4 Seiten», Baseline 5.2) hängen am Rechner. Tests müssen relativ prüfen (Text bleibt gleich, Seitenzahl wächst, Undo stellt her).
- **Vorschlag:** T12 mit relativen Aussagen. Eine Schriftdatei ins Testverzeichnis legen wäre eine Entscheidung des Auftraggebers (Lizenz).
- **Gegenprüfung:** offen.

### TEST-13 Projektdatei: Das Laden lehnt die Art `htmldossier` ab

- **Ort:** `34-fassungen.js:231`, `35-htmldossier.js:71`
- **Beleg:** `if (d.art !== 'dokument' && d.art !== 'praesentation') throw satzFehler('Die Projektdatei enthält kein Dokument (Art fehlt oder ist unbekannt).');` Das Original-1:1-Dossier hat `art: 'htmldossier'`.
- **Schwere:** mittel. Code **gelesen**. Ob `projekt.speichern` für diese Art überhaupt eine Datei schreibt und ob die Ablehnung gewollt ist, ist **unklar**.
- **Folge:** Möglicherweise lässt sich ein Original-Dossier nicht über die Projektdatei sichern und wieder laden.
- **Vorschlag:** Zuerst Charakterisierungstest in T10, dann Rückfrage an den Auftraggeber.
- **Gegenprüfung:** offen.

### TEST-14 Die Migrationstabelle ist leer. Wer sie nutzt, hat keine Sicherung

- **Ort:** `06d-migrationen.js:16-34`, `06-modell.js:5`, `06-modell.js:258`
- **Beleg:** `LW.MIGRATIONEN[nach] = fn;`. Karte Abschnitt 5: «`LW.migriereSchritt` wird nur definiert, nie aufgerufen», `MODELL_V = 3`, neue Dokumente `v: 2`.
- **Schwere:** mittel. **gelesen.**
- **Folge:** Jeder Umbau am Datenmodell in Etappe 4 läuft über diesen Mechanismus, der nie live gelaufen ist. Die Invarianten (`:96`) und der Trockenlauf (`:124`) sind das beste vorhandene Prüfmittel, wenn die goldenen Dokumente da sind (TEST-02).
- **Vorschlag:** T7.
- **Gegenprüfung:** offen.

### TEST-15 Stille Fehler: Zählung

- **Ort:** ganzer Code, siehe Abschnitt 5
- **Schwere:** mittel. **gelesen** (Grep). Etwa 113 try/catch ohne Meldung, 33 leere `.catch`, davon 35 ganz ohne Kommentar.
- **Vorschlag:** Die Wache in der Fixture (Abschnitt 4.0) macht aus jedem `console.error` einen Testfehler. Wo das Programm Fehler nur still verschluckt, hilft sie nicht. Dafür TEST-16 bis TEST-19.
- **Gegenprüfung:** offen.

### TEST-16 Ein werfendes `aktiv()` gilt als «aktiv», auch bei geschütztem Dokument

- **Ort:** `00-kern.js:674`, `:680`
- **Beleg:** `try { a = b.aktiv(); a = a === undefined ? true : a; } catch (e) { return true; }` und `catch (e2) { wieLernende = true; }`.
- **Schwere:** mittel. **gelesen.** Wirkung **vermutet**: Wirft `aktiv()` eines Befehls, darf der Befehl laufen, obwohl das Dokument geschützt ist oder der Befehl gesperrt wäre.
- **Vorschlag:** Charakterisierungstest in T3 (Schutz) mit einem künstlichen Befehl.
- **Gegenprüfung:** offen.

### TEST-17 Unlesbare Bausteine-Sammlung gilt als leer, das nächste Speichern überschreibt sie

- **Ort:** `57-bausteine.js:119-123`, `:125`
- **Beleg:** `if (e instanceof SyntaxError) return { liste: [], fehler: null };   // unlesbarer Inhalt: wie leer`
- **Schwere:** mittel. **gelesen.** Folge **vermutet** (kein weiterer Pfad gelesen): Wer danach einen Baustein sichert, überschreibt die beschädigte Sammlung und löscht damit den Rest still.
- **Vorschlag:** Test mit absichtlich kaputtem Eintrag `sm-bausteine`.
- **Gegenprüfung:** offen.

### TEST-18 Beim Aufräumen werden Löschfehler verschluckt (Waisen in der Ablage)

- **Ort:** `04-ablage.js:104`, `:215`, `:461`, `:643`, `:672`, `:691`; `44-import-word.js:1474`, `:1545`, `:1548`; `48-import-html.js:680`; `57-bausteine.js:195`, `:302`
- **Beleg:** `kv.del(praefix + '-t' + i).catch(function () {})`; `LW.ablage.loeschen(d.id).catch(function () {})`.
- **Schwere:** niedrig. **gelesen.** Ein Fehler beim Löschen hinterlässt Teile, Fassungen oder Medien, die niemand mehr sieht und die den begrenzten Speicher belegen (Browser: `QuotaExceededError`, `00-kern.js:71`).
- **Vorschlag:** Test mit einem `kv.del`, das wirft, Prüfung auf «bleibt kein Müll» beim Import-Abbruch (T9) und beim Löschen.
- **Gegenprüfung:** offen.

### TEST-19 Kaputte Daten werden stillschweigend weggelassen oder leer gelassen (Lernpfad, PDF-Felder, Bild)

- **Ort:** `59-lernpfad.js:285`, `43-pdfwerkstatt-kern.js:205`, `13-objekte.js:34`
- **Beleg:** `try { blaetter.push({ insel: JSON.parse(n.getAttribute('data-insel')) }); } catch (e) { /* kaputt: weglassen */ }`; `catch (e) { /* ein Feld mit kaputtem Wert bleibt leer */ }`; `…then(function (m) { if (m && m.dataUrl) img.src = m.dataUrl; }).catch(function () {});`.
- **Schwere:** niedrig. **gelesen.** Ein Lernpfad-Baustein, ein PDF-Feldwert oder ein Bild fehlt ohne Hinweis.
- **Vorschlag:** In T13 und T9 ein defektes Element mitführen und erwarten, dass entweder eine Meldung erscheint oder der Verlust im Bericht steht.
- **Gegenprüfung:** offen.

### TEST-20 Zustand lässt sich nicht zurücksetzen

- **Ort:** `00-kern.js:6`, `:313`, `:707`, `:723`, `04-ablage.js:115`, `10-editor.js:395`, `10d-fluss.js:16`
- **Schwere:** mittel. **gelesen.**
- **Folge:** Jeder Test lädt die Seite neu (Median 642 ms, Baseline 5.1, hier ohne Gewähr). Reine Funktionstests in der Seite sind dennoch billig, wenn sie auf neuen Dokumenten (`LW.neuesDokument`) arbeiten und nichts im Kern ändern.
- **Gegenprüfung:** offen.

### TEST-21 Fünf Pfade laufen ohne `window.claude` nie

- **Ort:** `00-kern.js:724-740`, `04-ablage.js:36-56`, `:574`, `20-app.js:467`, `31-vault-suche.js:36`, `90-hilfe-adapter.js:25`, `96-kommentare.js:64`
- **Beleg:** `if (window.claude && typeof window.claude.use === 'function')`, sonst nach 15 Versuchen `ok(null)`.
- **Schwere:** hoch. **gelesen.**
- **Folge:** Konto-Speicher, Datei-Ablage, Vault, Claude-Hilfen und Dateiablage für Videos werden im Testlauf nie ausgeführt. Der Code nennt sich selbst «ungeprüft» (Karte Abschnitt 10). Auch in der echten App sind sie nicht geprüft.
- **Vorschlag:** Ersatz-Laufzeit in T6 und T16, mit dem klaren Vermerk, dass die Form des Ersatzes aus dem Code abgeleitet ist. Die echte Laufzeit lässt sich nicht prüfen.
- **Gegenprüfung:** offen.

### TEST-22 Kein gemeinsames «fertig»-Signal. Die Messskripte warten fest

- **Ort:** `ablauf2.js:15`, `ablauf3.js:16`, `:20`, `ablauf4.js:13`, `10-editor.js:605-610`, `16-rahmen.js:596`, `10d-fluss.js:637`
- **Beleg:** `await page.waitForTimeout(2500);`
- **Schwere:** mittel. **gelesen.** Tests mit festen Wartezeiten sind langsam und fehleranfällig.
- **Vorschlag:** `warteRuhe()` auf bestehende Signale (Abschnitt 4.0). Ein Testhaken im Produktcode wäre IDEE-04.
- **Gegenprüfung:** offen.

### TEST-23 Das Funktionsverzeichnis und die Befehls-IDs werden nicht abgeglichen

- **Ort:** `50-funktionen.js:11`, `:146`, `00-kern.js:694-696`, `:669-672`
- **Beleg:** `function istEcht(f) { return !!LW.echt[ziel(f)]; }`; Fusszeile «Stand der drei Programme: aus Befehlsliste und Code-Lesen, nicht getestet.»; `LW.funktionEcht` prüft nicht, ob der Befehl existiert. 60 `LW.funktionEcht`-Aufrufe in 48 Dateien.
- **Schwere:** niedrig. **gelesen.**
- **Folge:** «echt» kann auf einen Befehl zeigen, den es nicht gibt. Der Nutzer sieht das erst beim Klick.
- **Vorschlag:** T14.
- **Gegenprüfung:** offen.

### TEST-24 Eine Datei, die nicht in `REIHENFOLGE.json` steht, fehlt still im Ergebnis

- **Ort:** `ziel/bauen.py:5-7`
- **Beleg:** `teile=[(src/r).read_text(encoding="utf-8") for r in folge]`. Es gibt keine Gegenprobe «alle Dateien aus `src/js` und `src/css` sind in der Liste».
- **Schwere:** niedrig. **gelesen.** Heute stimmt es (gemessen von A, Baseline 3); der Umbau in Etappe 4 (Dateien zusammenlegen oder neu anlegen) kann es brechen.
- **Vorschlag:** Prüfung in T1 (oder als Zeile in `pruefen.sh`).
- **Gegenprüfung:** offen.

## 7. Ideen

- **IDEE-01 Zufällige Befehlsfolgen.** Zufällige, aber feste Folgen von 20 bis 50 Änderungen (Tippen, Absatz einfügen, Seite löschen, Formatierung), danach ebenso viele Rückgängig-Schritte. Das Ergebnis muss dem Ausgangsdokument gleichen (JSON ohne `geaendert`). Das ist der billigste Weg zu Vertrauen in `00-kern.js:484-607`.
- **IDEE-02 Abdeckung messen.** Playwright liefert JavaScript-Abdeckung für Chromium (`page.coverage`, **vermutet**, nicht geprüft). Über die Offsets der Dateien in `neu/index.html` (aus `bauen.py` ableitbar) lässt sich je Datei messen, welcher Anteil der Funktionen die Tests je ausführen. Das beantwortet «Abdeckung: nicht messbar» (Baseline 2).
- **IDEE-03 Zufall und Zeit setzen ohne Produktänderung.** `addInitScript` setzt `Math.random` und `Date`, `page.clock` steuert die Timer. Dann sind IDs und Fristen reproduzierbar.
- **IDEE-04 Ein Testhaken `LW.ruhe()`** (Promise, wenn Speichern, Fluss und Überlauf fertig sind). Das wäre eine Änderung am Produktcode und gehört in ein eigenes Paket mit Freigabe.
- **IDEE-05 Bewegungslauf.** Ein Durchlauf mit `?glas=voll` (`03-glas.js:25`) für T1 und T17.
- **IDEE-06 CI.** Es gibt keine. Ein Workflow, der `bauen.py`, `pruefen.sh` und die Tests laufen lässt, wäre sinnvoll. Playwright darf nach der Freigabe nur unter `ziel/tests/` installiert werden. Ob ein Workflow dazu gehört, ist eine Rückfrage an den Auftraggeber.
- **IDEE-07 Konsistenzprüfung in `pruefen.sh`.** Ein kleines Python-Stück, das prüft, dass jede Datei in `src/js` und `src/css` in `REIHENFOLGE.json` steht (TEST-24). Das braucht keinen Browser.
- **IDEE-08 Fehlerwache für Ereignisse.** Hörer-Fehler gehen nur in die Konsole (`00-kern.js:16`). Die Wache aus Abschnitt 4.0 macht sie sichtbar. Das schliesst viele stille Pfade ab, ohne Produktcode.

## 8. Was mir ausserdem aufgefallen ist

- `SONST`: `rauch.js:21` verschluckt ein Timeout beim Warten auf den Start (`.catch(() => {})`). Ein Fehlstart würde nur über das Feld `lw: false` sichtbar.
- `SONST`: Die Mess-Skripte haben `http://localhost:8765/index.html` fest eingebaut (`ablauf2.js:8`, `ablauf3.js:8`, `ablauf4.js:6`, `libs.js:6`) und `require('playwright')` ohne Pfad. Sie laufen nur dort, wo Playwright global installiert ist.
- `SONST`: `00-kern.js:677-680` setzt `LW.zustand.modus` für eine Prüfung zeitweise auf `'lernende'` und danach zurück auf `'bearbeiten'`. Ein Fehler zwischen den zwei Stellen ist durch `finally` abgedeckt. Mehrere Module tun Ähnliches (`97-schutz.js:476-477`, `67b-musteransicht.js:70-71`: `d.seiten` zeitweise ersetzt). Die Tests T3 (Schutz) und T18 (Muster) sollten es einmal durchlaufen.
- `SONST`: Mindestens 17 Stellen im Code tragen «für Tests» (`04-ablage.js:183`, `:575`, `06-modell.js:638`, `:668`, `10d-fluss.js:52`, `21b-seitengestalt.js:32`, `43-pdfwerkstatt-renderer.js:25`, `44:1553`, `56-fassung.js:363`, `67-master.js:286`, `77-aufnahme.js:199`, `80-pruefregeln.js:27`, `92-hilfe.js:82`, `96-kommentare.js:494`, `98b-material.js:909`, `00-kern.js:654`, `:792`). Sie sind die Eintrittspunkte für T-Tests. Sie sollten beim Umbau nicht gelöscht werden («im Werkzeug ungenutzt», `98b-material.js:909`, sieht wie toter Code aus).
- `SONST`: Der Nutzer nennt Barrierefreiheit «sehr wichtig» (`antworten-nutzer.md` Abschnitt 5). Der Auszug hat keine Prüfung der Bedienbarkeit per Tastatur. Eine Basisprüfung (jeder Knopf hat einen Namen, Dialoge fangen den Fokus, Escape schliesst) wäre ein 18. Test, den ich nicht ausgearbeitet habe, weil ich `19c-bereichssprung.js` und die Dialoge nicht gelesen habe.
- `IDEE`: Playwright kann Dateiwahl-Dialoge (`filechooser`, `setInputFiles`) bedienen. Die Importe öffnen ein `<input type="file">` (`34-fassungen.js:309-330`). Für wenige UI-Tests gibt es daher keinen Grund, die Dialoge zu umgehen.

## 9. Was ich nicht geprüft habe

- **Ich habe nichts ausgeführt.** Kein Bau, kein Browser, kein Skript. Alle Zeilenangaben und Zählungen stammen aus Lesen und Grep. Ob die vorgeschlagenen Tests so laufen, ist ungeprüft. Playwright-Funktionen (`page.clock`, `page.coverage`) habe ich nicht auf ihre Verfügbarkeit in Version 1.63 geprüft.
- **Vollständig gelesen** habe ich nur: `ziel/CLAUDE.md`, `ziel/pruefen.sh`, `ziel/bauen.py`, `ziel/README.md`, `00-kern.js`, `04-ablage.js`, `06d-migrationen.js`, `50-funktionen.js`, `99-start.js`, die vier Messskripte `rauch.js`, `ablauf2.js`, `ablauf3.js`, `ablauf4.js`, `libs.js`, `docs/antworten-nutzer.md`, `docs/etappe-1-karte.md`, `docs/etappe-1-karte-dateien.md`, `docs/etappe-1-baseline.md`.
- **Nur in Teilen gelesen:** `16-rahmen.js` (Zeilen 225-335, 515-605, 715-732), `10-editor.js` (395-640, 1080-1143), `10d-fluss.js` (1-110), `44-import-word.js` (1440-1553), `45-export-word.js` (2290-2365), `34-fassungen.js` (1-80, 196-335), `35-htmldossier.js` (1-120), `48-import-html.js` (655-695), `12c-nummerierung.js` (155-182), `96-kommentare.js` (168-198), `97-schutz.js` (428-457), `13i-objektformate.js` (18-41), `06b-story.js` (250-280, 385-400), `06c-kaskade.js` (1-40), `93-vergleich.js` (1-30), `13-objekte.js` (28-37, 93-122), `80-pruefregeln.js` (1-60), `80-pruefregeln-daten.js` (1-30), `91-hilfe-auftraege.js` (1-40), `02-ui.js` (44-57), `03-glas.js` (18-31), `59-lernpfad.js` (275-295), `43-pdfwerkstatt-kern.js` (195-209), `57-bausteine.js` (110-126), `59-lp-export.js` (478-495). Zum Vorgehensplan habe ich nur Abschnitt 5, Etappe 2 bis 4 und die Rollenzeile gelesen.
- **Nur über Grep-Treffer gesehen** (keine Zeile des Inhalts gelesen): alle übrigen JS-Dateien, darunter `00b-zitat-einfuegen.js`, `03-ablage-datei.js`, `08-medien.js`, `20-app.js`, `31-vault-suche.js`, `40-export-pdf.js`, `42-export-pptx.js`, `46-import-pptx.js`, `48-lp-import.js`, `49-lp-frei.js`, `15-schau.js`, `71-referent.js`, `74-medien.js`, `77-aufnahme.js`, `98b-material.js`. Aussagen zu Gruppen, die ich in Abschnitt 2 mit «vermutet» markiert habe, stützen sich auf Kopfzeilen und Grep.
- **Gar nicht gelesen:** `ziel/soll/*`, `docs/etappe-1-rohberichte/`, `.claude/agents/*`, `docs/modellwahl-a.md`, `docs/Claude-Code-Programm-optimieren.md`, alle CSS-Dateien, `ziel/src/rest/*.html`, `STAND-altes-repo.md` (nur per Grep nach Testwörtern). `87-sprache-daten.js` und `86-sprache-lib.js` (Fremdcode) habe ich bei den Zählungen ausgenommen.
- Die Zählungen in Abschnitt 5 und die Zeilen in 3.3 zu `Date.now` und Timern sind Zeilenzählungen mit einem Muster. Ein Treffer pro Zeile, Mehrzeiler fehlen.
- Nicht geprüft: Verhalten in der installierten App, das echte Format der Laufzeit `window.claude`, ob Playwright-Chromium `navigator.webdriver` setzt, wie sich die Seite unter `page.clock` verhält.

## 10. Was ich für unklar halte

- Ob die Tests des Originals (TEST-02) noch laufen und wo sie liegen (`material-bau/werkzeug`, `werkzeuge`). Das private Repo `lernwerkzeug` ist von hier nicht zugänglich (Baseline Abschnitt 13). Ob der Auftraggeber sie herausgeben will, ist offen.
- Ob die Ersatz-Laufzeit für `window.claude` (T6, T16) der echten entspricht. Die Form `db.collection(path).doc(k).get()/set()/delete()`, `user.id()` ist aus `04-ablage.js:20-27` und `:39` abgeleitet, `sample` aus `90-hilfe-adapter.js:25` und `:88`.
- Ob das Original-1:1-Dossier absichtlich nicht über die Projektdatei läuft (TEST-13).
- Ob die Baseline wirklich im Ruhemodus gemessen wurde (TEST-05).
- Ob der Ersatz-Download `LW.letzterDownload` bei einem Export über `dl.save` (im Artefakt) denselben Weg nimmt. Im Testlauf gilt der Ersatz-Weg (`00-kern.js:792-801`), im Artefakt der Weg darüber. Der Teil `LW.app.speichereDatei` (`:772`) ist ungeprüft.
- Welche Dokumente für Tests erlaubt sind: Das Repo ist öffentlich. Ich schlage vollständig erfundene Fixtures vor. Eine Datei aus dem Alltag des Auftraggebers kommt nicht in Frage, ausser er gibt sie ausdrücklich frei.

## 11. Für die Leitung zum Speichern in die Notizen (aus dem Bericht abgeleitet, nicht vom Nutzer gesagt)

- Beleg für «Tests existierten im privaten Repo»: `ziel/referenz/STAND-altes-repo.md:574` und Verweise im Code (TEST-02). Das ändert den Satz in `ziel/CLAUDE.md:65` und der Karte («keine automatischen Tests»). Er stimmt nur für den Auszug.
- Playwright-Freigabe: `ziel/CLAUDE.md:48`, gilt nur unter `ziel/tests/`.