# Etappe 1: Baseline (Orchestrator A)

Stand: 9.12.2026, Branch `claude/quirky-cannon-tbkewm`, Ausgangsstand `main` bei Commit `5d5fc7d`.
Kennzeichnung: **gemessen** (von A selbst ausgeführt), **gelesen** (in einer Datei gesehen), **vermutet**.

## 1. Messumgebung

| Angabe | Wert |
|---|---|
| Ort | Cloud-Container (Linux), **nicht** der Mac des Auftraggebers. Alle Zeiten gelten nur für diese Umgebung |
| Rechner | 4 Kerne, Intel Xeon 2,3 GHz, 15 GB Arbeitsspeicher. **gemessen** |
| Werkzeuge | Python 3.13.18, Node 22.23.5, Playwright 1.63.0 mit Chrome for Testing 158 (vorinstalliert, nichts installiert). **gemessen** |
| Browser | Ohne Bildschirm (headless), Fenster 1440 × 900, ohne Grafikkarte |
| Wo gebaut | In einer Kopie von `ziel/` ausserhalb des Repos, damit die lesenden Subagenten nicht gestört werden. Im Repo selbst wurde nichts gebaut |
| Auslieferung | `python3 -m http.server` auf `localhost`. Die installierte App des Auftraggebers läuft anders (Claude-Artefakt). Das ist **nicht geprüft** |

## 2. Bau und Prüfskript

| Prüfpunkt | Ergebnis | Stand |
|---|---|---|
| `/usr/bin/python3 -I bauen.py` | `neu/index.html`, **11 462 185 Bytes**, SHA-256 `4541e95d8f2fa8c943e7a11b24a128d1e8625cdb9237e41ee214e33419780c3b`, Laufzeit 0,29 s. Deckt sich mit dem Wert im Plan | gemessen |
| `sh pruefen.sh` | **Exit 0**, Laufzeit 3,8 s. Ausgabe siehe unten | gemessen |
| `node --check` für alle 153 JS-Dateien | 153 Dateien, 0 Fehler | gemessen |
| Klammerprüfung der 81 CSS-Dateien | keine Meldung | gemessen |
| Zähler `.bloecke` | 364, Grundwert 364 | gemessen |
| Automatische Tests | **Es gibt keine.** Kein Testordner, kein `package.json`, kein `requirements.txt`. Anzahl Tests: 0. Abdeckung: nicht messbar | gemessen (Suche), von #3 bestätigt |

Ausgabe von `pruefen.sh` im Wortlaut:

```
BLOECKE: direkte .bloecke-Zugriffe ausserhalb 06b-story.js: 364 (Grundwert 364)
11462185 Bytes 4541e95d8f2fa8c943e7a11b24a128d1e8625cdb9237e41ee214e33419780c3b
diff: src-original: No such file or directory
geänderte Dateien: 0
```

**Was `pruefen.sh` nicht leistet (gelesen, `ziel/pruefen.sh`):**
- Es prüft nur Syntax (JS), Klammern (CSS) und einen Zähler. Es startet die Seite nicht und prüft kein Verhalten.
- Zeile 50 vergleicht mit `src-original`. Diesen Ordner gibt es im Auszug nicht. Die Zeile «geänderte Dateien: 0» ist deshalb **immer 0** und sagt nichts aus. Der Fehler von `diff` ändert den Exit-Code nicht.
- Fehlermeldungen von `node --check` gehen nach `/tmp/lw-check.txt` (fester Pfad ausserhalb des Repos).

## 3. Grössen-Check

| Angabe | Wert | Stand |
|---|---|---|
| Dateien im Repo | 272 | gemessen |
| JS | 153 Dateien, 100 193 Zeilen, 7 926 000 Bytes. Davon `87-sprache-daten.js` 27 929 Zeilen und 3 038 902 Bytes (Wörterbuch) | gemessen |
| CSS | 81 Dateien, 4 170 Zeilen, 373 240 Bytes | gemessen |
| HTML-Teile `src/rest/` | 5 Dateien, 233 Zeilen | gemessen |
| `REIHENFOLGE.json` | 239 Einträge: Kopf, 81 CSS, 3 HTML-Teile, 153 JS, Ende. Jede Datei aus `src/js` und `src/css` kommt vor. JS nicht alphabetisch | gemessen |
| Soll-Dateien | 5 Dateien, 801 Zeilen. Referenz: 1 229 Zeilen | gemessen |
| Stack | JavaScript ohne Framework und ohne Bundler, CSS, Python nur zum Zusammensetzen | gelesen |
| Bündeln der Prüfer | **Nein.** Das Projekt liegt weit über der Schwelle von 1 500 Zeilen | Folgerung |

