# Fremde Bibliotheken in `ziel/original/lib/`

Diese Dateien sind Fremdcode. Sie gehören zum Lernwerkzeug und liegen hier, damit das Programm gebaut und Export/Import getestet werden kann. **Sie sind nicht Prüfgegenstand**: Funde in diesen Dateien werden nicht gemeldet.

| Datei | Lizenzhinweis im Dateikopf gefunden |
|---|---|
| `chart.umd.min.js` | MIT |
| `jszip.min.js` | MIT (Doppellizenz mit GPL genannt) |
| `pdf-lib.min.js` | Apache License genannt, Copyright Microsoft Corporation |
| `pdfjs-pdf.min.js`, `pdfjs-worker.min.js` | Apache License, Copyright 2024 Mozilla Foundation |
| `docx.iife.js`, `fontkit.umd.min.js`, `mammoth.browser.min.js`, `mathjax-tex-svg.js`, `mathjax-zusatz.js`, `pptxgen.bundle.js`, `pptxtojson.umd.js` | **Kein Hinweis in den ersten 600 Zeichen.** Lizenz nicht in der Datei geprüft |

Die Schriften (`original/schriften/`) sind bewusst nicht enthalten. `bauen.py` läuft mit dem leeren Ordner. Im Browser fehlen dann nur die Schriften.
