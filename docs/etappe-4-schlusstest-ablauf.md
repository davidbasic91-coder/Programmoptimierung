# Etappe 4, Welle 4: Ablauf des Schlusstests

**Stand:** Entwurf von A, nachgeführt bei `main` 9d97db0 (18 von 21 Paketen; offen: `F3b` (PR #42), `U3b`, `A1a`). Dies ist ein Ablauf, kein Ergebnis. Gemessen ist hier noch nichts. Die Ergänzungen von B stehen mit «laut B, #19 / 7557844314»; wo A etwas selbst nachgesehen hat, steht es dabei.

**Voraussetzung:** Alle 21 Pakete sind auf `main` (Stand 9d97db0 offen: `F3b`, `U3b`, `A1a`). Grundlage: `docs/SPEC-runde-2.md` Abschnitt 4.4, Zeile «Welle 4», und der Massstab aus `docs/SPEC.md` Abschnitt 2.

## Reihenfolge

Höchstens zwei Browser-Läufe gleichzeitig (Entscheid des Auftraggebers vom 9.12.2026). Die Ladezeit wird einzeln gemessen, und eine rote Zeile aus einem parallelen Lauf zählt erst nach einer Wiederholung im Einzellauf.

1. **Frischer Stand.** `main` in einen eigenen Arbeitsordner holen, `cd ziel && python3 bauen.py`. Grösse und Prüfsumme notieren.
2. **Massstab 1 bis 4.** `LW_TESTS=1 sh pruefen.sh`. Erwartet: Exit 0, «== alles grün», 0 `pageerror`.
3. **Alle Abnahmen von A.** `sh tests/abnahme-a/alle-abnahmen.sh <pfad>/neu/index.html`. Erwartet: alle 19 `pruef-*.js` grün. Das Sammelskript ist inzwischen echt gelaufen (auf `main` 71b5713: 12 von 19 Paketen grün). Rot waren die fünf damals noch nicht gebauten oder gemergten Pakete `a1a`, `f3b`, `u2b`, `u3b`, `u4`, ausserdem `f3` (wackelige Zeile `F3-1a`, siehe «Nachmessungen») und `u1a` (veraltetes Skript, in ec6695b korrigiert, danach 4/4). Der Lauf für den Schlusstest wiederholt alles auf dem letzten `main`.
4. **Grosses Dokument.** `tests/abnahme-a/tippen-gross.js` (Paket `P1`).
5. **Massstab 5, Seitengrösse.** Gegen die Baseline 11 462 185 Bytes, Grenze +2 % (11 691 428 Bytes).
6. **Massstab 6, Ladezeit.** `node tests/messen.js 7`, dreimal im Wechsel mit der Baseline auf ruhiger Maschine. Grenze +20 %.
7. **Nachmessungen** (siehe unten), dazu vier Punkte, die laut B (#19 / 7557844314) im Schlusstest fehlten:
   - **Lauf ohne `lib/`-Nebenordner:** `LW_OHNE_ORDNER=1` (Punkte `T3`/`N10` der «Liste für später»), insbesondere `test-export.js` und der Ersatzweg der PDF-Werkstatt (`43-pdfwerkstatt-renderer.js:212`). Laut B Kernvorgabe aus `docs/antworten-nutzer.md` (von A nicht nachgelesen).
   - **`BLOECKE`-Grundwert:** `werkzeuge/q01/bloecke-grundwert.txt` steht auf 364 (von A auf `origin/main` 9d97db0 gelesen: «SUMME 364»), der Ist-Wert ist laut B 361 (B, #19 / 7557844314; B nennt 361 auch in #40 / 7557538018, #35 / 7557793743, #41 / 7557878904). Im Abschluss entscheiden, ob der Grundwert gesenkt wird, und das Ergebnis notieren.
   - **Zahl der Privat-Tests:** 43, nicht 42. Von A gezählt: `git ls-tree --name-only origin/main ziel/tests/privat/` ergibt 44 Einträge, davon 43 `test-*.js` und `LIESMICH.md`. Die Arbeitskopie auf `claude/quirky-cannon-tbkewm` hat noch 42 (Stand vor `U2a`). Im Schlusstest muss `pruefen.sh` alle 43 laufen lassen.
   - **Zeile `U2d-23`** (siehe Tabelle unten).
8. **Verifikation #15 von B** auf demselben Commit, nur lesend.
9. **Abschlussbericht.** Zahlen in `docs/etappe-4-abschluss-geruest.md` nachtragen, «Liste für später» anhängen, offene Punkte ehrlich als «nicht geprüft» führen.

## Nachmessungen

| Punkt | Woher | Wie |
|---|---|---|
| «Frei gestalten» am 162-Seiten-Dossier | `SPEC.md` Abschnitt 5, Punkt 4; `SPEC-runde-2.md` Zeile «Welle 4» | Zeit vom Klick bis zur bedienbaren Seite messen. Das Dossier des Auftraggebers bleibt ausserhalb des Repos, ins Repo kommen nur Zahlen. |
| `.ppt` im PowerPoint-Weg | Review `U1c` | Ob eine `.ppt`-Datei angenommen oder mit klarer Meldung abgelehnt wird. Bisher ungemessen. |
| Band «Layout» unter 1440 px | Review `U2c` | Zahlenfeld bei schmalem Fenster: sichtbar, bedienbar, kein Überlauf. Bisher ungeprüft. |
| Ruhige Ladezeit | mehrere Reviews | Einzelne Mediane schwankten (469 bis 611 ms). Eine Reihe ohne Nebenlast. |
| Fehler aus `U2a` (`leseTabelle`) | Prüfzeile `U2d-23` | Seit dem Merge 71b5713 grün gemessen (A, 24/24 an c3ad14c; A, #40 / 7557736460). Auf `main` im Schlusstest bestätigen. Der frühere Vermerk «auf `main` 402a4d9 sagt die Zeile noch nichts aus» ist damit überholt (laut B, #19 / 7557844314). |
| `F3-1a` wackelig (Serienbrief als PDF, `pruef-f3.js`) | Befund von A, #19 / 7558348713 | Rund 1 von 6 Läufen scheitert an der Kontrolle («schon die Vorlage zeigt nur 11 bis 13 von 16 Absatzanfängen im PDF»). Von A je sechsmal gemessen bei aa250eb und bei 71b5713, gleich häufig, also kein Rückschritt aus `U1c`, `U2c` oder `U2d`. Die Seitenzahl derselben Vorlage schwankt (Editor 8 bis 10, PDF 9 bis 11). Ursache **nicht geklärt**: Holt das Skript das PDF zu früh, oder schreibt das Programm das PDF vor dem fertigen Umbruch? Im Schlusstest eingrenzen. |

## Was der Schlusstest nicht leisten kann

- **Bildschirmleser am echten Gerät** (`A1a`): Die Skripte prüfen Rollen und Namen im DOM, nicht, was VoiceOver vorliest. Das kann nur der Auftraggeber am Mac ausprobieren.
- **Echtes Excel und echte Zwischenablage** (`U2d`): Die Abnahme baut die Zwischenablage nach.
- **Laufzeit des Artefakts** (`window.claude`): Vault, Claude-Hilfen und Konto-Speicher laufen im Test nur mit eingeschleustem Ersatz (`U4`).
- **Gleichwertigkeit des Konnektors mit dem Add-in:** laut `SPEC-runde-2.md` Abschnitt 5 nicht prüfbar.

## Was ich für unklar halte

- Ob für Welle 4 ein eigener Integrations-Branch nötig ist. Die Pakete wurden einzeln und konfliktfrei nach `main` gemergt, der Schlusstest läuft deshalb direkt auf `main`. Die SPEC nennt den Integrations-Branch, begründet ihn aber nicht. B stimmt zu, dass keiner nötig ist (#19 / 7557844314).