**Woraus die 11,46 MB bestehen (gemessen, Summe stimmt auf das Byte):**

| Teil | Bytes | Anteil |
|---|---|---|
| JS aus `src/js/` | 7 926 000 | 69 % |
| davon Wörterbuch `87-sprache-daten.js` | 3 038 902 | 27 % |
| `rest/90-ende.html`: 4 eingebettete Bibliotheken und 3 Schriften als Text | 3 094 717 | 27 % |
| CSS | 373 240 | 3 % |
| übrige HTML-Teile | 67 990 | 1 % |

Mit gzip gepackt ist die Seite 3 987 043 Bytes gross (gemessen).

## 4. Browser-Rauchtest

Skript: `docs/etappe-1-messung/rauch.js`. Rohwerte: `docs/etappe-1-messung/rauch-http.json`.

| Prüfpunkt | Ergebnis | Stand |
|---|---|---|
| Seite startet | Ja. `LW.version` = `0.2.0`, Ansicht «Bibliothek», 375 Befehle angemeldet, 394 Einträge an `LW` | gemessen |
| JS-Fehler beim Start | **Keine** (`pageerror`: 0) | gemessen |
| Konsolenfehler beim Start | 2 Meldungen, beide «404» für Schriften (siehe unten) | gemessen |
| Anfragen beim Start | `index.html` (200), `schriften/InterVariable.woff2` (404), `schriften/questrial/Questrial-Regular.ttf` (404) | gemessen |

