# Abnahmeprüfungen von A (für die Review in Etappe 4)

Prüfungen mit Ja/Nein-Ergebnis. Sie ändern nichts am Programm. Voraussetzung: gebautes Programm läuft unter `http://localhost:8765/index.html` (Run-Book in `ziel/CLAUDE.md`), Playwright ist vorhanden.

## `tippen-gross.js` (PERF-20, PERF-21, Paket `P1` der `SPEC.md`)

- Aufruf: `node tippen-gross.js [URL]`. Exit 0 = bestanden, 1 = nicht bestanden, 2 = Prüfung selbst gescheitert.
- Ablauf: erzeugt ein HTML mit 1667 kurzen Absätzen, importiert es (50 Seiten, ein Textfluss), tippt 82 Zeichen mit 200 ms Abstand und misst die Zeit je Zeichen über dem Abstand.
- Grenze: 50 ms je Zeichen (`LW_SCHWELLE_MS`), dazu 0 Seitenfehler.
- **Stand vor der Umsetzung (gemessen von A am 9.12.2026, headless Chromium ohne GPU, ein Lauf): 162,7 ms je Zeichen, 55 lange Aufgaben, also «nicht bestanden».** So soll es sein: Die Prüfung muss vor Paket `P1` rot und danach grün sein.
- Eigenes Dokument: `LW_HTML=/pfad/datei.html node tippen-gross.js`. Das echte Dossier des Auftraggebers liegt nicht im Repo.

## Wichtig für jedes Messdokument

Die Langsamkeit zeigt sich nur, wenn die Absätze Auszeichnung im Text enthalten. Gemessen von A am 9.12.2026, je ein Lauf, 1667 Absätze, 50 Seiten:

| Absatz | ms je Zeichen |
|---|---|
| `<div><p>Absatz 1 &amp; <b>fett 1</b></p></div>` | 322 |
| `<p>Absatz 1 und <b>fett 1</b></p>` | 196 |
| `<p>Absatz 1 &amp; fett 1</p>` | 37 |
| `<p>Absatz 1 und fett 1</p>` | 4,6 |
| `<div><p>Absatz 1 und fett 1</p></div>` | 3,3 |

Ein Messdokument aus reinem Text besteht die Grenze von 50 ms also schon heute und prüft nichts. Warum die Auszeichnung den Unterschied macht, hat A nicht untersucht. Die Werte streuen (322 und 162,7 ms für denselben Aufbau in zwei Läufen).

## Nicht hier

`BUG-01` (0 Seiten nach Neuöffnen): C hat die Nachstellung schon (`docs/etappe-2-gegenpruefung-b.md`, IDEE-C2) und bringt sie mit Paket `T1` oder `K1` ein. A baut sie nicht doppelt.
