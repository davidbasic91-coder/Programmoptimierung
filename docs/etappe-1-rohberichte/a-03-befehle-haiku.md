<!-- Rohbericht von Subagent #3 (Haiku), unverändert. Befund des Subagenten, Nachprüfung durch A steht in docs/etappe-1-baseline.md. -->

## Liste: Befehle, Abhängigkeiten, Bibliotheken im Lernwerkzeug (ziel/)

Stand: nur gelesen. Gelesen oder gefunden per Read, Glob und Grep. Nichts ausgeführt, nichts geschrieben. Ziel-Ordner: `/home/user/Programmoptimierung/ziel/`.

**Wichtige Einschränkung:** Die Dateien in `ziel/original/lib/` sind minifiziert, eine Zeile kann Hunderttausende Tokens haben. Das Read-Werkzeug hat sie deshalb nicht gelesen (Token-Limit, auch mit `limit`). Nur `chart.umd.min.js` und `docx.iife.js` liessen sich ersten 30 Zeilen lesen; bei `chart.umd.min.js` schlug das Lesen ebenfalls fehl, dort stammen die Angaben aus Grep-Treffern. Alle übrigen Angaben dort stammen aus Grep (`-o`, Zeilenfragmente), nicht aus dem Dateikopf.

---

### 1. Befehle

| Befehl (wörtlich) | Zweck (wörtlich aus der Datei) | Fundstelle |
|---|---|---|
| `/usr/bin/python3 -I bauen.py` | «Setzt `src/` zu `neu/index.html` zusammen (Reihenfolge: `src/REIHENFOLGE.json`). Aufruf: `/usr/bin/python3 -I bauen.py`» | `ziel/bauen.py:2` |
| `/usr/bin/python3 -I bauen.py` im Ordner `ziel/` | «erzeugt `neu/index.html` (11 462 185 Bytes, gemessen am 9.12.2026, SHA-256 `4541e95d…`)» | `ziel/README.md:33` |
| `sh pruefen.sh [Zielordner der Testkopie]` | «Prüft alle JS-Module auf Syntax, baut neu/index.html und legt die Testkopie ab. Aufruf: sh pruefen.sh [Zielordner der Testkopie]» | `ziel/pruefen.sh:2` |
| `node --check "$j"` (Schleife über `src/js/*.js`) | kein Kommentar im Skript | `ziel/pruefen.sh:5` |
| `node --check DATEI` | «Nach jeder geänderten JS-Datei: `node --check DATEI` muss fehlerfrei sein.» | `ziel/soll/UMBAU-REGELN.md:17` |
| `BLOECKE_GRUNDWERT_SCHREIBEN=1 sh pruefen.sh` | «Neu schreiben nach einer Umstellung: BLOECKE_GRUNDWERT_SCHREIBEN=1 sh pruefen.sh» | `ziel/pruefen.sh:16` |
| `/usr/bin/python3 -I -` (Heredoc, zweimal, plus Aufruf in Zeile 48) | kein Kommentar | `ziel/pruefen.sh:6, 17, 48` |
| `python3 -I` | «Python immer mit `python3 -I`» | `ziel/soll/MATERIAL-REGELN.md:15` |
| `npm pack` (+ entpacken), `npm install` nur mit `--ignore-scripts`, kein Skriptlauf | «Herunterladen: nur von der offiziellen Quelle (npm-Registry `registry.npmjs.org` …). Kein Code aus den Paketen ausführen (`npm pack` + entpacken, kein `npm install` mit Skripten; `--ignore-scripts`).» | `ziel/soll/MATERIAL-REGELN.md:64` |
| `git pull` | «Vor jeder Arbeit `git pull`. Nur auf eigenen Branches arbeiten, nie direkt auf `main`.» | `ziel/CLAUDE.md:41` |
| `~/.local/bin/gh` (mit vollem Pfad aufrufen) | «Auf dem Mac des Auftraggebers liegt das GitHub-Werkzeug unter `~/.local/bin/gh` (nicht im PATH). Mit vollem Pfad aufrufen.» | `ziel/CLAUDE.md:49` |
| Playwright (kein Befehl genannt) | «Playwright für Browser-Tests, nur unter `ziel/tests/`» | `ziel/CLAUDE.md:48` |