**Auffällig (gemessen, nicht bewertet):** Die beiden Schriften, die beim Start 404 liefern, stecken zugleich als Text in der Seite (`rest/90-ende.html`, `data-url="schriften/InterVariable.woff2"` und `…/Questrial-Regular.ttf`). Trotzdem fragt der Browser sie als Datei an. Im Bild erscheint eine Ersatzschrift, und im Dialog «Neues Dokument» ragt der Text «Mit Vorschau wählen …» über die Schaltfläche. Ob das auch in der installierten App so ist, ist **nicht geprüft**. Das gehört in Etappe 2 (#16, #17).

## 5. Performance-Messung

Skripte: `docs/etappe-1-messung/rauch.js`, `ablauf2.js`, `ablauf3.js`, `ablauf4.js`. Alle Werte **gemessen** in der Umgebung aus Abschnitt 1.

### 5.1 Start

| Messwert | 5 Läufe | Mittlerer Wert (Median) |
|---|---|---|
| Erste Anzeige (first-contentful-paint) | 224 bis 304 ms | 244 ms |
| DOM fertig (DOMContentLoaded) | 596 bis 694 ms | 622 ms |
| `load` | 617 bis 713 ms | **642 ms** |
| Lange Aufgaben beim Start (über 50 ms) | je 3, die längste 200 bis 242 ms | 227 ms |
| Elemente in der Seite | 1 447 | |
| JS-Speicher | 18 MB | |

Mit vierfach gedrosseltem Prozessor (3 Läufe): `load` 1 595 bis 2 702 ms, erste Anzeige 500 bis 648 ms.

Der Plan nennt «rund 3,8 s» (Messung von C). Wie C gemessen hat, weiss ich nicht. Die Werte sind **nicht vergleichbar**.

### 5.2 Hauptabläufe

| Ablauf | Ergebnis |
|---|---|
| «Neues Dokument» (A4, ohne Vorlage) anlegen, bis der Editor da ist | unter 1 s, danach 1 565 Elemente, 117 sichtbare Schaltflächen, JS-Speicher 22 MB |
| 270 Zeichen tippen, leeres Dokument | 449 ms gesamt (1,7 ms je Zeichen), keine lange Aufgabe |
| 40 Absätze tippen (7 240 Zeichen, danach 4 Seiten) | 15,4 s gesamt (2,1 ms je Zeichen), keine lange Aufgabe |
| Dokument mit 10 Seiten (120 Absätze, rund 21 700 Zeichen): 90 Zeichen am Ende tippen | 326 ms über der Tippzeit (3,6 ms je Zeichen), keine lange Aufgabe |
| Dasselbe am Anfang des Dokuments (Umbruch über alle Seiten) | 558 ms über der Tippzeit (6,2 ms je Zeichen), keine lange Aufgabe |
| Rückgängig im Dokument mit 10 Seiten | 165 ms |
| Export PDF, 10 Seiten | rund 2,5 s, Datei 32 261 Bytes |
| Export Word, 10 Seiten | höchstens 0,7 s (untere Messgrenze des Skripts), Datei 10 342 Bytes |
| Export PowerPoint, 10 Seiten | rund 1,3 s, Datei 37 530 Bytes |
| Neue JS-Fehler in allen Abläufen | keine |

### 5.3 Was das heisst, und was nicht

**Die Langsamkeit, die der Auftraggeber nennt, konnte ich nicht nachstellen.** In dieser Umgebung ist das Werkzeug bei reinem Text schnell. Das ist kein Beleg, dass es bei ihm schnell ist. Nicht gemessen sind:
- die installierte App auf dem Mac (andere Laufzeit, Grafikkarte, Glas-Effekte der Oberfläche),
- Dokumente mit Bildern, Tabellen, Formeln, Diagrammen oder vielen Rahmen,
- **Import** von Word, PowerPoint, PDF, HTML (kein Testmaterial im Repo),
- Vault-Suche und Claude-Konnektor (brauchen die Laufzeit des Artefakts, `window.claude`),
- Präsentationen und Lernpfad-Dossiers,
- echte Dokumente des Auftraggebers.

**Frage an den Auftraggeber (für Tor 1):** Wobei genau ist es langsam (Start, Tippen, Import, Export, Wechsel der Ansicht, grosse Dokumente)? Ohne diese Angabe sucht #16 an der falschen Stelle.

### 5.4 Nachmessung: Ruhemodus gegen volle Bewegung (9.12.2026, nach Fund TEST-05)

Anlass: Das Programm schaltet unter einem Testbrowser Hintergrund und Übergänge ab (`03-glas.js:27`, Klasse `lw-ruhig`). Gemessen: `navigator.webdriver` ist im Testbrowser `true`, alle Werte in 5.1 bis 5.3 gelten also für den Ruhemodus. Mit der Adresse `?glas=voll` läuft die Bewegung wie im echten Programm.

Skript: `docs/etappe-1-messung/glas.js` (je 3 Läufe, abwechselnd, Dokument mit 240 Sätzen in 120 Absätzen). Zwei vollständige Durchgänge, Rohdaten in `glas-lauf1.json` und `glas-lauf2.json`. Während Lauf 1 liefen auf derselben Maschine andere Prozesse (Node-Tests), Lauf 2 lief ohne diese Last. Angegeben ist der Median aus Lauf 2, in Klammern Lauf 1.

| Messwert | Ruhemodus | Volle Bewegung | Ruhemodus, 4× gedrosselt | Volle Bewegung, 4× gedrosselt |
|---|---|---|---|---|
| `load` (ms) | 629 (613) | 633 (722) | 2 433 (2 361) | 2 552 (2 405) |
| Bilder je Sekunde, Bibliothek im Leerlauf | 61 (61) | **17 (16)** | 62 (62) | **16 (15)** |
| Bilder je Sekunde, Editor im Leerlauf | 58 (59) | **24 (24)** | 52 (50) | **21 (23)** |
| Editor öffnen nach «Anlegen» (ms) | 276 (290) | 606 (455) | 1 407 (1 062) | 1 444 (1 681) |
| Tippen je Zeichen (ms) | 3,0 (3,3) | 5,4 (4,6) | **71 (64)** | **81 (80)** |
| Lange Aufgaben beim Tippen von 90 Zeichen, Summe (ms) | 0 (0) | 0 (0) | 6 566 (6 029) | 6 432 (6 679) |

Was das zeigt (gemessen, in diesem Container):
- **Die Bewegung kostet hier drei Viertel der Bildrate im Leerlauf** (61 auf 17 in der Bibliothek, 58 auf 24 im Editor), unabhängig von der Drosselung. Die Ladezeit ändert sie kaum.
- **Tippen ist unter Drosselung langsam, auch im Ruhemodus:** 64 bis 81 ms je Zeichen bei 4-fach gedrosseltem Prozessor, gegenüber 3 bis 5 ms ungedrosselt. Abschnitt 5.2 hatte das Tippen nur ungedrosselt gemessen.

Grenzen dieser Messung:
- Der Testbrowser läuft headless ohne Grafikkarte, Effekte wie Unschärfe rechnet er auf dem Prozessor. Auf einem Mac mit Grafikkarte kann die Bildrate deutlich höher liegen. Ob die Bewegung dort stört, ist **nicht gemessen**.
- Die Bildrate ist über `requestAnimationFrame` gezählt, 2 Sekunden lang, ohne Eingabe.
- Unter Drosselung hatte das Dokument beim Messen erst 6 bis 7 statt 10 Seiten (die feste Wartezeit von 2,5 s reichte für den Umbruch nicht). Die gedrosselten Tippwerte enthalten also noch laufenden Umbruch. Das ist selbst ein Hinweis auf langsamen Umbruch, aber kein sauberer Tippwert.
- Die 4-fach-Drosselung ist eine Annahme, kein Abbild des Geräts des Auftraggebers.

## 6. Massstab «nicht schlechter als Baseline» (für Etappe 4, Schritt 5)

Festgelegt von A, wie im Plan verlangt. Ein Paket besteht, wenn alle vier Punkte erfüllt sind:

| Prüfung | Schwelle |
|---|---|
| `sh pruefen.sh` | Exit 0 |
| Browser-Rauchtest (`rauch.js`) | 0 `pageerror`, keine neuen Konsolenfehler ausser den 2 bekannten 404 für Schriften |
| Seitengrösse `neu/index.html` | höchstens **+2 %** gegenüber dem Stand vor dem Paket (heute 11 462 185 Bytes, also höchstens 11 691 428) |
| Ladezeit `load`, Median aus 5 Läufen | höchstens **+20 %** gegenüber einer Messung des Standes vor dem Paket **auf derselben Maschine in derselben Sitzung** |

Begründung: Die Ladezeit streut hier zwischen 617 und 713 ms (rund 15 %). Eine engere Schwelle würde Zufall als Verschlechterung melden. Absolute Zeiten von anderen Maschinen sind nicht vergleichbar, deshalb immer vorher und nachher am selben Ort messen. Ein Paket, das bewusst mehr Grösse braucht (neue Funktion), nennt das im PR und braucht die Zustimmung des Auftraggebers.

**Nachtrag 9.12.2026, Entscheid des Auftraggebers (Tor 1 und Rückfrage nach Prüfer #5):** Die vier Punkte sind bestätigt, reichen aber nicht. Der Massstab wird um Abläufe mit Datenwirkung erweitert: **Speichern und Laden, Rückgängig, Import, Export.** Grund (Fund TEST-04 von #5, von A am Text nachgeprüft): Ein Paket, das einen dieser Abläufe beschädigt, bestünde die vier Punkte oben. Die genauen Prüfungen und Schwellen legt B in Etappe 3 in `SPEC.md` fest, Vorschläge stehen im Rohbericht `docs/etappe-2-rohberichte/a-05-testluecken-sonnet.md`, Abschnitt 4. Bis dahin gilt: Die vier Punkte sind notwendig, nicht hinreichend.

**Nachtrag 9.12.2026, Ruhemodus:** Alle Zeiten in Abschnitt 5 wurden im Ruhemodus gemessen (ohne Glas-Bewegung), weil das Programm sie unter einem Testbrowser abschaltet (`03-glas.js:27`, gemessen: `navigator.webdriver` ist `true`). Vergleich mit voller Bewegung: Abschnitt 5.4.

## 7. Ersatzprüfung für #15 (Verifizierer B) und für `/verify`

`/verify` gibt es für B nicht, und das Programm hat keine Tests. Ersatz, läuft ganz in `ziel/`:

1. `sh pruefen.sh` → Exit 0.
2. `node --check` für jede geänderte JS-Datei.
3. Browser-Rauchtest: Seite über `http://localhost` laden, prüfen: `window.LW` vorhanden, Ansicht «Bibliothek», 0 `pageerror`. Dazu der Ablauf des Pakets von Hand oder per Skript mit Bildschirmfoto vorher und nachher.
4. Hat B keinen Browser ohne Bildschirm, gilt: Schritte 1 und 2 selbst, Schritt 3 über die Playwright-Tests von C unter `ziel/tests/` (Ausgabe als Beleg im PR).

Ob B Schritt 3 selbst ausführen kann, ist **nicht geprüft**. Das ist eine Frage an B im Issue Ü1a.

## 8. Globale Symbole der Bibliotheken (für #6 und #7)

**Gemessen** mit `docs/etappe-1-messung/libs.js`: Jede Bibliothek einzeln über `LW.ladeSkript` geladen und die neuen Namen an `window` verglichen. Diese Namen sind im eigenen Code **nicht** «undefiniert».

| Datei | Neue globale Namen | Wie geladen |
|---|---|---|
| `lib/jszip.min.js` | `JSZip`, dazu `setImmediate`, `clearImmediate` | in der Seite eingebettet, kein Netz |
| `lib/pdf-lib.min.js` | `PDFLib` | eingebettet |
| `lib/fontkit.umd.min.js` | `fontkit` | eingebettet |
| `lib/pptxgen.bundle.js` | `PptxGenJS`, dazu `core`, `regeneratorRuntime`, `_babelPolyfill`, `__core-js_shared__` | eingebettet |
| `lib/docx.iife.js` | `docx` | Datei neben der Seite |
| `lib/mammoth.browser.min.js` | `mammoth` | Datei neben der Seite |
| `lib/pptxtojson.umd.js` | `pptxtojson` | Datei neben der Seite |
| `lib/chart.umd.min.js` | `Chart` | Datei neben der Seite |
| `lib/mathjax-tex-svg.js` | `MathJax`, `wgxpath` | Datei neben der Seite |
| `lib/mathjax-zusatz.js` | keine neuen Namen | Datei neben der Seite |
| `lib/pdfjs-pdf.min.js` | ES-Modul, per `import()`. Danach gibt es `window.pdfjsLib`. Version 6.5.438 | Datei neben der Seite |
| `lib/pdfjs-worker.min.js` | läuft als Worker, kein Name an `window` | nicht einzeln gemessen |
| `lib/mermaid.min.js` | **Datei fehlt im Repo** (404). `84b-mermaid.js:298` lädt sie | gemessen |

Ohne jede Bibliothek setzt der eigene Code genau zwei globale Namen: **`LW`** und **`einfuegenHtml`** (gemessen, Vergleich mit einem leeren Fenster). Dazu kommt zur Laufzeit des Artefakts `window.claude` (gelesen, `00-kern.js:729`). In diesem Test gibt es `window.claude` nicht.

Alle Bibliotheken werden erst bei Bedarf geladen, keine beim Start (gemessen: beim Start nur die Anfragen aus Abschnitt 4).

Nebenbefund beim direkten Laden von MathJax: Anfrage nach `lib/sre/speech-worker.js` (404). Ich habe MathJax hier ohne die Einstellungen aus `85-formeln.js` geladen. Ob die Anfrage im echten Ablauf auch kommt, ist **nicht geprüft**.

## 9. Abhängigkeiten und bekannte Schwachstellen

Liste von Subagent #3 (Haiku), Rohbericht in `docs/etappe-1-rohberichte/a-03-befehle-haiku.md`. **Von A nachgeprüft** sind die Versionen in dieser Tabelle (Dateikopf oder Suche in der Datei).

| Bibliothek | Version | Beleg |
|---|---|---|
| Chart.js | 4.6.2 | Dateikopf, gemessen |
| JSZip | 3.10.2 | Dateikopf, gemessen |
| PptxGenJS | 3.12.0 | Dateikopf, gemessen |
| pdf.js | 6.5.438 | Modul meldet `version`, gemessen |
| MathJax-Schrift (`mathjax-zusatz.js`) | 4.1.3 | Dateikopf, gemessen |
| MathJax (`mathjax-tex-svg.js`) | laut `85-formeln.js:2` 4.1.3 | nur gelesen, in der Datei nicht eindeutig |
| pdf-lib | laut `40-export-pdf.js:14` 1.17.1 | nur gelesen, in der Datei nicht gefunden |
| fontkit | laut `40-export-pdf.js:15` 1.1.1 | nur gelesen, in der Datei nicht gefunden |
| docx, mammoth, pptxtojson | **Version unbekannt** | in der Datei nicht gefunden |
| hyphen (in `86-sprache-lib.js`) | 1.14.1, ISC | gelesen |
| Hunspell-Wörterbuch de_CH (in `87-sprache-daten.js`) | 20161207, GPL/LGPL laut Kopf | gelesen |
| Lucide-Symbole (in `58-vorrat.js`) | 1.81.0, ISC/MIT | Bericht #3, nicht nachgeprüft |
| Mermaid | 11.17.2 laut `84b-mermaid.js:2`, Datei fehlt | gelesen |

**Schwachstellenprüfung (gemessen, `npm audit` über eine Probe-Paketliste ausserhalb des Repos, nur Metadaten, nichts installiert):**

| Paket | Ergebnis |
|---|---|
| jszip 3.10.2, chart.js 4.6.2, pdfjs-dist 6.5.438, mathjax 4.1.3, pdf-lib 1.17.1, @pdf-lib/fontkit 1.1.1, hyphen 1.14.1 | keine Meldung |
| pptxgenjs 3.12.0 | selbst keine Meldung. Unterpaket `image-size` (0.6.3 bis 2.0.2): Schwere «high», Endlosschleife bei manipulierten Bilddateien (GHSA-5p2g-fcmc-qvqq, GHSA-w3rx-r6r6-pgpr). Ob das Bundle `pptxgen.bundle.js` diesen Code enthält und erreicht, ist **nicht geprüft** |
| mermaid 11.17.2 | Schwere «low» über das Unterpaket `katex` (GHSA-238p-pmpm-9mq7). Die Datei liegt nicht im Repo |
| docx, mammoth, pptxtojson | **nicht prüfbar**, weil die Version unbekannt ist |

Einschränkungen: `npm audit` prüft die Paketversion, nicht die tatsächlich eingebaute Datei. Die Datenbank OSV war aus dem Container nicht erreichbar (403 der Netzsperre). `pip-audit` entfällt: Python braucht hier keine Pakete (`bauen.py` nutzt nur die Standardbibliothek, gelesen).

## 10. Etappe 0: Secrets- und Datenschutz-Check

**Gemessen** mit `git grep` über alle 272 Dateien (Fremdcode getrennt):

| Prüfung | Ergebnis |
|---|---|
| Dateinamen (`.env`, `.pem`, `.key`, `id_rsa`, `credentials`, `secret`, `token`) | kein Treffer |
| Muster für Schlüssel (GitHub, Anthropic, OpenAI, AWS, Google, Slack, private Schlüssel) | kein Treffer, auch nicht in `original/lib/` |
| Zuweisungen wie `api_key = "…"`, `token: "…"`, `password = "…"` | kein Treffer |
| Gelöschte Dateien in der Git-Historie | keine |
| E-Mail-Adressen | 3: zwei Autoren von Fremdcode in Lizenzköpfen (`86-sprache-lib.js:27`, `87-sprache-daten.js:27927`), ein Platzhalter `name@beispiel.ch` |
| Telefonnummern, AHV-Nummern | kein Treffer |
| **Personenbezogen:** lokaler Pfad `/Users/davidbasic/…` | **8 Treffer**: `ziel/referenz/STAND-altes-repo.md:316`, `ziel/soll/MATERIAL-REGELN.md:4` und `:12`, `ziel/soll/VORLAGEN-REGELN.md:9` und `:10`, `ziel/src/js/80-pruefregeln-daten.js:11`, `ziel/src/js/80-pruefregeln-lp.js:21` und `:33`. Dazu der Vorname «David» in `VORLAGEN-REGELN.md` |

Der Pfad verrät den Benutzernamen und die Ordnerstruktur auf dem Mac. Laut Plan darf alles öffentlich sein. Ich habe nichts geändert. Drei der Treffer liegen im Programmcode und landen in der fertigen Seite. Ob das gewollt ist, entscheidet der Auftraggeber (Frage für Tor 1).

**Nicht geprüft:** Namen von Lernenden oder andere Personendaten in den Vorlagen- und Wörterbuchdaten (`68c-vorlagenpakete-daten.js`, `69-seitenvorlagen-daten.js`, `87-sprache-daten.js`). Eine Stichwortsuche fand nichts, eine vollständige Durchsicht war das nicht.

## 11. Etappe 0: Was erledigt ist und was nicht

| Punkt aus dem Plan | Stand |
|---|---|
| Ausgangsstand sichern | Erledigt: eigener Branch `claude/quirky-cannon-tbkewm` ab `main` (`5d5fc7d`), gepusht |
| Secrets- und Datenschutz-Check | Erledigt, Abschnitt 10 |
| Issue anlegen möglich? | Ja, **gemessen**: Test-Issue #4 angelegt und geschlossen |
| `CLAUDE.md` (Entwurf, unter 200 Zeilen) | Erledigt: `ziel/CLAUDE.md` um Run-Book ergänzt |
| Darf `CLAUDE.md` committet werden? | Ja, sie liegt schon im Repo (Entscheid aus Plan v2, Abschnitt 7) |
| `/init`, `/context` | **Nicht ausgeführt.** `/context` ist ein Befehl der Bedienoberfläche, den ich in dieser Sitzung nicht selbst aufrufen kann. `/init` würde eine `CLAUDE.md` neu entwerfen, die es schon gibt |
| Plan Mode in `.claude/settings.local.json` | **Nicht gesetzt.** Der Container ist nicht dauerhaft, die Datei wäre mit ihm weg. A muss in Etappe 1 Dateien schreiben. Die Analyse-Subagenten sind stattdessen über ihren Auftrag auf Lesen beschränkt (siehe unten) |

### Leserechte der Subagenten: nicht technisch erzwungen

Die Agenten-Dateien unter `.claude/agents/` (`a-karte-struktur`, `a-karte-ablaeufe`, `a-liste-befehle`) haben `tools: Read, Grep, Glob` und ein festes `model`. **Sie wurden in dieser Sitzung nicht geladen** (gemessen: «Agent type not found»). Ich habe die drei Subagenten deshalb als allgemeine Agenten mit fest gesetztem Modell gestartet. Sie lasen ihre Agenten-Datei als Auftrag und bekamen das Leseverbot für alles andere im Prompt.

- Die Beschränkung auf `Read, Grep, Glob` war also **eine Anweisung, keine technische Sperre**.
- Kontrolle: Jeder Subagent meldet seine benutzten Werkzeuge. Zusätzlich habe ich die Werkzeugaufrufe im Protokoll gezählt und nach dem Lauf `git status` geprüft. Die Ergebnisse stehen in `docs/modellwahl-a.md`.
- In einer neuen Sitzung, die auf diesem Branch startet, sollten die Agenten-Dateien geladen werden. Das ist **vermutet**, nicht geprüft.

## 12. Was mir ausserdem aufgefallen ist

- `SONST`: `lib/mermaid.min.js` fehlt im Repo, wird aber geladen (`84b-mermaid.js:298`). Mermaid-Diagramme lassen sich im Auszug nicht prüfen. Ob die Datei im Original vorhanden ist, weiss ich nicht.
- `SONST`: Eingebettete Schriften werden trotzdem als Datei angefragt (Abschnitt 4).
- `SONST`: 27 % der Seite sind das Wörterbuch, weitere 27 % eingebettete Bibliotheken und Schriften. Beides wird bei jedem Start mitgeladen und vom Browser eingelesen. Das ist ein Ansatzpunkt für #16, kein Fund.
- `SONST`: Im leeren Editor sind 117 Schaltflächen sichtbar (gemessen). Das passt zum Schmerzpunkt «zu viele Buttons» und gehört zu #17.
- `SONST`: Der Dialog «Neues Dokument» bietet 44 Einträge in der Auswahlliste «Vorlage» (gemessen).
- `SONST`: `pruefen.sh` meldet «geänderte Dateien: 0» ohne Grundlage (Abschnitt 2).
- `IDEE`: Die Messskripte unter `docs/etappe-1-messung/` können C als Grundstock für die Playwright-Tests unter `ziel/tests/` dienen.

## 13. Was ich nicht geprüft habe

- Die installierte App auf dem Mac und das Verhalten im Claude-Artefakt.
- Alles, was `window.claude` braucht: Vault, Claude-Konnektor, Speichern ausserhalb des Browsers.
- Import-Abläufe (kein Testmaterial), Dokumente mit Bildern, Tabellen, Formeln, Diagrammen.
- Präsentation und Lernpfad-Dossier.
- Lizenzen der Bibliotheken über `LIZENZEN.md` hinaus.
- Das alte Repo `lernwerkzeug` (von hier kein Zugriff).
- Ob `pruefen.sh` auf dem Mac gleich läuft (dort `/usr/bin/python3`, hier Python 3.13).

## 14. Was ich für unklar halte

- Wo die Langsamkeit des Auftraggebers auftritt (Abschnitt 5.3).
- Wie C die «rund 3,8 s» gemessen hat.
- Ob die Schriften in der installierten App geladen werden.
- Ob der Pfad `/Users/davidbasic/…` im Programmcode gewollt ist.
