# Tests des Lernwerkzeugs (Etappe 4, Paket T1)

Alle Befehle im Ordner `ziel/`. Gebraucht werden Python 3, Node und Playwright mit Chromium.
- Im Cloud-Container ist Playwright vorinstalliert.
- Auf dem Mac einmalig `npm install` und `npx playwright install chromium` in `ziel/tests/` ausführen (Freigabe des Auftraggebers vom 9.12.2026, nur dieser Ordner). `node_modules/` wird nicht eingecheckt.

| Was | Befehl | Erwartet |
|---|---|---|
| Alles | `sh tests/alle.sh` | letzte Zeile «== alles grün», Exit 0 |
| Prüfskript mit Tests | `LW_TESTS=1 sh pruefen.sh` | Exit 0 |
| Ein Browser-Test | `node tests/browser/test-export.js` | eine Zeile «ok …», Exit 0 |
| Ohne Neubau | `LW_KEIN_BAU=1 node tests/browser/test-start.js` | wie oben |
| Grösse und Ladezeit | `node tests/messen.js` (nach dem Bauen; optional Anzahl Läufe) | eine JSON-Zeile mit `bytes`, `sha`, `laeufe`, `median` (Kriterien 5 und 6 der SPEC) |

## Aufbau
- `privat/`: 42 Node-Tests ohne Browser, unverändert aus dem privaten Repo übernommen (siehe `privat/LIESMICH.md`).
- `browser/`: Browser-Tests mit Ja/Nein-Ergebnis. Jeder baut die Seite (ausser mit `LW_KEIN_BAU=1`), startet einen eigenen kleinen Server auf einem freien Port und öffnet Chromium.
  - `test-start.js`: Start ohne JS-Fehler, im Ruhemodus und mit `LW_GLAS=voll` (TEST-03, TEST-05)
  - `test-dokument.js`: Dokument über die Oberfläche anlegen, tippen, ⌘Z und ⇧⌘Z (TEST-07)
  - `test-speichern.js`: Speichern, Seite neu laden, wieder öffnen; voller Speicher (TEST-06)
  - `test-import.js`: Word, PowerPoint und HTML über den echten Dateiwähler; kaputte Datei (TEST-09)
  - `test-export.js`: PDF, Word und PowerPoint mit Inhaltsprüfung statt Dateigrösse (TEST-10)
  - `test-u1a.js`: Lernpfad-HTML übernehmen: ein Klick «Frei gestalten», «Anders übernehmen …», Dialog ohne `LW.lpFrei` (U1a, UX-01)
  - `test-kombi.js`: Kombinations-Rauchtest, Grundgerüst (IDEE-Q09)
- `proben/`: Testdateien. Die Word- und die PowerPoint-Probe entstehen beim Lauf im Browser (`erzeuge.js`), damit keine Binärdateien im Repo liegen.
- `messen.js`: Grösse von `neu/index.html` und Ladezeit `load` (Median), Aufruf siehe Tabelle. Ladezeit nur vorher/nachher in derselben Sitzung vergleichen.
- `hilfen.js`: gemeinsames Gerüst (Bau, Server, Browser, Prüfungen, Warten auf Zustände statt fester Wartezeiten, TEST-22).
- `abnahme-a/` (von A, Issue #17): Abnahmeprüfungen für die Reviews. Sie laufen nicht in `alle.sh`, weil sie vor ihrem Paket absichtlich rot sind (z. B. `tippen-gross.js` bis P1). Aufruf siehe `abnahme-a/LIESMICH.md`.

## Regeln für Prüfungen
- `t.pruefe(was, bedingung, info)`: muss grün sein.
- `t.bekannt('FUND-ID', was, bedingung, info)`: Die Prüfung ist heute wegen eines gemeldeten Funds rot. Sie macht den Lauf nicht rot, steht aber in der Ausgabe. Wird sie grün, meldet der Lauf «HINWEIS … jetzt grün». Das Paket, das den Fund behebt, macht daraus ein `t.pruefe`.
- Jeder Lauf ist rot bei JS-Fehlern (`pageerror`), bei unbekannten fehlgeschlagenen Anfragen und bei unbekannten Konsolenfehlern. Bekannt sind nur die Schrift-404 (BUG-36). Fehler, die ein Test absichtlich auslöst, meldet er mit `t.erwarteKonsole(/muster/)` an.
- Kein fester Blindflug mit `waitForTimeout`: Gewartet wird mit `t.warte(…)` auf einen Zustand in der Seite.

## Umgebung
| Variable | Wirkung |
|---|---|
| `LW_KEIN_BAU=1` | nicht neu bauen |
| `LW_GLAS=voll` | Seite mit `?glas=voll` (volle Bewegung statt Ruhemodus) |
| `LW_OHNE_ORDNER=1` | `lib/` und `schriften/` nicht ausliefern (Auslieferung ohne Nebenordner, für F2) |
| `LW_ZEIGEN=1` | Browser sichtbar |
| `LW_CHROMIUM=pfad` | eigener Chromium |
