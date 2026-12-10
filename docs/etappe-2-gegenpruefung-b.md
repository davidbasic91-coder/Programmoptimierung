# Etappe 2: Gegenprüfung der Funde von B (#9)

- **Prüfer:** Orchestrator C (Opus), 9.12.2026
- **Gegenstand:** `docs/etappe-2-funde-b.md` auf `origin/gemini/etappe-2-funde-b` (Commit a675641, PR #6), 93 Einträge: BUG-01 bis 36, ARCH-01 bis 15, UX-01 bis 18, SOLL-01 bis 09, SONST-01 bis 06, IDEE-01 bis 09.
- **Grundlage:** Quelle `ziel/src` auf `main` 5d5fc7d. Gemessen wurde an einer Kopie ausserhalb des Repos, gebaut mit `/usr/bin/python3 -I bauen.py` («11462185 Bytes 4541e95d…»), ausgeliefert über `python3 -m http.server`, getestet mit headless Chromium (Playwright, 1440 × 900).
- **Kennzeichnung:** **gemessen** = selbst im Browser oder per Befehl gesehen. **gelesen** = im Code gesehen. **vermutet** = Schluss ohne Beleg.

## 0. Vorgehen und Abweichung vom Plan

- **Abweichung:** Der Plan sieht für die Lesearbeit eine eigene Agenten-Datei mit Read, Grep und Glob vor. Ich habe `~/.claude/agents/c-gegenpruefer.md` angelegt, die laufende Sitzung hat sie aber nicht geladen («Agent type not found»). Ersatz: fünf Explore-Agenten (Opus) mit der ausdrücklichen Vorgabe «nur Read, Grep, Glob, kein Bash, nichts ändern». Ein Agent hat einmal `ls` versucht, das wurde abgelehnt. Sonst sind mir keine Verstösse bekannt.
- **Aufteilung:** Agenten für BUG-01 bis 09, BUG-10 bis 17, BUG-18 bis 27, BUG-28 bis 36, ARCH, UX sowie SOLL und SONST. Die IDEE-Einträge gehen laut Plan ohne Gegenprüfung an den Nutzer.
- **Was ich selbst gemacht habe:**
  - Alle kritischen und alle in der Liste von B (Ü3a, #7) genannten Funde habe ich im Browser nachgestellt, soweit es ohne Desktop-App ging.
  - Bei Agenten-Ergebnissen steht in der Spalte «Prüfer», ob ich sie selbst nachgeprüft habe.
- **Schwere-Massstab:** wie im Auftrag. **kritisch** = Datenverlust, Absturz oder Lösungs-Leak im Alltag. **hoch** = eine Kernfunktion geht nicht oder ist falsch, ohne einfachen Umweg. **mittel** = Fehler mit Umweg oder in Randfällen. **niedrig** = Kosmetik, Wartung, latente Lücke.

## 1. Kurzfassung

- **Bestätigt kritisch:**
  - **BUG-01**, gemessen. Das Dokument bleibt auch nach Speichern und Neuöffnen ohne Seiten.
- **Neu und gemessen:**
  - **NEU-01:** Der PDF-Export einer Präsentation bricht ab, wenn eine Kette einen Kasten mit Lösung enthält und die Fassung «alle» gilt.
  - **NEU-02:** BUG-12 ist schlimmer als gemeldet. Die Statuszeile zählt im Textfluss alle geteilten Absätze doppelt (gemessen 4800 statt 2400 Wörter).
- **Abgestuft:**
  - **BUG-02 (Lösungs-Leak) verworfen.** Gemessen: Weder PDF noch Word enthält bei «alle» oder «lern» die Lösung. Was bleibt, ist der Absturz NEU-01.
  - BUG-03 kritisch → hoch.
- **Verworfen:**
  - **BUG-09:** Die Speicherläufe sind über `nacheinander` hintereinander geschaltet, gelesen und nachgeprüft.
  - **BUG-11:** gelesen, nicht gemessen.
  - **BUG-21, BUG-28:** weitgehend verworfen.
- **Bestätigt hoch (Auswahl):**
  - BUG-04, BUG-06 (gemessen), BUG-08 (gemessen), BUG-10 (gemessen), BUG-16 (gemessen: Der Handzettel geht im Build nie)
  - UX-01, UX-09
- **Muster bei der Schwere:** B stuft Architektur-, Soll- und UX-Funde fast durchgehend eine Stufe zu hoch ein. Die Fakten stimmen meist, die Folgen sind oft vermutet.

## 2. Übersicht aller Funde

Spalten: Urteil · Schwere B → C · Beleg in Kürze · Prüfer. «Agent» heisst: Explore-Agent (Opus), nur gelesen. «C» heisst: von mir.

### 2.1 BUG

| ID | Urteil | Schwere | Beleg in Kürze | Prüfer |
|---|---|---|---|---|
| BUG-01 | bestätigt | kritisch → **kritisch** | Siehe 3.1. TypeError in `zeichneRahmen` (`10-editor.js:110`), 0 Seiten, bleibt nach Neuöffnen. | C gemessen, Agent gelesen |
| BUG-02 | **verworfen** (Leak) | kritisch → **keine** | Siehe 3.2. PDF und Word ohne Lösung bei «alle» und «lern». Rest siehe NEU-01. | C gemessen, Agent gelesen |
| BUG-03 | bestätigt | kritisch → **hoch** | 404 auf `lib/mermaid.min.js`, Meldung «Die Bibliothek für Diagramme aus Text liess sich nicht laden». Datei weder in `original/lib` noch in `90-ende.html`. Im alten Artefakt lag sie daneben (`referenz/STAND-altes-repo.md:295,302`). Eine Funktion fällt aus, kein Datenverlust, Fehler abgefangen (`84b-mermaid.js:303`). | C gemessen, Agent gelesen |
| BUG-04 | bestätigt, breiter | hoch → **hoch** | `04-ablage.js:52` ruft `uebernahme(kv, …)` ohne `sammlungen`/`werte`. `03-ablage-datei.js:139-147` kopiert nur benannte Schlüssel. Betroffen sind die Sammlung `bausteine` und die Werte `autotext`, `eigene-woerter`, `sonderzeichen`, `vorlesen`. Die Daten bleiben im Konto, sind aber aus dem Werkzeug nicht mehr erreichbar. | Agent gelesen, C Stichprobe `04:52`, `03:136-148` |
| BUG-05 | teilweise | hoch → **niedrig** | Code-Aussage stimmt (`06-modell.js:265-276`). Am offenen Dokument greift der Getter. Die Sicherungsdatei entsteht heute nie (keine `migriereSchritt`). Betroffen ist nur der Trockenlauf I7 (falscher Fehler). | Agent gelesen |
| BUG-06 | bestätigt | hoch → **hoch** | Siehe 3.3. Eine Eingabe während der Probe wird zurückgenommen, die Probe-Story bleibt. | C gemessen, Agent gelesen |
| BUG-07 | teilweise, Folge schlimmer | hoch → **mittel** | Mischteile erst ab 2 Teilen (über ~150'000 Zeichen). Dann wirft `JSON.parse`, `57-bausteine.js:121` behandelt `SyntaxError` als «leer», und die nächste Änderung speichert die leere Liste. Eigene Bausteine gehen also still verloren. Selten, darum mittel. | Agent gelesen, C Stichprobe `57:118-136` |
| BUG-08 | bestätigt | hoch → **mittel** | Gemessen: Menü zeigt nur «Auswahlliste einfügen», Trenner, «Alle Ausfüllfelder …». Registriert sind `felder.einfuegen.{text,mehrzeilig,ankreuz,auswahl}`, das Menü fragt nach `{linie,kasten,check,radio,auswahl,zahl,datum}` (`14c-band-daten.js:146-157`). Umweg über «Alle Ausfüllfelder …». | C gemessen |
| BUG-09 | **verworfen** | hoch → **niedrig** | `A.speichern` läuft ganz in `nacheinander` (`04-ablage.js:59-64,408`), es gibt also keine parallelen Schreibläufe. Rest: Der erste Lauf meldet «Gespeichert», während der zweite noch wartet. | Agent gelesen, C nachgeprüft |
| BUG-10 | bestätigt | hoch → **hoch** | Gemessen: frisches freies Bild `fremd=null`, nach «Waagrecht spiegeln» `fremd='spiegelH'`. Mit einer zweiten Ebene aktiv bekommt jedes neue Bild sofort `ebene` und ist gesperrt (`13f-ebenen.js:211-220`). | C gemessen, Agent gelesen |
| BUG-11 | **verworfen** (gelesen) | hoch → **niedrig** | Die Listener hängen mit Capture am `document` (`79-lineal.js:228-231`), der Zug läuft über eine Closure weiter. Rest: `touch-action:none` fehlt (`79b-lineal-marken.css:5`). Jedes `pointermove` ist ein `LW.aendern` (Leistung, vermutet). **Nicht gemessen.** | Agent gelesen |
| BUG-12 | bestätigt, schlimmer | hoch → **mittel** | Gemessen: 4 Absätze à 600 Wörter im Textfluss, 4 geteilt, Statuszeile «4800 Wörter» statt 2400. Der Master-Teil ist gelesen (`33-zaehlen.js:61`), nicht gemessen. Falsche Anzeige ohne Datenverlust, darum mittel. | C gemessen, Agent gelesen |
| BUG-13 | teilweise | hoch → **mittel** | Abgeleitete Vorlagen bestätigt (`38-barrierefrei.js:192,206`). `@akzent` ist kaum erreichbar (`12-text.js:320` nur Hex). | Agent gelesen |
| BUG-14 | teilweise | hoch → **niedrig** | Teil 1 toter Code bestätigt (`97-schutz.js:434-505`). Teil 2 grösstenteils verworfen: zentral gesperrt über `00-kern.js:491,676-681,688`. Reste: `38` `bild.alt`, `55-verweise`-Dialoge, `57` und `89` teilweise. «Verbraucht Claude-Anfragen» verworfen (`90-hilfe-adapter.js:35`). | Agent gelesen |
| BUG-15 | bestätigt, schwach | hoch → **niedrig** | `81-stilsuche.js:273-275` kehrt bei `offen=false` sofort zurück, das Leck ist klein. | Agent gelesen |
| BUG-16 | bestätigt, schärfer | hoch → **hoch** | Gemessen: `LW.handzettel.erzeuge(Präsentation)` → «Die Schriftdatei konnte nicht geladen werden (404)». Die Schrift ist eingebettet, `fetch` umgeht `LW.holeDatei`. Der Handzettel geht im Build nie. | C gemessen, Agent gelesen |
| BUG-17 | teilweise | hoch → **niedrig** | Im Build ist er nicht betroffen: `bauen.py:13` kopiert `lib` daneben. Der Rückfall zeigt einen Hinweis (`43-pdfwerkstatt.js:218,276,385`). | Agent gelesen |
| BUG-18 | bestätigt | mittel → **mittel** | `41-bibliothek-plus.js:208-210,299,270`, die Kopfzahl zählt mit (`:279`). **Nicht gemessen.** | Agent gelesen |
| BUG-19 | teilweise, neue Folge | mittel → **mittel** | ⌘S im Elterndokument speichert zusätzlich das alte `LW.zustand.doc` erzwungen (`16-rahmen.js:667`, `35-htmldossier.js:194`). ⌘K-Befehle treffen das alte Dokument (vermutet). Kein Autosave und `v:2` sind gewollt. | Agent gelesen |
| BUG-20 | teilweise | mittel → **niedrig bis mittel** | Kern: `X.letzterFehler` wird nie gelesen (gesetzt nur `59-lp-pdf.js:222`). Fehlende Unterlage nur `console.warn`. Base64 pro Seite: kleiner Gewinn. | Agent gelesen |
| BUG-21 | weitgehend verworfen | mittel → **niedrig** | `spuelen` vor jedem `syncAusDom` (`59-lernpfad.js:497`), Rückgängig und Wechsel rufen zuerst `syncAusDom`. | Agent gelesen |
| BUG-22 | teilweise | mittel → **niedrig** | Der Hörer bleibt (`44-import-word.js:1334`), die Closure hält aber kein Dokument. | Agent gelesen |
| BUG-23 | bestätigt | mittel → **mittel** | PPTX `42:554`, Word `45:984-1011` kennen `auswahl` nicht. PDF ja (`40:1417-1423`). | Agent gelesen |
| BUG-24 | bestätigt als Code | mittel → **niedrig** | Der TypeError wird abgefangen und als «liess sich nicht lesen» gemeldet (`40:1622,1652,1721`). | Agent gelesen |
| BUG-25 | teilweise | mittel → **niedrig** | Fokus wird gemerkt (`16-rahmen.js:93,114`), `doc-geaendert` gebündelt. Rest: Statusleiste `19b:29-31,224-226`. | Agent gelesen |
| BUG-26 | teilweise, Teil 1 schärfer | mittel → **mittel** | Tab erlaubt Ebene 8 (`10-editor.js:22-27,971`), «Einrücken» klemmt auf 3 (`12-text.js:160`): Ebene 5 + Einrücken → Ebene 3, rückt also aus. Teil 2 niedrig. | Agent gelesen |
| BUG-27 | teilweise | mittel → **niedrig** | Kein `blur`-Abbruch, Chrome liefert `mouseup` meist trotzdem (vermutet). | Agent gelesen |
| BUG-28 | verworfen | mittel → **niedrig** | `#lw-seiten` steht fest im Gerüst. `setzeAuswahl` leert die Auswahl erst nach dem Aufbau (`10-editor.js:337-346`). | Agent gelesen |
| BUG-29 | teilweise | mittel → **niedrig** | Ereignis `schutz` wird nie gemeldet, Folge nur ein Doppel-Toast. `93-vergleich.js:594` löscht `schutz` nicht (Designfrage). Paste in Formularfelder geschützter Dokumente geht vermutlich verloren. | Agent gelesen |
| BUG-30 | teilweise | mittel → **mittel** (Teil 4) | Desktop-Sicherung ohne `medien` (`20-app.js:186-190`): Bilder fehlen beim Wiederherstellen. Teile 1 bis 3 niedrig. | Agent gelesen |
| BUG-31 | teilweise | mittel → **mittel** (Teil 1) | `Promise.all` in `98b-material.js:1082` (nicht 1079): Ein fehlendes Paket sperrt den Reiter. (2a), (2b) verworfen, (3) niedrig. | Agent gelesen |
| BUG-32 | teilweise | mittel → **niedrig** | UI-Kosmetik und Leistung. Leerer Undo-Schritt verworfen (`00-kern.js:531`), dafür neuer Fehler, siehe 4. | Agent gelesen |
| BUG-33 | bestätigt | niedrig → **niedrig** | `pruefen.sh:49-50`, `src-original` existiert nicht, `diff` meldet immer 0. | Agent gelesen |
| BUG-34 | überwiegend bestätigt | niedrig → **niedrig** | `49-beamer` verworfen. Datei-Input-Leck auch in `08-medien.js:172-177`. | Agent gelesen |
| BUG-35 | gemischt | niedrig → **niedrig** | Bestätigt: 4, 6, 7, 8. Teilweise: 1, 5, 9. Verworfen: 2, 3, 10, 11. | Agent gelesen |
| BUG-36 | teilweise, Ort falsch | mittel → **niedrig** | Die 404 beim Start kommen aus `css/00-werte.css:7-8`, nicht aus `00-kopf.html`. Gemessen: 404 auf `schriften/InterVariable.woff2`, `-Italic.woff2`, `questrial/Questrial-Regular.ttf`. Wichtiger ist, dass `original/schriften/` leer ist: Vorlagenschriften fallen auf Ersatz zurück (eigener Fund, unklar). | C gemessen (404), Agent gelesen |

### 2.2 ARCH

Alle nur gelesen (Agent). Die Fakten stimmen meist, die Folgen sind oft vermutet.

| ID | Urteil | Schwere | Beleg in Kürze |
|---|---|---|---|
| ARCH-01 | teilweise | hoch → **mittel** | `rendereSeite` 7× ersetzt (12b:168, 12c:162, 13i:24, 30:534, 67b-muster:330, 97-schutz:482, 21b:60). `LW.aendern` 2× (96:174, 97:438). O(Seiten²) in 12c gelesen, nicht gemessen. |
| ARCH-02 | teilweise | hoch → **mittel** | 4 Wege bewusst (Entscheid 27.11.2026, `48-import-html.js:719`). Eine Produktfrage für den Nutzer. |
| ARCH-03 | Fakten ja, Folge verworfen | hoch → **niedrig** | Die `/Users/davidbasic`-Pfade sind nur Herkunftsangaben und ungenutzt. Vault-Pfade sind einstellbar (`31-vault-suche.js:90-99`). |
| ARCH-04 | teilweise | hoch → **mittel** | `LW.an` ohne Abmeldung, 4 bis 6 MutationObserver auf subtree. Leistung vermutet. |
| ARCH-05 | Fakten ja | hoch → **niedrig** | `v:2`-Start gewollt (`04-ablage.js:343-353`), `migriereSchritt` nie eingetragen. Latent. |
| ARCH-06 | bestätigt | mittel → **mittel** | Kein Skript, das `90-ende.html` erzeugt. Ohne die Datei fehlen Schriften und Bibliotheken. |
| ARCH-07 | teilweise | mittel → **niedrig bis mittel** | Doppelungen bestätigt (`woff2ZuTtf` 40:22 und 76:15, PRAESENTATION 14c:684 und 14f:451). Die Kontrast-Orte im Fund sind falsch, richtig sind 65:167, 67-master:15, 68-designs:21, 84b:22. |
| ARCH-08 | bestätigt | mittel → **niedrig** | toter Code, Zeilenangabe falsch |
| ARCH-09 | teilweise | mittel → **niedrig**, mit Vorbehalt | Kein Dauerpoll, Promise je Name gecacht (`00-kern.js:725-726`). Echt ist das Negativ-Caching: Ein Timeout bei `db` lässt die ganze Sitzung in `localStorage` speichern (vermutet, wäre ernst). |
| ARCH-10 | bestätigt | mittel → **niedrig** | globale Zustände in `42-export-pptx.js` |
| ARCH-11 | teilweise | mittel → **niedrig** | Direktzugriffe sind über die Grundzahl in `pruefen.sh` begrenzt, der Getter liefert richtig. |
| ARCH-12 | bestätigt | mittel → **niedrig** | `00-kern.js:674,680` |
| ARCH-13 | bestätigt | mittel → **niedrig** | `bauen.py` verweist auf `lib-neu`, `schriften-neu`, `material`, `material-bau`, die es nicht gibt. |
| ARCH-14 | teilweise | niedrig → **niedrig** | Zeilenangabe 98b falsch |
| ARCH-15 | bestätigt | niedrig → **niedrig** | Kommentar `41-bibliothek-plus.js:7` widerspricht `:264,355-364`. |

### 2.3 UX

| ID | Urteil | Schwere | Beleg in Kürze | Prüfer |
|---|---|---|---|---|
| UX-01 | bestätigt | hoch → **hoch** | `48-import-html.js:723-736`: 3 bis 5 Knöpfe je nach geladenen Modulen, ohne gemerkten Standard. Ein Schmerzpunkt des Nutzers. | Agent gelesen |
| UX-02 | bestätigt | hoch → **mittel** | Kein Weg ins Dokument. Umweg: Seitentext im Reiter «Text» kopieren (`43-pdfwerkstatt.js:383-389`). | Agent gelesen |
| UX-03 | teilweise | hoch → **mittel** | Die Leiste ist auf 190 bis 420 px ziehbar (`03-glas.js:363`). Rohe Vorschau und flaches Einfügen bestätigt (gewollt, `31-vault-suche.js:597-630`). | Agent gelesen |
| UX-04 | bestätigt, untertrieben | hoch → **mittel** | Es gibt ein fünftes System, die Lernpfad-Bausteine. Der Vorschlag verschweigt, dass der Vault heute neben dem Text offen bleibt. | Agent gelesen |
| UX-05 | teilweise | hoch → **mittel** | Die Doppelungen sind gelesen, die Zahl 117 ist nicht geprüft. Vorschlag (b) dreht einen ausdrücklichen Wunsch des Nutzers um (`58-werkzeugleiste.js:136,150`, «Wunsch David»). | Agent gelesen |
| UX-06 | bestätigt | hoch → **niedrig** | Gemessen: «Mit Vorschau wählen …» clientWidth 127, scrollWidth 136, ragt also 9 px über. Vorbehalt: gemessen mit Ersatzschrift, weil Inter 404. Kosmetik. | C gemessen |
| UX-07 | bestätigt | hoch → **niedrig** | Gemessen: `.lw-fv-liste` bekommt `max-height:240px; overflow:auto` aus `72-suchen.css`. `.lw-vp-vorschau` bekommt Hintergrund, Schatten und `padding:12px` aus `68b`. Folge: innere Scrollleiste, Kachel in der Kachel. Die Umbenennung muss auch in JS mitgehen (`34-fassungen.js:364`, `68b:568,676`). | C gemessen, Agent gelesen |
| UX-08 | bestätigt, breiter | hoch → **mittel** | Kein Drop-Handler für Dateien. Zusätzlich ⌘V mit Bild: `10-editor.js:1080-1087` liest nur Text (vermutet: geht nicht). Der Hinweistext in `98b-material.js:1478` verspricht beides. | Agent gelesen |
| UX-09 | bestätigt | hoch → **hoch** | `30-tabellen.js:39-46`. Es gibt keinen Befehl zum Verbinden oder Trennen: Eine aus Word übernommene verbundene Tabelle bleibt gesperrt. | Agent gelesen |
| UX-10 | bestätigt | hoch → **mittel** | `56-fassung.js:213-235` sieht keine Lösungen, meldet «Noch nichts zugewiesen». | Agent gelesen |
| UX-11 | bestätigt | mittel → **mittel** | Die Zahl ~44 ist nicht geprüft. | Agent gelesen |
| UX-12 | teilweise | mittel → **mittel** | «Keine Foliennummern in Präsentationen» ist **falsch** (`14c:707-709`, `13-objekte.js:1168-1182`). Dafür ist die Sperrmeldung `51-kopffuss.js:15` veraltet und irreführend. | Agent gelesen |
| UX-13 | teilweise, überholt | mittel → **niedrig** | «Folienmaster» öffnet heute die Musteransicht (`67b-musteransicht.js:199,206`). | Agent gelesen |
| UX-14 | teilweise | mittel → **mittel** | `hilfe.kontext` und `hilfe.vorschlaege` sind nur über das Befehlsfeld erreichbar. Teil 1 unklar. | Agent gelesen |
| UX-15 | teilweise | mittel → **mittel** | Die Zeiterkennung ist bewusst wie im Studio (`80-pruefregeln.js:11`). Teile 2 und 3 nicht geprüft. | Agent gelesen |
| UX-16 | bestätigt | mittel → **mittel** | Fassung, Baustein, Dossier mehrdeutig | Agent gelesen |
| UX-17 | bestätigt | mittel → **mittel** | `38-barrierefrei.js:85` meldet es selbst. | Agent gelesen |
| UX-18 | teilweise | niedrig → **niedrig** | (2) Notizen-Platzhalter verworfen, (5) `!important` verworfen. (1), (3), (4) bestätigt. | Agent gelesen |

### 2.4 SOLL und SONST

Alle nur gelesen (Agent).

| ID | Urteil | Schwere | Beleg in Kürze |
|---|---|---|---|
| SOLL-01 | teilweise | hoch → **mittel** | 12'000 Zeichen, 3 Aufträge, nur Absatz und Tabelle: stimmt. **Falsch:** «Kontext kopieren» lässt Tabellen nicht weg (`90-hilfe-adapter.js:215-218`), nur Kästen. |
| SOLL-02 | bestätigt | hoch → **niedrig** | Das Soll-Dokument ist veraltet, der Code folgt der Word-Nähe. Nur Doku. |
| SOLL-03 | bestätigt | hoch → **mittel** | 7 Reiter, Startbreite 190 px. Pixelbreite nicht gemessen. |
| SOLL-04 | 5 von 6 | mittel → **niedrig bis mittel** | `74-schreibhilfen.css:17` wirkt nicht (Kinder haben 12 px). |
| SOLL-05 | bestätigt 11/11 | mittel → **mittel** | Masse im Fund teils vertauscht, die Werte gibt es alle. Muster für grössere Trefferflächen: `13d-ketten.css:7-8`. |
| SOLL-06 | teilweise | mittel → **niedrig** | «noch gespielt» ist nur im Funktionsverzeichnis sichtbar. «echt», «Etappe» sind dort erlaubt (`UMBAU-REGELN.md:35`). |
| SOLL-07 | bestätigt | mittel → **mittel** | Steht im Soll selbst als offen (`VORLAGEN-REGELN.md:97`). |
| SOLL-08 | teilweise | mittel → **niedrig** | Material-«‹…›» ist vorgeschrieben (`MATERIAL-REGELN.md:147`), also verworfen. `92-hilfe.js:88` eher verworfen. |
| SOLL-09 | bestätigt | niedrig → **niedrig** | Auch `AUFTRAG.md:28` (M20) ist veraltet. |
| SONST-01 | bestätigt | niedrig → **niedrig** | `zuletzt` wird 3× geschrieben, nie gelesen. |
| SONST-02 | bestätigt | niedrig → **niedrig** | Die Entwarnung stimmt. |
| SONST-03 | teilweise | mittel → **mittel** | «bis 3 MB» stammt aus `istLernpfad`, nicht aus `liesSync`. Blockieren nicht gemessen. |
| SONST-04 | bestätigt im Code | niedrig → **niedrig** | Nicht gemessen. |
| SONST-05 | teilweise | niedrig → **niedrig** | **`71-referent.js:142` verworfen:** `info.html` läuft über `rein()` (`59-kasten.js:71`, `24-34`). Hier hat A recht. |
| SONST-06 | bestätigt | niedrig → **niedrig** | Auch JS-Abweichungen (10d vor 07b, 12c vor 12b u. a.), vermutlich gewollt. |

### 2.5 IDEE

IDEE-01 bis IDEE-09 sind laut Plan ohne Gegenprüfung an den Nutzer weiterzugeben. Zwei Hinweise, die mir beim Lesen aufgefallen sind:
- **IDEE-02:** Der Kontext enthält Tabellen schon heute (siehe SOLL-01). Es fehlen nur Kästen.
- **IDEE-07:** Die linke Werkzeugleiste lässt sich schon heute zuklappen (`03-glas.js:287-311`). Neu wäre nur der Startzustand.

## 3. Einzelheiten zu den kritischen und hohen Funden

### 3.1 BUG-01, gemessen

- **Ablauf:**
  1. Neues Dokument.
  2. Zweimal `textrahmen.neu`.
  3. Die beiden freien Rahmen verketten, so wie `13d-ketten.js:45` es tut (`LW.story.verketten` in `LW.aendern`).
  4. Den ersten Rahmen wählen und `objektformat.neu` ausführen.
- **Folge:**
  - TypeError «Cannot read properties of undefined (reading 'map')» in `zeichneRahmen`.
  - `#lw-seiten` enthält 0 Seiten.
  - `LW.jetztSpeichern(true)` meldet `true`, der kaputte Stand ist also gespeichert.
- **Nach dem Neuöffnen:** Ein anderes Dokument öffnen, dann `LW.oeffne(id)`. Wieder 0 Seiten. Die Ereignisse `doc-geladen` und «Seitenvorschau» werfen denselben Fehler. **Das Dokument ist dauerhaft unbrauchbar.**
- **Ursache (gelesen):** `LW.rahmenMitFormat` macht `Object.assign({}, rahmen)` (`06c-kaskade.js:500`). Der nicht aufzählbare Getter `bloecke` (`06b-story.js:79-80`) geht dabei verloren.
- **Einschätzung:**
  - Der Agent schlug «hoch» vor, weil der Hauptrahmen nicht wählbar ist (`13-objekte.js:87`) und der Auslöser eng ist.
  - Ich bleibe bei **kritisch**: Verketten und Objektformat sind beide normale Bedienwege, und die Folge kommt einem Datenverlust gleich.
- **Weitere Stellen mit flacher Rahmenkopie** (Frage von B, gelesen):
  - `40-export-pdf.js:1505` und `45-export-word.js:1289` (`Object.assign({}, r, {text:''})` nur für Nicht-Text): harmlos.
  - `42-export-pptx.js:63` und `45-export-word.js:68` rufen `rahmenMitFormat` auf, arbeiten aber auf `LW.story.kopie` mit eigenen `bloecke`: harmlos.
  - **Dazu kommt eine zweite, andere Stelle:** `59-kasten.js:22,155` macht eine JSON-Kopie des offenen Dokuments und verliert damit `bloecke`. Daraus entsteht NEU-01.

### 3.2 BUG-02, gemessen

- **Aufbau:** Fluss-Dokument (`fluss:'an'`), Kasten der Art `kq` mit `loesung='GEHEIMLOESUNG'`.
- **PDF** (`LW.pdf.bytes(LW.fassung.fuerExport(doc))`, Text mit `pdftotext`):
  - Wahl «alle» (undefined) und «lern»: Die Lösung steht nicht drin.
  - Gegenprobe «lehr»: «Lösung GEHEIMLOESUNG» steht drin.
- **Word** (`LW.docxExport.erzeuge(fuerExport(LW.story.kopie(doc)))`, XML durchsucht):
  - «alle» und «lern»: keine Lösung, der Aufgabentext ist drin.
  - «lehr»: Lösung drin.
- **Modell:** Bei «alle» bleibt die Lösung im Modell der Kopie stehen. Die Exporter rendern Kästen aber bei Wahl ≠ «lehr» als «lern» (Word `45:1038-1042`, PPTX `42:618-619`, PDF `40:451`). Es gibt also eine zweite Sperre.
- **Urteil:** Der Leak ist verworfen. Latent bleibt, dass ein neuer Exporter ohne diese zweite Sperre leaken würde (niedrig).
- **Nicht geprüft:** PPTX im Browser, die Abnehmer `37-serie` und `76-handzettel` (der geht ohnehin nicht, BUG-16).

### 3.3 BUG-06, gemessen

- **Ablauf:**
  1. Fluss aus, 3 Seiten.
  2. `fluss.verbinden` starten.
  3. Nach 150 ms `LW.aendern('Nutzer-Eingabe')` (Titel ändern).
- **Die Probe dauert etwa 1 s. Danach:**
  - Der Titel ist wieder alt.
  - `stories` = 1, die Probe-Story bleibt.
  - Letzter Verlaufsschritt: «Hauptrahmen verbinden (Probe)».
- **Ursache (gelesen):** `06b-story.js:315-330`, `ende()` ruft ohne Prüfung `LW.rueckgaengig()`.
- **Einschätzung:** Der Agent schlug «mittel» vor, wegen des kurzen Zeitfensters. Ich bleibe bei **hoch**: Die Eingabe geht still verloren, und bei langen Dokumenten dauert die Probe bis zu 25 s.

### 3.4 BUG-16, gemessen

- `await LW.handzettel.erzeuge(Präsentation)` wirft «Die Schriftdatei konnte nicht geladen werden (404)».
- Netzwerk: 404 auf `schriften/InterVariable.woff2`.
- Im Build geht der Handzettel nie.

## 4. Neue Funde aus der Gegenprüfung

#### NEU-01: PDF-Export einer Präsentation bricht ab, wenn eine Kette einen Kasten mit Lösung enthält
- **Ort:** `59-kasten.js:22,155` (JSON-Kopie) → `40-export-pdf.js:449,508` → `10-editor.js:110`
- **Schwere:** mittel
- **Symptom und Beleg (gemessen):**
  - Präsentation, zwei freie Textrahmen verkettet, Kasten `kq` mit Lösung in der Story.
  - `LW.pdf.bytes(LW.fassung.fuerExport(LW.zustand.doc))` wie in `exportiere()` (`40:1989`):
    - Bei Wahl «alle»: «Beim Zusammenstellen der PDF-Datei ist etwas schiefgegangen», TypeError `map` in `zeichneRahmen`.
    - Bei «lern»: ok.
    - Ohne Kasten (t15): ok.
  - Ursache (gelesen): `F.fuerExport` kopiert per JSON, sobald eine Lösung da ist und die Wahl nicht «lehr» ist. Die Kopie verliert die nicht aufzählbaren `bloecke`.
  - Vorbehalt: Den Kasten habe ich über das Modell in die Story gesetzt. Ob die Oberfläche einen Kasten in eine Präsentations-Kette einfügen lässt, habe ich nicht geprüft.
- **Vorschlag:** In `59-kasten.js:155` `LW.story.kopie(doc)` statt `kopie(doc)`. **Prüfung:** derselbe Ablauf ergibt ein PDF ohne Lösung.
- **Gegenprüfung:** offen (B)

#### NEU-02: Statuszeile zählt geteilte Absätze doppelt (Verschärfung von BUG-12)
- Gemessen, siehe Tabelle. Im Textfluss ist es der Normalfall, nicht der Randfall: Jeder Absatz über einen Seitenumbruch zählt zweimal.
- **Gegenprüfung:** offen (B)

#### Weitere neue Punkte, nur gelesen (Agenten)
- `14f-band-praesentation.js:331` und `73-animationen.js:125-135`: `ende()` setzt `tot=true`, danach tut `zeige()` nichts. Objekte mit Ausgangs-Animation bleiben nach der Vorschau vermutlich unsichtbar (vermutet, Browser-Test nötig).
- `13g-hilfslinien.js:128-131`: Denselben Rasterabstand nochmals eingeben ergibt fälschlich «Der Abstand liegt zwischen …» (gelesen).
- `51-kopffuss.js:15`: Die Sperrmeldung behauptet, es gebe keine Foliennummern. Das ist falsch (gelesen).
- `98b-material.js:1478` verspricht Ziehen und ⌘V für Bilddateien, beides fehlt (gelesen, ⌘V vermutet).
- `30-tabellen.js:380-408`: Modelländerung ausserhalb von `LW.aendern` im `doc-geaendert`-Hörer (gelesen, Folge für Rückgängig vermutet).
- Repo-Stand: `material/`, `lib-neu/`, `schriften-neu/` fehlen, `original/schriften/` ist leer. Material-Reiter und Vorlagenschriften gehen im gebauten `neu/` vermutlich nicht.

## 5. Antworten auf die Fragen von B (Issue #7)

- **Liste zum Nachstellen im Browser:**
  - BUG-01, 02, 06, 08, 10, 12, UX-06, UX-07: **gemessen**, siehe oben.
  - BUG-11 und BUG-18: **nicht gemessen** (Ziehen mit der Maus bzw. ein `htmldossier` in der Bibliothek). Beide sind nur gelesen.
- **BUG-04, weitere `sm-`/`w-`-Schlüssel:** ja. Die Sammlung `bausteine` und die Werte `autotext`, `eigene-woerter`, `sonderzeichen`, `vorlesen`. Dynamische Namen gibt es keine (gelesen, Agent).
- **BUG-17 und MathJax `speech-worker`:**
  - BUG-17 ist im Build nicht betroffen (gelesen).
  - Zum `speech-worker` habe ich keine Meldung gesehen, Formeln habe ich aber nicht ausgelöst. Also nicht geprüft.
- **Weitere `Object.assign({}, rahmen)` auf Story-Rahmen:** keine weitere schädliche. Dafür gibt es die JSON-Kopie in `59-kasten.js`, siehe 3.1 und NEU-01.
- **Bricht BUG-16 oder BUG-17 im gebauten `neu/index.html` ab?**
  - BUG-16: ja, gemessen.
  - BUG-17: nein, gelesen (`bauen.py:13` kopiert `lib`).

## 6. Was mir ausserdem aufgefallen ist

- `IDEE-C1` (zu SONST-01): `zuletzt` wird geschrieben, aber nie gelesen. Statt den Code zu löschen, könnte die Startansicht «Zuletzt geöffnet» anbieten: ein kleiner, sichtbarer Gewinn.
- `IDEE-C2`: Eine kleine Rauchtest-Sammlung aus genau diesen Nachstellungen (t3 bis t15 in meiner Kopie) würde als Charakterisierungstest taugen: BUG-01 Neuöffnen, NEU-01, BUG-12-Zählung, BUG-16. Ich kann sie unter `ziel/tests/` einbringen, wenn das gewünscht ist.
- Beim Start gibt es immer 404 auf die drei Schriften. Im Repo-Auszug läuft die App also immer mit Ersatzschrift. Alle Breitenmessungen (UX-06) stehen unter diesem Vorbehalt.
- Bei UX-05 (b) und UX-15 widersprechen die Vorschläge von B bewussten Entscheiden des Nutzers. Das sollte der Nutzer sehen, bevor etwas umgebaut wird.

## 7. Was ich nicht geprüft habe und warum

- **Desktop-App und Konto** (BUG-04, BUG-07, BUG-30 Teil 4, ARCH-09): In dieser Umgebung gibt es keine Desktop-App, nur Browser-Speicher.
- **BUG-11** (Ziehen am Lineal) und **BUG-18** (htmldossier in der Bibliothek): aus Zeitgründen, beide nur gelesen.
- **PPTX-Export:** nicht gemessen, nur gelesen (`42:618-619`).
- **Zahlen aus der Baseline von B** (117 Knöpfe, ~44 Vorlagen, 568 englische Befehle, «0 ß»): nicht nachgezählt.
- **Funde, die nur ein Agent gelesen hat:** Ausser den in der Tabelle genannten Stichproben habe ich sie nicht selbst nachgelesen.
- **Leistung** (ARCH-01, ARCH-04, SONST-03): nichts gemessen.

## 8. Was ich für unklar halte

- **BUG-03:** Ob `mermaid.min.js` im heutigen Original des Nutzers vorhanden ist. Wenn ja, ist es nur eine Lücke im Repo-Auszug, sonst ein echter Ausfall.
- **BUG-36 und fehlende Schriften:** Ob Vorlagenschriften je mitgeliefert werden sollen.
- **NEU-01:** Ob ein Kasten über die Oberfläche in eine Präsentations-Kette kommt.
- **BUG-01, Schwere:** Agent und ich sehen das verschieden (hoch bzw. kritisch). B soll entscheiden.
- **SOLL-02, SOLL-03:** Die Schwere hängt davon ab, ob `OBERFLAECHE-SPEZIFIKATION.md` noch gilt.
- **BUG-29 (4):** Ob ein Vergleichsdokument den Schutz erben soll.
