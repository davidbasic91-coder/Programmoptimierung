# Etappe 4, Welle 4: Ablauf des Schlusstests

**Stand:** Entwurf von A, geschrieben bei `main` 402a4d9 (15 von 21 Paketen). Dies ist ein Ablauf, kein Ergebnis. Gemessen ist hier noch nichts.

**Voraussetzung:** Alle 21 Pakete sind auf `main` (offen: `U4`, `U2d`, `U2b`, `U3b`, `A1a`, `F3b`). Grundlage: `docs/SPEC-runde-2.md` Abschnitt 4.4, Zeile «Welle 4», und der Massstab aus `docs/SPEC.md` Abschnitt 2.

## Reihenfolge

Alle Browser-Läufe nacheinander, nie zwei gleichzeitig.

1. **Frischer Stand.** `main` in einen eigenen Arbeitsordner holen, `cd ziel && python3 bauen.py`. Grösse und Prüfsumme notieren.
2. **Massstab 1 bis 4.** `LW_TESTS=1 sh pruefen.sh`. Erwartet: Exit 0, «== alles grün», 0 `pageerror`.
3. **Alle Abnahmen von A.** `sh tests/abnahme-a/alle-abnahmen.sh <pfad>/neu/index.html`. Erwartet: alle 19 `pruef-*.js` grün. Das Sammelskript ist bisher nur an Attrappen gelaufen, sein erster echter Lauf gehört zu diesem Schritt.
4. **Grosses Dokument.** `tests/abnahme-a/tippen-gross.js` (Paket `P1`).
5. **Massstab 5, Seitengrösse.** Gegen die Baseline 11 462 185 Bytes, Grenze +2 % (11 691 428 Bytes).
6. **Massstab 6, Ladezeit.** `node tests/messen.js 7`, dreimal im Wechsel mit der Baseline auf ruhiger Maschine. Grenze +20 %.
7. **Nachmessungen** (siehe unten).
8. **Verifikation #15 von B** auf demselben Commit, nur lesend.
9. **Abschlussbericht.** Zahlen in `docs/etappe-4-abschluss-geruest.md` nachtragen, «Liste für später» anhängen, offene Punkte ehrlich als «nicht geprüft» führen.

## Nachmessungen

| Punkt | Woher | Wie |
|---|---|---|
| «Frei gestalten» am 162-Seiten-Dossier | `SPEC.md` Abschnitt 5, Punkt 4; `SPEC-runde-2.md` Zeile «Welle 4» | Zeit vom Klick bis zur bedienbaren Seite messen. Das Dossier des Auftraggebers bleibt ausserhalb des Repos, ins Repo kommen nur Zahlen. |
| `.ppt` im PowerPoint-Weg | Review `U1c` | Ob eine `.ppt`-Datei angenommen oder mit klarer Meldung abgelehnt wird. Bisher ungemessen. |
| Band «Layout» unter 1440 px | Review `U2c` | Zahlenfeld bei schmalem Fenster: sichtbar, bedienbar, kein Überlauf. Bisher ungeprüft. |
| Ruhige Ladezeit | mehrere Reviews | Einzelne Mediane schwankten (469 bis 611 ms). Eine Reihe ohne Nebenlast. |
| Fehler aus `U2a` (`leseTabelle`) | Prüfzeile `U2d-23` | Muss nach dem Merge von `U2d` auf `main` grün sein. Auf `main` 402a4d9 sagt die Zeile noch nichts aus («keine Tabelle im Modell»). |

## Was der Schlusstest nicht leisten kann

- **Bildschirmleser am echten Gerät** (`A1a`): Die Skripte prüfen Rollen und Namen im DOM, nicht, was VoiceOver vorliest. Das kann nur der Auftraggeber am Mac ausprobieren.
- **Echtes Excel und echte Zwischenablage** (`U2d`): Die Abnahme baut die Zwischenablage nach.
- **Laufzeit des Artefakts** (`window.claude`): Vault, Claude-Hilfen und Konto-Speicher laufen im Test nur mit eingeschleustem Ersatz (`U4`).
- **Gleichwertigkeit des Konnektors mit dem Add-in:** laut `SPEC-runde-2.md` Abschnitt 5 nicht prüfbar.

## Was ich für unklar halte

- Ob für Welle 4 ein eigener Integrations-Branch nötig ist. Die Pakete wurden einzeln und konfliktfrei nach `main` gemergt, der Schlusstest läuft deshalb direkt auf `main`. Die SPEC nennt den Integrations-Branch, begründet ihn aber nicht.
