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

## Was bewusst fehlt

- Material und Bilder (`material`, `material-bau`), Sicherungen, das fertige Bauergebnis `neu/`.
- `original/` (Bibliotheken und Schriften). **Folge:** `bauen.py` und `pruefen.sh` laufen hier nicht ohne Weiteres. `bauen.py` kopiert `original/lib` und `original/schriften`, und `pruefen.sh` liest `werkzeuge/q01/bloecke-grundwert.txt`.
- Die Git-Historie (580 Commits) des privaten Repos.

## Offen für Etappe 1

Wie die Baseline (Bauen, Starten, Testen) erhoben wird, muss A klären: entweder mit dem installierten Programm oder mit dem alten Ordner auf dem Mac des Nutzers. Das Ergebnis kommt in `docs/etappe-1-baseline.md`.
