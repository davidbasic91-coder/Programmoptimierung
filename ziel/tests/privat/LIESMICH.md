# Tests aus dem privaten Repo (unverändert kopiert)

Quelle: privates Repo `lernwerkzeug`, Ordner `material-bau/werkzeug/`, Stand a0798e7 (5.12.2026). Freigabe des Auftraggebers am 9.12.2026.
42 Node-Tests ohne Browser. Sie laden `ziel/src/js/*.js` über `__dirname/../..` und sind hier gegen `ziel/src` grün (gemessen von A am 9.12.2026).

Ausführen (im Ordner `ziel/tests/privat/`): `for f in test-*.js; do node $f >/dev/null 2>&1 && echo "ok $f" || echo "ROT $f"; done`

Nicht kopiert:
- 95 Tests, die gegen `ziel/src` rot sind: Das private Repo ist weiter als dieser Auszug (89 Dateien nur dort, 105 abweichend).
- 24 Tests, die einen Browser brauchen (nicht gestartet).
- `test-kern.js` (braucht den Ordner `material/`), `test-vaults.js` (enthält einen lokalen Pfad mit Namen).

Drei Tests (`test-modellfelder.js`, `test-nachlauf.js`, `test-nummerierung.js`) brauchen die vier erzeugten Probedokumente unter `ziel/werkzeuge/gold/dokumente/` (ebenfalls unverändert kopiert, Freigabe 9.12.2026).
