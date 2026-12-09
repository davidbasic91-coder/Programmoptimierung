# Tests aus dem privaten Repo (unverändert kopiert)

Quelle: privates Repo `lernwerkzeug`, Ordner `material-bau/werkzeug/`, Stand a0798e7 (5.12.2026). Freigabe des Auftraggebers am 9.12.2026.
39 Node-Tests ohne Browser. Sie laden `ziel/src/js/*.js` über `__dirname/../..` und sind hier gegen `ziel/src` grün (gemessen von A am 9.12.2026).

Ausführen (im Ordner `ziel/tests/privat/`): `for f in test-*.js; do node $f >/dev/null 2>&1 && echo "ok $f" || echo "ROT $f"; done`

Nicht kopiert:
- 95 Tests, die gegen `ziel/src` rot sind: Das private Repo ist weiter als dieser Auszug (89 Dateien nur dort, 105 abweichend).
- 24 Tests, die einen Browser brauchen (nicht gestartet).
- `test-kern.js` (braucht den Ordner `material/`), `test-vaults.js` (enthält einen lokalen Pfad mit Namen).
- `test-modellfelder.js`, `test-nachlauf.js`, `test-nummerierung.js`: grün, brauchen aber `werkzeuge/gold/dokumente/*.lernwerk.json` (vier erzeugte Probedokumente). Kämen dazu, wenn der Auftraggeber auch diese freigibt.
