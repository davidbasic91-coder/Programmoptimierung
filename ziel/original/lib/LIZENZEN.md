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

## Zusätzliche Bibliothek in `ziel/lib-neu/` (Paket F2, BUG-03)

`bauen.py` kopiert `lib-neu/*` bei jedem Bau nach `neu/lib/` (nicht in `index.html` eingebettet). Auch das ist Fremdcode und nicht Prüfgegenstand.

| Datei | Lizenz |
|---|---|
| `mermaid.min.js` | Mermaid 11.17.2, MIT (geliefert vom Auftraggeber, unverändert; 3 572 661 Bytes, sha256 `581ed7d74bd9048d0e3a91363927d72ef22942d7722546b27f7cc29e35390eb8`). Enthält weitere Teile mit eigenen Hinweisen im Dateikopf, u. a. DOMPurify 3.4.12 (Apache-2.0 oder MPL-2.0) |