Nicht gefunden: Befehle in `ziel/soll/AUFTRAG.md`, `ziel/soll/OBERFLAECHE-SPEZIFIKATION.md`, `ziel/soll/VORLAGEN-REGELN.md` (Grep nach python, node, sh, npm, pip, playwright, pytest, gh, git, curl, brew, apt, /tmp/ ergab in diesen drei Dateien keine Treffer). `ziel/README.md` sagt außerdem: «`pruefen.sh` ist in `ziel/` noch nicht ausgeführt.» (Zeile 33).

### 2. Was `pruefen.sh` prüft (Reihenfolge der Datei)

1. **Zeile 3:** Wechselt in den Ordner des Skripts. Erwartet keinen weiteren Ordner.
2. **Zeile 5:** `node --check` für jede Datei `src/js/*.js`. Schreibt Fehlermeldungen nach `/tmp/lw-check.txt` (absoluter `/tmp`-Pfad, nicht im Repo). Repo-Check für `src/js/*.js`: vorhanden.
3. **Zeilen 6–13:** Klammerzählung je `src/css/*.css` (Python, Kommentare entfernt). Erwartet `src/css/`: vorhanden.
4. **Zeilen 15–47:** NX-03. Zählt `.bloecke`-Zugriffe in `src/js/*.js` ohne `06b-story.js`. Liest Grundwert `werkzeuge/q01/bloecke-grundwert.txt` (Zeile 19). **Vorhanden** (Glob).
5. **Zeile 48:** Ruft `/usr/bin/python3 -I bauen.py` auf (siehe Abschnitt 3).
6. **Zeile 49** (nur wenn `$1` gesetzt): kopiert `neu/index.html`, `neu/lib` und `original/schriften` in die Testkopie `$1/neu/`. Erwartet:
   - `neu/`: **nicht gefunden** (wird erst von `bauen.py` erzeugt; `.gitignore` nennt `neu/`).
   - `original/lib`: **vorhanden**.
   - `original/schriften`: **vorhanden**, enthält nur `.gitkeep`.
7. **Zeile 50:** `diff -rq src-original src`. Erwartet `src-original`: **nicht gefunden** (Glob: Verzeichnis existiert nicht).
8. **Zeile 51:** `exit $f`.

### 3. Was `bauen.py` erwartet

| Ordner / Datei | Zeile in `bauen.py` | Im Repo? |
|---|---|---|
| `src/REIHENFOLGE.json` und die dort genannten `src/`-Dateien | 5–6 | vorhanden |
| `original/lib` (kopiert nach `neu/lib`, falls `neu/lib` fehlt) | 12–13 | vorhanden |
| `original/schriften` (kopiert nach `neu/schriften`) | 12–13 | vorhanden (nur `.gitkeep`) |
| `lib-neu` (optional, Dateien nach `neu/lib`) | 15–16 | **nicht gefunden** |
| `schriften-neu` (optional, rekursiv nach `neu/schriften`) | 17–19 | **nicht gefunden** |
| `material` (kopiert nach `neu/material`, nur wenn vorhanden) | 20–22 | **nicht gefunden** |
| `material-bau/verzeichnis/*.json` (nur wenn `material` vorhanden) | 25 | **nicht gefunden** |

Die Angaben in `ziel/README.md:28` bestätigen: «Material und Bilder (`material`, `material-bau`), Sicherungen, die Schriften, das fertige Bauergebnis `neu/`» fehlen bewusst.

### 4. Abhängigkeiten: `ziel/original/lib/`

Wichtig: Diese Dateien sind Fremdcode und laut `ziel/CLAUDE.md:50` **nicht Prüfgegenstand**. Die Liste ist trotzdem vollständig. Lizenzhinweis aus `ziel/original/lib/LIZENZEN.md` (Zeilen 7–10): `chart.umd.min.js` MIT; `jszip.min.js` MIT (Doppellizenz mit GPL genannt); `pdf-lib.min.js` Apache License, Copyright Microsoft Corporation; `pdfjs-pdf.min.js`, `pdfjs-worker.min.js` Apache License, Copyright 2024 Mozilla Foundation. Für die übrigen sieben Dateien nennt LIZENZEN.md «Kein Hinweis in den ersten 600 Zeichen».

