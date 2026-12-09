# Zielprogramm: Lernwerkzeug (Überarbeitung)

Das Programm, das mit dem Vorgehensplan geprüft wird. Es ist eine HTML-Seite, die als App installiert ist. Hier liegt ein Auszug aus dem privaten Repo `lernwerkzeug`: nur, was für die Prüfung hilft.

## Was hier liegt

| Pfad | Inhalt |
|---|---|
| `src/js/`, `src/css/`, `src/rest/`, `src/REIHENFOLGE.json` | Der Quelltext (rund 100 000 Zeilen JS, 4 200 Zeilen CSS). `REIHENFOLGE.json` gibt die Reihenfolge beim Zusammenbauen vor |
| `bauen.py`, `pruefen.sh` | Setzt `src/` zu `neu/index.html` zusammen und prüft Syntax |
| `soll/AUFTRAG.md` | Die Wünsche im Wortlaut. Daran wird gemessen, was fehlt |
| `soll/OBERFLAECHE-SPEZIFIKATION.md` | Soll-Zustand der Oberfläche |
| `soll/MATERIAL-REGELN.md`, `VORLAGEN-REGELN.md`, `UMBAU-REGELN.md` | Regeln für Material, Vorlagen und Umbau |
| `referenz/STAND-altes-repo.md` | Bisheriger Arbeitsstand (263 KB). Nur zum Nachschlagen, **kein Auftrag** |
| `CLAUDE.md` | Arbeitsregeln für alle drei Orchestratoren |

## Was ausserdem hier liegt (nachträglich ergänzt)

| Pfad | Inhalt |
|---|---|
| `original/lib/` | Fremde Bibliotheken (ca. 9,7 MB). Nicht Prüfgegenstand. Lizenzhinweise in `original/lib/LIZENZEN.md` |
| `original/schriften/` | Leer (`.gitkeep`). Die Schriften sind bewusst nicht enthalten |
| `werkzeuge/q01/bloecke-grundwert.txt` | Grundwert, den `pruefen.sh` braucht |
| `.gitignore` | Das Bauergebnis `neu/` wird nicht eingecheckt |

## Was bewusst fehlt

- Material und Bilder (`material`, `material-bau`), Sicherungen, die Schriften, das fertige Bauergebnis `neu/`.
- Die Git-Historie (580 Commits) des privaten Repos.

## Bauen

`/usr/bin/python3 -I bauen.py` im Ordner `ziel/` erzeugt `neu/index.html` (11 462 185 Bytes, gemessen am 9.12.2026, SHA-256 `4541e95d…`). Ohne die Schriften fehlen im Browser nur diese. `pruefen.sh` ist in `ziel/` noch nicht ausgeführt. A macht das in Etappe 1 und hält das Ergebnis in `docs/etappe-1-baseline.md` fest.