| Datei | Name und Version (wörtlich, Fundstelle) | Lizenzangabe im Kopf (Fundstelle) |
|---|---|---|
| `chart.umd.min.js` | `v4.6.2` (Z. 2); `version="4.6.2"` (Z. 13). Name im Kopf nicht gelesen (Grep). Zusätzlich `v0.6.6` (Z. 9), Zuordnung ungeklärt. | `MIT License` (Z. 5, Z. 12) |
| `docx.iife.js` | **Version nicht gefunden.** Kopf (Z. 1–30 gelesen) enthält keinen Namen und keine Version. `0.156.0` steht nur in `@oxc-project+runtime@0.156.0` (Z. 5), einer Laufzeit-Hilfsbibliothek, nicht in docx selbst. | Im Kopf keine Lizenzzeile. `@license MIT` (Z. 26770) gehört zu eingebettetem Fremdcode (Z. 26772: «Copyright Joyent, Inc. and other Node contributors»). |
| `fontkit.umd.min.js` | **Version nicht gefunden** (Grep). | **Nicht gefunden** (Grep). Hinweis: `ziel/src/js/40-export-pdf.js:15` nennt «@pdf-lib/fontkit 1.1.1» (Angabe im Quelltext, nicht in der Datei). |
| `jszip.min.js` | `JSZip v3.10.2 - A JavaScript class …` (Z. 3); `version="3.10.2"` (Z. 13) | Verweis `jszip/main/LICENSE.markdown` (Z. 7). Lizenztext nicht im Kopf. LIZENZEN.md: MIT (Doppellizenz mit GPL). |
| `mammoth.browser.min.js` | `VERSION="1.13.1"` (Z. 11), Zuordnung zu mammoth **nicht bestätigt**. `version="3.7.1"` (Z. 7) vermutlich eingebettete Fremdbibliothek. | **Nicht gefunden** (Grep). |
| `mathjax-tex-svg.js` | `VERSION="5.0.0"` und `Version="4.1.2"` (beide Z. 1). Widersprüchlich, nicht eindeutig zuzuordnen. Vergleich: `ziel/src/js/85-formeln.js:2` nennt «MathJax 4.1.3 (Apache-2.0)». | **Nicht gefunden** (Grep). |
| `mathjax-zusatz.js` | `mathjax 4.1.3` (Z. 1) | **Nicht gefunden**. `Copyright (c) 2015-2023 Martin Hensel` (Z. 70), Zuordnung unklar. |
| `pdf-lib.min.js` | **Version nicht gefunden.** | `Copyright (c) Microsoft Corporation. All rights reserved.` (Z. 3). Lizenzzeile im Kopf nicht bestätigt. |
| `pdfjs-pdf.min.js` | `Version = 6.5.438` (Z. 22); `Version:"6.5.438` (Z. 25) | `Copyright 2024 Mozilla Foundation` (Z. 5). Lizenzzeile im Kopf nicht bestätigt (LIZENZEN.md: Apache). |
| `pdfjs-worker.min.js` | `Version = 6.5.438` (Z. 22) | `Copyright 2024 Mozilla Foundation` (Z. 5). Lizenzzeile im Kopf nicht bestätigt. |
| `pptxgen.bundle.js` | `PptxGenJS 3.12.0` (Z. 1) | **Nicht gefunden** (Grep). |
| `pptxtojson.umd.js` | **Version nicht gefunden** (Grep). | **Nicht gefunden** (Grep). |

### 5. Eingebettete Bibliotheken im eigenen Code (`ziel/src/js/`)

Grep nach Copyright, License, @license, MIT, Apache:

| Datei | Name, Version, Lizenz (wörtlich, Fundstelle) |
|---|---|
| `01-lib-eingebettet.js` | **Keine Treffer** auf Copyright, License, MIT, Apache. Z. 3 nennt nur Pfade (`data-url="lib/pdf-lib.min.js"`). |
| `84b-mermaid.js` | `Bibliothek: Mermaid 11.17.2 (MIT)` (Z. 2). Die Datei `lib/mermaid.min.js` (Z. 298) ist im Repo **nicht gefunden**. |
| `86-sprache-lib.js` | Z. 2: `Paket hyphen 1.14.1, Lizenz ISC, Copyright (C) 2026 Yevhen Tiurin, https://github.com/ytiurin/hyphen`. Z. 27: `Copyright (C) 2026 Yevhen Tiurin (yevhentiurin@gmail.com)` |
| `87-sprache-daten.js` | Z. 27927 (eine lange Zeile, Wörterbuchdaten): `# Version: 20161207`, `# Copyright (C) 1998-2015 Bjoern Jacke`, `# License: …` (GPL/LGPL-Doppellizenz, im Text sinngemäss so). Zweite Fundstelle derselben Zeile: `Version: 20161207` / `Copyright (C) 1999-2016 Bj…rn Jacke` (Umlaute als Mojibake im Quelltext). |
| `85-formeln.js` | Z. 2: `Bibliothek: MathJax 4.1.3 (Apache-2.0)` |
| `84-diagramme.js` | Z. 2: `Bibliothek: Chart.js 4.6.2 (MIT)` (nicht in der Dateiliste, aber gleiche Suche) |
| `58-vorrat.js` | Z. 2: `146 Symbole aus Lucide, ISC/MIT`. Z. 18: Lizenztexte `ISC License … Copyright (c) 2026 Lucide Icons and Contributors` und `The MIT License (MIT) … Copyright (c) 2013-present Cole Bemis`. Z. 20: `Symbole: Lucide 1.81.0`, `ISC, Teile MIT (von Feather abgeleitet)`. Z. 21: `Diagramme: Chart.js 4.6.2`, `MIT`. Z. 22: `Formeln: MathJax 4.1.3 …`, `Apache-2.0`. |
| `43-pdfwerkstatt-renderer.js` | Z. 7: `pdf.js (Mozilla, Apache-2.0)` |
| `06d-migrationen.js` | **Fehltreffer**: Z. 21 «MIT» ist das deutsche Wort «mit», kein Lizenzbezug. |

Zusatzhinweis (nicht Teil der Suche, aber Widerspruch): `ziel/src/js/40-export-pdf.js:14` nennt «pdf-lib 1.17.1», `ziel/src/js/40-export-pdf.js:15` nennt «@pdf-lib/fontkit 1.1.1». In den Dateien `original/lib/pdf-lib.min.js` und `fontkit.umd.min.js` ist die Version nicht gefunden.

### 6. Paketdateien und Testordner (Glob im gesamten Repo)

| Datei oder Ordner | Vorhanden? |
|---|---|
| `package.json` | Nein |
| `package-lock.json` | Nein |
| `requirements.txt` | Nein |
| `pyproject.toml` | Nein |
| Testordner (`**/*test*`) | Nein. `ziel/tests/` (Playwright laut CLAUDE.md:48) existiert **nicht**. |

### 7. Wo die Bibliotheken geladen werden (`lib/` in `src/rest/*.html` und `src/js/*.js`)

Zeilen wörtlich, bei Bedarf gekürzt (die Grep-Ausgabe kürzt lange Zeilen):

- `src/js/01-lib-eingebettet.js:3`: `… data-url="lib/pdf-lib.min.js", data-enc="text" …`
- `src/js/40-export-pdf.js:14`: `var URL_PDFLIB = 'lib/pdf-lib.min.js' …`; Z. 15: `var URL_FONTKIT = 'lib/fontkit.umd.min.js' …`
- `src/js/42-export-pptx.js:15`: `var BIB_URLS = ['lib/pptxgen.bundle.js'];`; Z. 1891: `… LW.ladeSkript('lib/jszip.min.js') …`
- `src/js/43-pdfwerkstatt-kern.js:10`: `var URL_PDFLIB = 'lib/pdf-lib.min.js';`
- `src/js/43-pdfwerkstatt-renderer.js:7, 8, 14`: `lib/pdfjs-pdf.min.js`, `lib/pdfjs-worker.min.js` (Z. 14: `var URL_PDFJS = 'lib/pdfjs-pdf.min.js', URL_WORKER = 'lib/pdfjs-worker.min.js';`)
- `src/js/44-import-word.js:581, 780`: `LW.ladeSkript('lib/jszip.min.js')`; `LW.ladeSkript('lib/mammoth.browser.min.js')`
- `src/js/45-export-word.js:25`: `var BIB = 'lib/docx.iife.js';`; Z. 833, 1583, 1620, 1728: `LW.ladeSkript('lib/jszip.min.js')`; Z. 2352 nur Kommentar.
- `src/js/46-import-pptx.js:25`: `LW.ladeSkript('lib/jszip.min.js')` und `LW.ladeSkript('lib/pptxtojson.umd.js')`
- `src/js/59-lp-pdf.js:13`: nur Kommentar mit `pdf-lib/fontkit`.
- `src/js/76-handzettel.js:163`: `LW.ladeSkript('lib/pdf-lib.min.js')`, `LW.ladeSkript('lib/fontkit.umd.min.js')`
- `src/js/84-diagramme.js:2, 167`: `LW.ladeSkript('lib/chart.umd.min.js')`
- `src/js/84b-mermaid.js:2, 298`: `LW.ladeSkript('lib/mermaid.min.js')` (Datei fehlt, siehe Abschnitt 5)
- `src/js/85-formeln.js:2, 11, 46, 60`: `LW.ladeSkript('lib/mathjax-zusatz.js')`, `LW.ladeSkript('lib/mathjax-tex-svg.js')`
- `src/rest/90-ende.html:2, 4, 16, 17, 34, 35`: `data-url="lib/jszip.min.js"` (Z. 4), `data-url="lib/pdf-lib.min.js"` (Z. 17), `data-url="lib/pptxgen.bundle.js"` (Z. 34). Die Zeilen 2, 16, 35 waren zu lang für die Ausgabe (Grep kürzt sie).

### 8. Nicht gefunden / nicht angesehen

**Nicht gefunden im Repo:** `neu/`, `src-original/`, `lib-neu/`, `schriften-neu/`, `material/`, `material-bau/`, `tests/`, `lib/mermaid.min.js` (referenziert in `src/js/84b-mermaid.js:298`), Lizenzzeilen und Versionen für `docx`, `fontkit`, `pdf-lib`, `pptxtojson` im Dateikopf.

**Nicht angesehen oder nur per Grep:**
- Alle `original/lib/*.js` außer den 30 Zeilen von `docx.iife.js`: nur Grep (Token-Limit beim Lesen).
- `ziel/referenz/STAND-altes-repo.md`: nicht gelesen (laut Auftrag nicht nötig, nicht Teil dieser Liste).
- `ziel/soll/AUFTRAG.md`, `OBERFLAECHE-SPEZIFIKATION.md`, `VORLAGEN-REGELN.md`: nur Grep nach Befehlen, nicht vollständig gelesen.
- `ziel/src/js/*.js` und `src/css/*.css`: nur Grep, nicht gelesen.
- `ziel/werkzeuge/q01/bloecke-grundwert.txt`: nur als vorhanden geprüft, Inhalt nicht gelesen.
- `docs/Vorgehensplan.md` und `docs/antworten-nutzer.md` (ausserhalb von `ziel/`): nicht angesehen.

Was ich nicht geprüft habe: ob die Befehle laufen (nichts ausgeführt). Ob die Lizenzangaben in LIZENZEN.md mit den Dateien übereinstimmen (nur Grep, nicht Kopf vollständig gelesen).

**Was mir ausserdem aufgefallen ist:** Die Versionsangaben im Quelltext (`40-export-pdf.js:14–15`, `pdf-lib 1.17.1`, `fontkit 1.1.1`) lassen sich in den gelieferten Dateien nicht nachweisen. Das ist ein Widerspruch zu prüfen, nicht ein Befund.

**Was ich für unklar halte:** `mammoth` (Versionszuordnung), `mathjax-tex-svg.js` (widersprüchliche Versionsangaben 5.0.0 und 4.1.2), `mathjax-zusatz.js` (Copyright-Zeile Martin Hensel, Zuordnung unklar).

**Benutzte Werkzeuge:** Read, Glob, Grep
