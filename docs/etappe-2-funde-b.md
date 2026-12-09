# Etappe 2, Welle 1: Funde Orchestrator B (#6 Bugs, #7 Architektur & Wartbarkeit, #17 Soll-Ist & UX/UI)

Stand: 9.12.2026 | Branch: `gemini/etappe-2-funde-b` (ab `claude/quirky-cannon-tbkewm`, Stand `f598412`) | Prüfer: Orchestrator B (Gemini / Antigravity)

## Methodik, Abdeckung und Eigenprüfung

- **Gesamtcheck über alle Quelldateien:** Alle **153 JS-Dateien** (`ziel/src/js/`), alle **81 CSS-Dateien** (`ziel/src/css/`), alle **5 HTML-Teile** (`ziel/src/rest/`), `ziel/bauen.py`, `ziel/pruefen.sh`, `ziel/src/REIHENFOLGE.json` sowie alle **5 Soll-Dokumente** (`ziel/soll/`) und `docs/antworten-nutzer.md` wurden über 8 parallele, strikt lesende Subagenten (`EnableWriteTools: false`) in Modulgruppen aufgeteilt geprüft:
  - Batches 1–5 (**#6 Bugs & #7 Architektur**): `KE+AB+MO+Build` (20 JS + Build/Gerüst), `ED+OB` (35 JS), `BA+OF+DB+VD` (38 JS), `IE+LP` (23 JS), `PR+SP+HI+PF+GR+UE+MA` (37 JS; `86-sprache-lib.js` und `87-sprache-daten.js` nur Kopf/Struktur).
  - Batches 6–8 (**#17 Soll-Ist & UX/UI**): `UI/CSS/Soll` (81 CSS + Oberfläche/Wörterliste), `Import/Nachbearbeitbarkeit/Zusammenspiel` (12 Einfügewege + Editierbarkeit), `Vault/Claude-Konnektor/Lehrer-Workflow`.
- **Nachprüfung durch Orchestrator B (Leitung):** Alle Befunde mit Schwere `kritisch` und `hoch` sowie kritische Querschnittsfragen wurden von B selbst direkt im Quelltext bzw. per projektweitem Skript-Scan über alle 153 JS-Dateien nachgeprüft (**gelesen (B)** / **gemessen (B)**). Dabei wurden zwei vorläufige Subagenten-Funde bereits vor Abgabe verworfen (`papierkorb` ist in `14-band.js:311` definiert; `LW.story.anteil` in `06b-story.js:64` liefert Übersatz bereits mit). Befunde ohne direkte Zweitlektüre durch B sind als **gelesen (Subagent)** markiert.
- **Bekannte globale Symbole berücksichtigt:** `LW`, `einfuegenHtml`, `window.claude` sowie die Bibliotheks-Globale aus `docs/etappe-1-baseline.md` Abschnitt 8 wurden nicht als «undefiniert» gemeldet. Fremdcode in `ziel/original/lib/` wurde nicht geprüft.
- **Pfade:** Alle Ortsangaben unter `src/`, `soll/`, `bauen.py`, `pruefen.sh` sind relativ zu `ziel/`.

### Übersicht nach Kategorien

| Kategorie | kritisch | hoch | mittel | niedrig | Gesamt |
|---|---|---|---|---|---|
| `BUG-` (#6) | 3 | 14 | 16 | 3 | 36 |
| `ARCH-` (#7) | 0 | 5 | 8 | 2 | 15 |
| `UX-` (#17) | 0 | 10 | 7 | 1 | 18 |
| `SOLL-` (#17) | 0 | 3 | 5 | 1 | 9 |
| `SONST-` | 0 | 0 | 1 | 5 | 6 |
| `IDEE-` | 0 | 0 | 5 | 4 | 9 |
| **Gesamt** | **3** | **32** | **42** | **16** | **93** |

---

## 1. Bugs (`BUG-`, Prüfer #6)

### Kritisch

#### BUG-01 — Absturz beim Rendern verketteter Textrahmen mit Objektformat
- **Ort:** `src/js/13i-objektformate.js:24-32`, `src/js/06c-kaskade.js:498-505`, `src/js/06b-story.js:77-80`, `src/js/10-editor.js:110`
- **Schwere:** `kritisch`
- **Symptom und Beleg:** **gelesen (B).** Der `E.rendereSeite`-Wrapper in `13i-objektformate.js:28` ersetzt Rahmen mit `r.objektformat` durch `LW.rahmenMitFormat(doc, r)`. Dort erzeugt `06c-kaskade.js:500` mit `Object.assign({}, rahmen)` eine flache Kopie, die nicht-aufzählbare Eigenschaften verwirft. Bei verketteten Textrahmen (inkl. Haupttext im Textfluss) ist `rahmen.bloecke` jedoch ein nicht-aufzählbarer Getter (`06b-story.js:79`: `enumerable: false`). Dadurch wird `c.bloecke === undefined`, und `10-editor.js:110` (`rahmen.bloecke.map(...)`) wirft einen unbehandelten `TypeError` — das Rendern der Seite (und bei `E.zeichne()` des gesamten Dokuments) bricht ab.
- **Vorschlag:** In `06c-kaskade.js:500` bei Story-Rahmen `bloecke` übernehmen (`if (rahmen.story) c.bloecke = rahmen.bloecke;`) und in `10-editor.js:110` defensiv `LW.rahmenBloecke(rahmen, kontext.doc)` nutzen. **Prüfung:** Textfluss einschalten, Objektformat auf Hauptrahmen anwenden → Seite rendert fehlerfrei.
- **Gegenprüfung:** offen (C, #9)

#### BUG-02 — Lösungs-Leak in Schülerfassung bei Kasten-Blöcken im Textfluss
- **Ort:** `src/js/59-kasten.js:132-141`
- **Schwere:** `kritisch`
- **Symptom und Beleg:** **gelesen (B).** `ohneLoesung(doc)` und `hatLoesung(doc)` iterieren nur über `(s.rahmen || [])` und direkt über `(r.bloecke || [])`, statt `LW.rahmenBloecke(r, doc)` oder `doc.stories` zu prüfen. Bei Dokumenten mit Textfluss (`doc.fluss === 'an'`, Standard für neue Dokumente), deren Blöcke in `doc.stories[id].bloecke` liegen, bleiben Kasten-Lösungen (`b.loesung`) beim Export der Lernendenfassung stehen (Lösungs-Leak!) und `LW.fassung.hat(doc)` erkennt sie nicht.
- **Vorschlag:** In `ohneLoesung` und `hatLoesung` zusätzlich alle `doc.stories[id].bloecke` (bzw. `LW.dossier.jederBlockAlle`) durchlaufen. **Prüfung:** Fluss-Dokument mit Kasten + Lösung als Lernendenfassung exportieren → Lösung darf nicht enthalten sein, `LW.fassung.hat(doc)` liefert `true`.
- **Gegenprüfung:** offen (C, #9)

#### BUG-03 — Mermaid-Bibliothek `lib/mermaid.min.js` fehlt vollständig (Funktion bricht reproduzierbar ab)
- **Ort:** `src/js/84b-mermaid.js:2,298`
- **Schwere:** `kritisch`
- **Symptom und Beleg:** **gelesen (B) / gemessen (Baseline Abschnitt 8).** `84b-mermaid.js:298` lädt `LW.ladeSkript('lib/mermaid.min.js')`. Die Datei existiert weder in `ziel/original/lib/` noch in `src/rest/90-ende.html` (404). Die Funktion «Diagramm aus Text» (Mermaid) schlägt im Betrieb immer mit Ladefehler fehl.
- **Vorschlag:** `mermaid.min.js` in `ziel/original/lib/` (und Build) bereitstellen oder das Modul bis zur Bereitstellung in der UI klar als nicht verfügbar kennzeichnen. **Prüfung:** «Diagramm aus Text» öffnen, Diagramm rendern → 0 Netzwerkfehler, Vorschau erscheint.
- **Gegenprüfung:** offen (C, #9)

---

### Hoch

#### BUG-04 — Datenverlust bei Konto→Datei-Übernahme: Sammlungen und Einstellungen werden nie kopiert
- **Ort:** `src/js/04-ablage.js:52`, `src/js/03-ablage-datei.js:96-101,139-147,158-194`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B) / gemessen (B).** `04-ablage.js:52` ruft `LW.ablageDatei.uebernahme(kv, { fortschritt: ... })` ohne `opt.sammlungen` und `opt.werte` auf. `03-ablage-datei.js:96-98,139-147` kopiert Sammlungen und Werte aber nur, wenn deren Namen explizit übergeben werden, und schreibt danach `_uebernommen.json` (`:184`), wodurch künftige Starts die Übernahme überspringen. Projektweiter Scan (gemessen B): Betroffen sind mindestens die Sammlung `'bausteine'` (`57-bausteine.js:125`) und der Wert `'vorlesen'` (`95-vorlesen.js:38`). Beim Wechsel auf Datei-Ablage verschwinden alle eigenen Bausteine und Vorlese-Einstellungen.
- **Vorschlag:** Alle genutzten `sm-*`- und `w-*`-Schlüssel zentral deklarieren und in `04-ablage.js:52` übergeben. **Prüfung:** Übernahme mit gespeicherter Sammlung `'bausteine'` und Wert `'vorlesen'` testen → nach Wechsel in Datei-Ablage vollständig vorhanden.
- **Gegenprüfung:** offen (C, #9)

#### BUG-05 — `LW.medienIds` ignoriert `doc.stories`: fehlende Bilder in Sicherungen und Fehlalarm bei Invariante I7
- **Ort:** `src/js/06-modell.js:265-276`, `src/js/04-ablage.js:541-544`, `src/js/06d-migrationen.js:112`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** `LW.medienIds(doc)` durchläuft `doc.seiten[].rahmen[].bloecke`, `doc.master.elemente` und `doc.lernpfad.medien`, aber **nicht** `doc.stories`. Bei im JSON gespeicherten Story-Dokumenten fehlt `r.bloecke`: (1) `A.sicherungAlsDatei` (`04-ablage.js:541-544`) lädt Roh-JSON ohne `LW.migriere` → alle Bilder in Stories fehlen in exportierten Sicherungsdateien. (2) Migrations-Invariante I7 (`06d-migrationen.js:112`) schlägt bei jedem v3-Dokument mit Bildern in einer Story fälschlich fehl.
- **Vorschlag:** In `06-modell.js:265-276` zusätzlich alle `doc.stories[id].bloecke` nach `b.medienId` durchsuchen. **Prüfung:** `LW.medienIds(JSON.parse(JSON.stringify(storyDocMitBild)))` enthält die Bild-ID; I7 besteht.
- **Gegenprüfung:** offen (C, #9)

#### BUG-06 — `probeVerbinden` mutiert Live-Dokument asynchron und ruft blind `LW.rueckgaengig()` auf
- **Ort:** `src/js/06b-story.js:315-330`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** `probeVerbinden` ändert das offene Dokument über `LW.aendern('Hauptrahmen verbinden (Probe)', ...)`, pollt per `setTimeout` bis zu 25 Sekunden (`:326`) und ruft dann blind `LW.rueckgaengig()` und `LW.verlaufVorVerwerfen()` auf (`:319`). Währenddessen ist der Editor nicht gesperrt: Tippt die Nutzerin, macht `LW.rueckgaengig()` ihre echte Eingabe rückgängig und lässt die Probe stehen; Autosave kann den Probe-Zustand zudem speichern.
- **Vorschlag:** Probe auf unsichtbarer Kopie messen oder Editor + Autosave während der Probe sperren und vor `rueckgaengig()` prüfen, ob der oberste Schritt noch `'Hauptrahmen verbinden (Probe)'` ist. **Prüfung:** Während der Probe tippen → keine Benutzereingabe verloren, kein Probe-Zustand gespeichert.
- **Gegenprüfung:** offen (C, #9)

#### BUG-07 — `A.sammlungSpeichern` überschreibt Teile in-place ohne Generation (Korruptionsrisiko)
- **Ort:** `src/js/04-ablage.js:664-678`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent).** Anders als `A.speichern` (Generationen-Schlüssel) schreibt `A.sammlungSpeichern` direkt über `sm-<name>-t0..tN` (`:669`) und aktualisiert danach den Kopf (`:670`). Bricht das Schreiben mittendrin ab (Quota-/Netzfehler), mischen sich alte und neue Teile — die Sammlung ist dauerhaft korrupt und wirft beim nächsten `JSON.parse`.
- **Vorschlag:** Analog zu `A.speichern` Generationen (`sm-<name>-g<gen>-t<i>`) verwenden, erst nach Kopf-Update alte Teile löschen. **Prüfung:** Fehler nach Teil 0 simulieren → alter Stand bleibt lesbar.
- **Gegenprüfung:** offen (C, #9)

#### BUG-08 — Band-Menü «Ausfüllfelder» verliert 6 von 7 Einträgen wegen falscher Befehls-IDs
- **Ort:** `src/js/14c-band-daten.js:145-161` vs. `src/js/36-felder.js:7-8,235-237`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** `menuFelder()` in `14c-band-daten.js:146-154` filtert auf 7 Befehls-IDs (`linie`, `kasten`, `check`, `radio`, `auswahl`, `zahl`, `datum`). `36-felder.js:7,235-237` registriert aber nur 4 Befehle: `felder.einfuegen.text`, `mehrzeilig`, `ankreuz`, `auswahl`. Folge: 6 von 7 Einträgen verschwinden still, die echten Feldtypen `text`, `mehrzeilig`, `ankreuz` fehlen im Menüband komplett, und `felder.einfuegen.auswahl` trägt die falsche Beschriftung «Auswahlliste einfügen» statt «Auswahlfeld (Radio)».
- **Vorschlag:** `menuFelder()` an `ARTEN`/`KURZ` aus `36-felder.js` angleichen. **Prüfung:** Im Reiter «Einfügen» das Menü «Ausfüllfelder ▾» öffnen → alle 4 Feldarten sichtbar und funktional.
- **Gegenprüfung:** offen (C, #9)

#### BUG-09 — `jetztSpeichern()` erlaubt parallele `A.speichern`-Läufe und lässt Status auf «Speichert …» hängen
- **Ort:** `src/js/16-rahmen.js:563-590`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** Zeile 568 (`if (!ungespeichert && !erzwingen) return speichertGerade || Promise.resolve(true);`) verhindert einen zweiten parallelen `A.speichern`-Lauf nur bei `ungespeichert === false`. Trifft während eines laufenden Speicherns eine neue Änderung ein (`ungespeichert = true`) und wird `jetztSpeichern()` ausgelöst (`⌘S`, Timer, `visibilitychange`), starten zwei konkurrierende Schreibläufe. Ausserdem bleibt die Statusanzeige nach Ende des ersten Laufs (`:576`) auf `'Speichert …'` stehen, solange `ungespeichert === true`.
- **Vorschlag:** Schreibvorgänge strikt serialisieren: bei laufendem `speichertGerade` nur ein Flag `nochmalSpeichern = true` setzen und den Folgelauf nach Abschluss starten. **Prüfung:** Verzögertes `A.speichern` + Änderung + `⌘S` → maximal 1 gleichzeitiger Schreiblauf, Status wechselt sauber auf «Gespeichert».
- **Gegenprüfung:** offen (C, #9)

#### BUG-10 — `60-bilder.js`: Veraltete Positivliste sperrt alle Bildwerkzeuge bei Rahmenstil, Umfluss, Ebene, Gruppe oder Anker
- **Ort:** `src/js/60-bilder.js:11-12,16-17,43,654,684`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** `RAHMEN_BEKANNT` (`:11`) enthält weder `stil`, `einpassen`, `bildlage` (`13c`), `umfluss`, `umflussAbstand` (`13e`), `ebene`, `verborgen` (`13f`), `gruppe`, `gesperrt`, `spiegelH`, `spiegelV` (`13-objekte`), `anker` (`13i-anker`), `objektformat` (`13i-objektformate`) noch `name`. Sobald ein freies Bild eines dieser Kernmerkmale trägt, stuft `B.fremd()` es als «fremdes Bild» ein: Zuschneiden, Ersetzen, Drehen, Originalverhältnis, Alternativtext, «In den Text setzen», Rechtsklick- und Doppelklick-Menü werden stumm blockiert.
- **Vorschlag:** Statt brüchiger Positivliste gezielt auf bekannte Modul-Zusatzfelder (`diagramm`, `formel`, `schaubild`, `mermaid`, `symbol`) prüfen. **Prüfung:** Freies Bild mit Textumfluss oder Rahmenstil versehen → Zuschneiden, Rechtsklick und Doppelklick funktionieren weiterhin.
- **Gegenprüfung:** offen (C, #9)

#### BUG-11 — `79-lineal.js`: Einzugsmarke reisst beim Ziehen mitten im Zug ab
- **Ort:** `src/js/79-lineal.js:142-143,195,246,362`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** Während `pointermove` ruft `bewege()` in `:195` `LW.fuehreAus('vorlage.einzug', ...)` auf. Das meldet `doc-geaendert`, worauf `:362` `plane()` → `zeichne()` startet. `zeichne()` leert in `:246` `leiste.textContent = ''` und entfernt damit den aktiv gezogenen `griff` (mit aktivem `setPointerCapture`) aus dem DOM — der Zug bricht ab bzw. springt über `pointercancel` auf `startWerte` zurück.
- **Vorschlag:** In `zeichne()` abbrechen (oder nur Positionen bestehender Griffe updaten), solange `ziehAktiv !== null`. **Prüfung:** Einzugsmarke im Lineal ziehen → flüssige Bewegung ohne Abbruch/Rücksprung.
- **Gegenprüfung:** offen (C, #9)

#### BUG-12 — `33-zaehlen.js`: Falsche Wortzählung bei Textfluss (doppelt) und Master-Rahmen (mitgezählt)
- **Ort:** `src/js/33-zaehlen.js:61`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** `zaehleSeite` selektiert `.lw-rahmen > p.lw-b, .lw-rahmen td, .lw-rahmen th, .lw-rahmen:not(.lw-master) .lw-form-text`. (1) Bei über zwei Rahmen geteilten Absätzen (`10d-fluss.js:280`) enthält `.lw-fortsetzung` denselben kompletten Absatztext nochmals → jeder umbrochene Absatz wird doppelt gezählt. (2) `.lw-rahmen > p.lw-b`, `td`, `th` schliessen `.lw-master` nicht aus → Master-Text wird auf jeder Seite mitgezählt.
- **Vorschlag:** Selektor auf `.lw-rahmen:not(.lw-master) > p.lw-b:not(.lw-fortsetzung), .lw-rahmen:not(.lw-master) td, .lw-rahmen:not(.lw-master) th, .lw-rahmen:not(.lw-master) .lw-form-text` korrigieren. **Prüfung:** Dokument mit geteiltem Absatz + Master-Text zählen → korrekte Wortzahl.
- **Gegenprüfung:** offen (C, #9)

#### BUG-13 — `38-barrierefrei.js`: Kontrast- und Schriftgrössenprüfung versagt bei Farbrollen (`@akzent`) und abgeleiteten Vorlagen
- **Ort:** `src/js/38-barrierefrei.js:192,206,212,232`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** `B.pruefe(doc)` liest `vorl[b.vorlage]` direkt statt über `LW.vorlageWerte(doc, b.vorlage)` und übergibt `v.farbe` unaufgelöst an `B.kontrast()`. Da `rgb()` nur `#RGB`/`#RRGGBB` versteht, liefert `B.kontrast()` für `@rolle`/`~ton`-Farben `null` (Kontrastprüfung fällt aus); bei abgeleiteten Vorlagen (`v.basis`) sind geerbte `groesse`/`farbe` `undefined` und werden übersprungen.
- **Vorschlag:** `LW.vorlageWerte(doc, b.vorlage)` und `LW.farbe(doc, v.farbe, '#2C100E')` verwenden. **Prüfung:** Helle `@akzent`-Vorlage und abgeleitete 7-pt-Vorlage prüfen → beide werden gemeldet.
- **Gegenprüfung:** offen (C, #9)

#### BUG-14 — 14 Module ignorieren `LW.gesperrt()` (Dokumentschutz) und `97-schutz.js` enthält 70 Zeilen toten Brücken-Code
- **Ort:** `src/js/97-schutz.js:434-505` (tot); fehlendes `LW.gesperrt()` in `36-felder.js:11-16`, `38-barrierefrei.js:353-355`, `51-kopffuss.js:12-19`, `52-fussnoten.js:11-18`, `53-verzeichnis.js:17-24`, `55-verweise.js:11-16`, `56-fassung.js:16-27`, `57-bausteine.js:12-17`, `70-notizen.js:105`, `83-grafik.js:20-28,154`, `88-sprache.js:207`, `89-sprache-rechtschreibung.js:103-107,319`, `92-hilfe.js:13`, `98-wellen.js:24,270-275`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B für `97-schutz.js`; Subagenten für die 14 Module).** (1) `97-schutz.js:434-505` schaltet seine Überschreibungen nur ein, wenn `typeof LW.gesperrt !== 'function'`. Da `00-kern.js:303` `LW.gesperrt` definiert, läuft der gesamte 70-zeilige Block nie. (2) Gleichzeitig prüfen 14 Fachmodule nur `modus !== 'bearbeiten' || doc.nurLesen`, nicht `LW.gesperrt()`. In geschützten Dokumenten öffnen sich Dialoge (z. B. Fussnoten, Verweise, Rechtschreibung, Claude-Hilfen — verbraucht dort sogar Claude-Anfragen!), lassen Eingaben zu und verwerfen sie erst still beim Übernehmen.
- **Vorschlag:** Toten Brückenblock `97-schutz.js:434-505` entfernen und einen zentralen Helfer `LW.bearbeitbarGrund(opt)` (inkl. `LW.gesperrt()`) in allen 14 Modulen nutzen. **Prüfung:** Geschütztes Dokument öffnen → alle 14 Funktionen sind gesperrt und nennen den Schutzgrund.
- **Gegenprüfung:** offen (C, #9)

#### BUG-15 — `81-stilsuche.js`: Dauerhafter Memory- und Listener-Leak bei jedem Öffnen des Dialogs
- **Ort:** `src/js/81-stilsuche.js:274`, `src/js/00-kern.js:12`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** `stilsuche.zeigen` registriert bei jedem Öffnen neu `LW.an('doc-geaendert', beiAenderung)` (`:274`). Da `LW.an` keine Abmeldung besitzt, bleibt jeder geschlossene Dialog-DOM samt Closure dauerhaft im Speicher und läuft bei jedem Tastendruck (`doc-geaendert`) mit.
- **Vorschlag:** `LW.an` eine Abmeldefunktion zurückgeben lassen (siehe `ARCH-04`) und in `beimSchliessen` abmelden (oder einen einzelnen Modul-Listener nutzen). **Prüfung:** Stilsuche 10× öffnen/schliessen → Listener-Zahl bleibt konstant.
- **Gegenprüfung:** offen (C, #9)

#### BUG-16 — `76-handzettel.js` lädt Schrift per `fetch` statt `LW.holeDatei` (Handzettel-Export bricht im Einzeldatei-Build ab)
- **Ort:** `src/js/76-handzettel.js:155` vs. `src/js/40-export-pdf.js:164,1783`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** `schriftTtf` ruft `fetch('schriften/InterVariable.woff2')` auf, statt `LW.pdf.schrift` (`40-export-pdf.js:1783`, das dort ausdrücklich für Handzettel exportiert wird) bzw. `LW.holeDatei` zu nutzen. Im Einzeldatei-/Artifact-Build ohne `schriften/`-Ordner (wie im Repo) liefert `fetch` 404 und bricht den gesamten Handzettel-Export ab.
- **Vorschlag:** `LW.pdf.schrift` direkt nutzen und die 135 Zeilen duplizierten WOFF2-Code in `76-handzettel.js:15-149` entfernen. **Prüfung:** Handzettel-Export im gebauten `neu/index.html` ohne `schriften/`-Ordner ausführen.
- **Gegenprüfung:** offen (C, #9)

#### BUG-17 — `43-pdfwerkstatt-renderer.js`: `import()` ohne `LW.holeDatei` schlägt im Einzeldatei-/Artifact-Build fehl
- **Ort:** `src/js/43-pdfwerkstatt-renderer.js:19-20`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** `R.verfuegbar()` lädt `lib/pdfjs-pdf.min.js` per `import(abs(URL_PDFJS))` und setzt `workerSrc` relativ zu `window.location.href`. Ohne nebenliegende `lib/`-Dateien (oder bei restriktiver Artifact-CSP) fällt die PDF-Werkstatt still auf den Modus ohne Seitenvorschau und ohne Textsuche zurück.
- **Vorschlag:** Klärung, ob `pdf.js` immer neben `index.html` liegt oder per Blob-URL geladen wird; bei Ausfall klaren Nutzerhinweis statt stillem Rückfall zeigen. **Prüfung:** PDF-Werkstatt in isolierter Einzeldatei öffnen und PDF laden.
- **Gegenprüfung:** offen (C, #9)

---

### Mittel

#### BUG-18 — `41-bibliothek-plus.js`: HTML-Dossiers («Original 1:1») verschwinden spurlos bei Gruppierung nach «Art»
- **Ort:** `src/js/41-bibliothek-plus.js:169,208-211,270,299`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (B).** `gruppiere()` filtert bei `gruppe === 'art'` nur auf `'dokument'` und `'praesentation'` (`:209`). Alle Einträge mit `art === 'htmldossier'` verschwinden komplett aus der Bibliothek (obwohl der Zähler sie mitzählt); auch im Art-Filter (`:299`) fehlen sie, und im Papierkorb (`:270`) werden sie fälschlich als «Dokument» beschriftet.
- **Vorschlag:** `['htmldossier', 'Original-Dossiers']` und einen Fallback «Weitere» ergänzen. **Prüfung:** `htmldossier` anlegen, nach «Art» gruppieren → bleibt sichtbar.
- **Gegenprüfung:** offen (C, #9)

#### BUG-19 — `35-htmldossier.js`: Separater Speicherweg lässt `LW.zustand.doc` veraltet, kein Auto-Save, CapsLock bricht `⌘S`
- **Ort:** `src/js/35-htmldossier.js:71,150-154,194-200`, `src/js/16-rahmen.js:283`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) `16-rahmen.js:283` überspringt `setzeDoc` für `htmldossier`, sodass `LW.zustand.doc` still auf dem *vorherigen* Dokument stehen bleibt. (2) Kein Auto-Save/Undo (Änderungen nur im `iframe`-DOM bis zum manuellen Speichern). (3) `e.key === 's'` (`:194,200`) scheitert bei aktivem CapsLock. (4) Erzeugt `v: 2` statt `LW.MODELL_V` (`:71`).
- **Vorschlag:** `e.key.toLowerCase() === 's'`, `LW.MODELL_V` nutzen, Auto-Save-Debounce im `iframe` ergänzen und `LW.zustand.doc` sauber führen oder nullen. **Prüfung:** Dossier bearbeiten, mit CapsLock `⌘S` drücken, Tab neu laden.
- **Gegenprüfung:** offen (C, #9)

#### BUG-20 — `59-lp-pdf.js` + `40-export-pdf.js`: Schriften pro Seite neu kodiert & Rasterfehler still verschluckt
- **Ort:** `src/js/59-lp-pdf.js:206-222`, `src/js/40-export-pdf.js:1682`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** `40-export-pdf.js:1682` ruft `LW.lpPdf.einbetten(pdf, [m], extra)` pro Seite einzeln auf. Dadurch überschreibt `59-lp-pdf.js:206-222` bei jeder Seite `extra.raster = new Map()`, kodiert Schriften bei 66 Seiten 66× neu als Base64 und überschreibt `X.letzterFehler` pro Seite — und `40-export-pdf.js` wertet `X.letzterFehler` nie aus (fehlgeschlagene Unterlagen fehlen still im PDF).
- **Vorschlag:** `einbetten` einmalig vor der Seitenschleife für alle Seiten aufrufen und `X.letzterFehler` im Export-Bericht melden. **Prüfung:** Lernpfad-PDF mit defektem Asset exportieren → Warnung erscheint, Export deutlich schneller.
- **Gegenprüfung:** offen (C, #9)

#### BUG-21 — `59-lernpfad.js`: Debounced Sync kann aus abgehängtem DOM veralteten Text zurückschreiben
- **Ort:** `src/js/59-lernpfad.js:256-262,369-378`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** `spuelen()` iteriert nach 400 ms Debounce über `wartend` und ruft `sync(t, null)` auf, ohne `t.isConnected` zu prüfen. Bei Undo oder Seitenwechsel innerhalb von 400 ms kann veralteter Text ins Modell zurückgeschrieben werden.
- **Vorschlag:** `if (!t.isConnected) return;` prüfen und vor Seitenwechsel/Neurender sauber spülen/leeren.
- **Gegenprüfung:** offen (C, #9)

#### BUG-22 — `44-import-word.js`: Memory-Leak durch nicht abgemeldeten `fluss-fertig`-Listener
- **Ort:** `src/js/44-import-word.js:1334`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** `flussAbwarten` registriert bei jedem Word-Import mit Textfeldern/freien Bildern `LW.an('fluss-fertig', ...)` ohne Abmeldung — die Closure samt Dokumentreferenzen bleibt dauerhaft im Speicher.
- **Vorschlag:** Über neue `LW.an`-Abmeldefunktion (`ARCH-04`) nach Abschluss/Timeout abmelden.
- **Gegenprüfung:** offen (C, #9)

#### BUG-23 — `42-export-pptx.js` & `45-export-word.js`: Radio-Felder (`art: 'auswahl'`) als Textfeld exportiert
- **Ort:** `src/js/42-export-pptx.js:554`, `src/js/45-export-word.js:981-1012`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Beide Exporter kennen nur `ankreuz` und `mehrzeilig`; `auswahl` (Radio-Felder, z. B. aus `36-felder.js` / `49-lp-frei.js`) fällt in den Textfeld-Zweig (Schreiblinie bzw. `FORMTEXT`).
- **Vorschlag:** `b.art === 'auswahl'` explizit abbilden (z. B. `○`-Auswahlfeld).
- **Gegenprüfung:** offen (C, #9)

#### BUG-24 — `40-export-pdf.js`: Null-Dereferenzierung im SVG-Raster-Fallback bei fehlender `viewBox`
- **Ort:** `src/js/40-export-pdf.js:943,1617`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Fehlt einem SVG `viewBox` und Grösse, bleibt `mod.vb === null`. Zeile 1617 berechnet ohne Null-Prüfung `mod.vb[3] / mod.vb[2]` → `TypeError`, Bild wird als «kaputt» statt gerastert markiert.
- **Vorschlag:** Fallback auf Rahmenverhältnis `hPt / Math.max(1, bPt)`.
- **Gegenprüfung:** offen (C, #9)

#### BUG-25 — `16-rahmen.js` & `19b-statusleiste.js`: DOM-Neuaufbau bei jedem Tastendruck zerstört Fokus und Menüs
- **Ort:** `src/js/16-rahmen.js:90-118,592-598`, `src/js/19b-statusleiste.js:29-76,211-226`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) `16-rahmen.js:597` ruft bei jedem `doc-geaendert` `zeichnePfad()` auf, leert `#lw-pfad` und baut alle Knöpfe neu — selbst wenn Titel/Seite unverändert sind. (2) `19b-statusleiste.js:224-226` baut bei jedem `doc-geaendert` und `auswahl` alle Ansichtsknöpfe per `ansichtBox.textContent = ''` neu, wodurch Tastaturfokus auf einem Statusleisten-Knopf verloren geht.
- **Vorschlag:** `zeichnePfad()` nur bei Titeländerung (sonst `zeichnePfadSeite()`); Statusleisten-Knöpfe nur bei Wechsel von `doc.art` neu bauen, sonst nur Attribute updaten.
- **Gegenprüfung:** offen (C, #9)

#### BUG-26 — `12-text.js` & `12c-nummerierung.js`: Listenebenen auf 3 geklemmt & fehlendes Folge-Seiten-Update
- **Ort:** `src/js/12-text.js:160`, `src/js/12c-nummerierung.js:219,259-264`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) `12c` unterstützt 9 Ebenen (`0..8`), `12-text.js:160` und `12c-nummerierung.js:219` klemmen jedoch hart auf Ebene 3 (`Math.min(3, ...)`). (2) `aendereAuswahl` (`:259-264`) meldet nur `{ seiten: [a.seitenId] }`, sodass Nummernänderungen auf Seite 1 die sichtbaren `data-nr`-Werte auf Seite 2+ nicht aktualisieren.
- **Vorschlag:** Gemeinsame `LW.maxListenEbene(doc, liste)` nutzen und `LW.nummerierungDom` bei `doc-geaendert` über alle Seiten nachführen.
- **Gegenprüfung:** offen (C, #9)

#### BUG-27 — `13-objekte.js`, `13g-hilfslinien.js`, `58-werkzeugleiste.js`: Hängende Drag-Listener bei Fensterwechsel (`window.blur`)
- **Ort:** `src/js/13-objekte.js:629-698`, `src/js/13g-hilfslinien.js:261-263`, `src/js/58-werkzeugleiste.js:387`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** `mousemove`/`mouseup`-Listener auf `document`/`window` werden nicht bei `window.blur` oder Ansichts-/Dokumentwechsel entfernt — bei `⌘Tab` mitten im Ziehen klebt das Objekt am Zeiger (Listener-Leak).
- **Vorschlag:** Abbruch-Handler analog `58c-zeichenwerkzeuge.js:349-351` an `window.blur`, `doc-geladen`, `ansicht`, `modus` hängen.
- **Gegenprüfung:** offen (C, #9)

#### BUG-28 — `10-editor.js`: Fehlende Null-/Range-Prüfungen bei Auswahl und mehrzeiligem Paste
- **Ort:** `src/js/10-editor.js:315,1098`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) `punktAus` (`:315`) greift ohne Null-Check auf `seitenBehaelter().querySelector(...)` zu. (2) `beiEinfuegen` (`:1098`) ruft nach `E.syncAusDom()` `getSelection().getRangeAt(0)` ohne Prüfung auf `rangeCount > 0` auf (`IndexSizeError`).
- **Vorschlag:** Null-Check auf `seitenBehaelter()` und `sel && sel.rangeCount` ergänzen.
- **Gegenprüfung:** offen (C, #9)

#### BUG-29 — `96-kommentare.js` & `93-vergleich.js`: Verwaistes `'schutz'`-Event, ungesicherter `paste`-Handler, vererbte Sperre beim Vergleich
- **Ort:** `src/js/96-kommentare.js:242-276,391,790`, `src/js/93-vergleich.js:594`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) `96-kommentare.js:790` hört auf `'schutz'`, das nirgends gemeldet wird — offene Kommentar-Entwürfe bleiben bei Schutzaktivierung stehen. (2) `paste`-Listener (`:242`) prüft nicht `rEl.isContentEditable` und fängt `⌘V` auch in gesperrten Rahmen ab. (3) Scheitert `ok2` (`:391`), verschiebt `LW.rueckgaengig()` eine verwaiste Kommentar-Markierung in den Wiederholen-Stapel. (4) `93-vergleich.js:594` löscht beim Erzeugen eines Vergleichsdokuments `nurLesen`, vergisst aber `delete d.schutz` — das neue Dokument bleibt gesperrt.
- **Vorschlag:** Alle vier Stellen gezielt schliessen (`LW.melde('schutz')` oder Check in `doc-geaendert`, `isContentEditable`-Guard, `LW.verlaufVorVerwerfen()`, `delete d.schutz`).
- **Gegenprüfung:** offen (C, #9)

#### BUG-30 — `00-kern.js`, `01-lib-eingebettet.js`, `04-ablage.js`, `20-app.js`: Rollback-Lücke bei `opt.seiten`, ungefangene Inline-Skriptfehler, falsche Löschreihenfolge, Sicherung ohne Medien
- **Ort:** `src/js/00-kern.js:496-514`, `src/js/01-lib-eingebettet.js:52-62`, `src/js/04-ablage.js:432-467,638-647`, `src/js/20-app.js:186-190`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) `00-kern.js:496-514`: Mutiert `fn(doc)` bei gesetztem `opt.seiten` eine nicht gelistete Seite, greifen weder Fehler-Rollback noch Undo-Diff. (2) `01-lib-eingebettet.js:52-62`: `try { document.head.appendChild(s) } catch` fängt keine Laufzeit-/Syntaxfehler in `<script>`, das Promise löst trotzdem auf und wird dauerhaft gecacht. (3) `04-ablage.js:456-464,638-647`: `A.loeschen` und `medienFreigeben` löschen Daten *vor* dem Index-Update (Geistereinträge bei Abbruch). (4) `20-app.js:186-190`: Automatische Desktop-Sicherungen enthalten kein `medien`-Feld (Bilder fehlen beim Wiederherstellen auf anderem Gerät).
- **Vorschlag:** Referenz zuerst löschen; `window.onerror`-Guard in `fuehreAus`; `20-app.js`-Sicherung dokumentieren oder Medien einbeziehen; `opt.seiten`-Vertrag absichern.
- **Gegenprüfung:** offen (C, #9)

#### BUG-31 — `98b-material.js`, `77-aufnahme.js`, `78-schwebe.js`: `Promise.all`-Komplettabbruch, weiterlaufendes Audio, Canvas-Verlust bei Resize
- **Ort:** `src/js/98b-material.js:1079-1082`, `src/js/77-aufnahme.js:186,310,422-429,484`, `src/js/78-schwebe.js:280-284`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) `98b-material.js:1079` lädt alle Pakete eines Reiters via `Promise.all` — ein einziges 404-Paket lässt den ganzen Reiter scheitern. (2) `77-aufnahme.js:186,310` wirft `TypeError`, wenn `localStorage`-Eintrag `'schau'` `null` ist; zudem läuft `<audio>` beim Schliessen des Aufnahme-Dialogs (`:484`) weiter. (3) `78-schwebe.js:280-284` löscht bei jedem `resize` durch Setzen von `c.width`/`c.height` die gesamte Stiftzeichnung.
- **Vorschlag:** `Promise.allSettled` / Paketfehler einzeln abfangen; `(gemerkt('schau', {}) || {})` + `beimSchliessen` pausiert Audio; Canvas vor Resize sichern.
- **Gegenprüfung:** offen (C, #9)

#### BUG-32 — `14g-band-ueberlauf.js`, `14f-band-praesentation.js`, `17b-bereiche.js`, `17d-bereich-auswahl.js`, `13c-rahmenstil.js`, `13g-hilfslinien.js`: UI-Zustandsbugs in Band, Panel & Hilfslinien
- **Ort:** `src/js/14g-band-ueberlauf.js:182-214`, `src/js/14f-band-praesentation.js:328-340`, `src/js/17b-bereiche.js:263-264`, `src/js/17d-bereich-auswahl.js:287-291,385`, `src/js/13c-rahmenstil.js:353-358`, `src/js/13g-hilfslinien.js:125-132,175`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) `14g:196` hängt «Mehr ▾» auch ein, wenn `weg.length === 0` (leeres Menü). (2) `14f:328-340` bricht laufende Animationsvorschau-Timer bei erneutem Klick/Folienwechsel nicht ab. (3) `17b:263` unterdrückt Updates bei Fokus im unteren Bereich ohne `focusout`-Nachzeichnen. (4) `17d:385` setzt `istAktiv = true` fest für `ebene.neu` (ignoriert Schutz/Lernende-Modus). (5) `13c:353` ignoriert Radius-Eingaben bei 4-Werte-Array stumm ohne Hinweis/Disable. (6) `13g:175` zeichnet alle Hilfslinien bei jedem Event zweimal (synchron + rAF); `:128` fehlt Null-Check auf `doc` und erzeugt leeren Undo-Schritt bei gleichem Rasterwert.
- **Vorschlag:** Die sechs lokalen Guards/Cleanups ergänzen.
- **Gegenprüfung:** offen (C, #9)

---

### Niedrig

#### BUG-33 — `pruefen.sh`: Testkopie kopiert `original/` statt `neu/` und `diff src-original` liefert immer 0
- **Ort:** `pruefen.sh:49-50`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (B) / gemessen (Baseline Abschnitt 2).** Zeile 49 kopiert `original/lib` und `original/schriften` statt `neu/lib`, `neu/schriften`, `neu/material` (und `||` ohne Klammerung greift auch bei `mkdir`/`cp`-Fehler). Zeile 50 vergleicht mit dem fehlenden Ordner `src-original` und meldet fälschlich `geänderte Dateien: 0`.
- **Vorschlag:** Bei `$1` aus `neu/` kopieren und `[ -d src-original ]` prüfen; statt festem `/tmp/lw-check.txt` (`:5`) `mktemp` mit `trap rm` nutzen.
- **Gegenprüfung:** offen (C, #9)

#### BUG-34 — Kleinere Ressourcen- und DOM-Leaks (`08-medien.js`, `43-pdfwerkstatt.js`, `49-beamer.js`, `68b-vorlagenpakete.js`, `74-medien.js`, `02-ui.js`)
- **Ort:** `src/js/08-medien.js:6,91-96,150-165`, `src/js/43-pdfwerkstatt.js:186,220-222`, `src/js/49-beamer.js:229-249`, `src/js/68b-vorlagenpakete.js:513-536`, `src/js/74-medien.js:122-131,312-320`, `src/js/02-ui.js:320`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagent).** Unbegrenzte ObjectURLs/Medien-Cache + verwaistes Medium bei fehlgeschlagenem `LW.aendern` (`08-medien.js`); `IntersectionObserver` ohne `disconnect()` + falscher Erfolgs-Toast bei voller Liste (`43-pdfwerkstatt.js`); unbereinigte `dlg`-Referenz (`49-beamer.js`); wachsendes `#lw-vp-mini-css` (`68b-vorlagenpakete.js`); `<input type="file">` bleibt bei Abbruch im `body` (`74-medien.js`); unbehandelte Rejection in asynchronen Dialog-Knöpfen (`02-ui.js:320`).
- **Vorschlag:** Jeweils `disconnect()` / `revokeObjectURL()` / `beimSchliessen` / `cancel`-Handler / Cache per Paket-ID ergänzen.
- **Gegenprüfung:** offen (C, #9)

#### BUG-35 — Kleinere Funktionsfehler in `07b-abschnitte`, `13i-anker`, `19b-statusleiste`, `20-app`, `30-tabellen`, `31-vault-suche`, `34-fassungen`, `40-export-pdf`, `71-referent`, `78-schwebe`, `85-formeln`
- **Ort:** `07b-abschnitte.js:182-186`, `13i-anker.js:248,355-370`, `19b-statusleiste.js:87-91`, `20-app.js:155-164`, `30-tabellen.js:379-409`, `31-vault-suche.js:344-345`, `34-fassungen.js:181`, `40-export-pdf.js:1854,1883`, `71-referent.js:108,274-275`, `78-schwebe.js:117`, `85-formeln.js:39`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagent).** Fehlender Null-Check nach `syncAusDom` (`07b`); verlorenes `verlauf`-Flag im Anker-Planer (`13i`); statisches `'Deutsch (CH)'` in Statusleiste (`19b`); manuelle Toast-Knöpfe ohne `bleibt` (`20-app`); `letzteQuelle` nicht bei `doc-geladen` zurückgesetzt (`30-tabellen`); `V.indexieren` ignoriert abweichenden `opt.vault` bei laufendem Lauf (`31-vault`); abgebrochener Download schliesst Passwort-Dialog (`34-fassungen`); Ankreuzfelder fehlen in Vorab-Verlustwarnung bei Broschüre (`40-export-pdf`); doppeltes Vorschau-Rendern je Animationsschritt & Auto-Schritt-Race (`71-referent`); fehlendes `.catch` bei `LW.oeffne` (`78-schwebe`); englischer MathJax-Rohtext im Fehlerhinweis (`85-formeln`).
- **Vorschlag:** Einzelne lokale Korrekturen (je 1–5 Zeilen) gesammelt im Wartungspaket beheben.
- **Gegenprüfung:** offen (C, #9)

#### BUG-36 — `00-kopf.html` + `01-lib-eingebettet.js`: Statische `@font-face`-Regeln erzeugen 404-Anfragen im Einzeldatei-Betrieb
- **Ort:** `src/rest/00-kopf.html:11-31`, `src/js/01-lib-eingebettet.js:74-96`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (B) / gemessen (Baseline Abschnitt 4).** `00-kopf.html` deklariert 21 `@font-face`-Regeln mit `url("schriften/...")`, obwohl nur 3 Schriften (`InterVariable`, `InterVariable-Italic`, `Questrial`) in `90-ende.html` eingebettet sind — und selbst die eingebetteten Schriften werden vom Browser über die CSS-Regeln zusätzlich als Datei angefragt (2× 404 beim Start, gemessen in Baseline Abschnitt 4).
- **Vorschlag:** Für eingebettete Schriften keine konkurrierende `url("schriften/...")`-Deklaration laden, wenn `LW_LIB_B64`/eingebetteter Block aktiv ist; für übrige 8 Vorlagenschriften klar klären, ob `schriften/` neben `index.html` mitgeliefert wird.
- **Gegenprüfung:** offen (C, #9)

---

## 2. Architektur & Wartbarkeit (`ARCH-`, Prüfer #7)

### Hoch

#### ARCH-01 — Breite, ladereihenfolgeabhängige Monkey-Patch-Ketten + temporäre Direktmutationen von `LW.zustand.doc`
- **Ort:** `src/js/10-editor.js:182` (`E.rendereSeite` 6× ersetzt: `12b-autofit.js:167`, `12c-nummerierung.js:161`, `13i-objektformate.js:24`, `30-tabellen.js:533`, `67b-muster.js:330`, `21b-seitengestalt.js:60`); `LW.aendern` (`96-kommentare.js:173`); `E.syncAusDom` (`12c-nummerierung.js:175`, `59-lernpfad.js:496`, `70-notizen.js:84`); `E.zeichne` (`67b-musteransicht.js:64`); `LW.migriere` (`06b-story.js:394`, `06d-migrationen.js:36`); `LW.ui.menu` (`98-wellen.js:234`); `LW.fassung.*` (`59-kasten.js:144`); `LW.docxExport`/`LW.pptx` (`59-lp-export.js:496`); `LW.befehle['befehlsfeld']` (`55-verweise.js:531`)
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B & Subagenten).** Über 15 Kernfunktionen werden nachträglich per Monkey-Patch überschrieben; Reihenfolge und Korrektheit hängen stillschweigend an `REIHENFOLGE.json`. Direkte Folgen sind u. a. `BUG-01` (flache Kopie in `13i-objektformate.js`), O(Seiten²)-Scans (`12c-nummerierung.js:164`), temporäres Mutieren von `doc.master` (`67b-muster.js:334`) und `doc.seiten` (`67b-musteransicht.js:71`) sowie `LW.zustand.modus` (`00-kern.js:679`).
- **Vorschlag:** Explizite Hook-Registries im Kern einführen (`E.beiRendereSeite`, `E.beiSyncAusDom`, `LW.nachAendern`, `LW.fassung.registriereFilter`, `LW.exportVorbereitung`) und `opt.master`/`E.seitenFilter` statt Dokument-Mutation übergeben. **Kosten:** Mittleres, schrittweises Refactoring; drastischer Gewinn an Stabilität und Testbarkeit.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-02 — Vier parallele Dokumentformen für denselben Anwendungsfall (HTML-Lernpfade)
- **Ort:** `src/js/48-import-html.js:723-759`, `src/js/35-htmldossier.js`, `src/js/48-lp-import.js`, `src/js/49-lp-frei.js`, `src/js/59-lernpfad.js`, `src/js/59-lp-*.js`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B & Subagenten).** Für HTML-Lernpfade existieren 4 technisch getrennte Welten (`htmldossier` im iframe, Studio-Lernpfad `doc.lernpfad` mit 28 eigenen Bausteinarten und eigenem PDF/Export-Pfad, «Frei gestalten» mit hunderten freien Rahmen ohne Hauptrahmen, «In Bausteine umwandeln»). Jede neue Funktion (Fassungen, Suchen, Exporte, Schriften, Schutz) muss mehrfach gepflegt werden; `BUG-02`, `BUG-18`, `BUG-19`, `BUG-20` und `UX-01` sind direkte Folgen.
- **Vorschlag:** In Etappe 3 mit dem Nutzer klären, welche der 4 Formen langfristig nötig sind (mindestens 1–2 konsolidieren) und die verbleibenden über gemeinsame Kern-Hooks statt Parallel-Pipelines anbinden.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-03 — Harte, persönliche lokale Pfade im Produktivcode (`/Users/davidbasic/…`, `~/Desktop/BFS/…`, `~/Bau/…`)
- **Ort:** `src/js/80-pruefregeln-daten.js:11`, `src/js/80-pruefregeln-lp.js:21,33`, `src/js/03-ablage-datei.js:9`, `src/js/20-app.js:9`, `src/js/31-vault-suche.js:16-21`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gemessen (B).** Im Produktiv-JS (das in die fertige `index.html` gebaut wird) stehen 3 persönliche `/Users/davidbasic/…`-Pfade (`80-pruefregeln-daten.js:11`, `80-pruefregeln-lp.js:21,33`), 3× `~/Bau/Lernwerkzeug-Artefakt` (`03-ablage-datei.js`, `20-app.js`, `31-vault-suche.js`) und 3 persönliche Vault-Pfade (`~/Desktop/BFS/BFS`, `Didaktik`, `BKU1`). Zudem sind alle drei Desktop-Module laut eigenen Kommentaren in der echten Mac-App ungeprüft.
- **Vorschlag:** `/Users/davidbasic/…` entfernen; Basisordner an einer einzigen konfigurierbaren Stelle definieren; Vault-Ordner über Einstellungen verwaltbar machen.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-04 — Event-System `LW.an` ohne Abmeldung + Observer-Leaks in `03-glas.js` & 4 parallele `MutationObserver` auf `#lw-seiten`
- **Ort:** `src/js/00-kern.js:11-18`, `src/js/03-glas.js:155-158,196,216-217`, `src/js/72-uebergaenge.js:150`, `src/js/73-animationen.js:239`, `src/js/77-aufnahme.js:385`, `src/js/97-schutz.js:416`, `src/js/67b-musteransicht.js:102-103`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagenten).** (1) `LW.an`/`LW.anZuerst` bieten kein `LW.aus` und keine Unsubscribe-Funktion (Ursache von `BUG-15`, `BUG-22`). (2) `03-glas.js` beendet `ResizeObserver`/`MutationObserver` bei `!el.isConnected` nie. (3) Vier Module hängen je einen eigenen `MutationObserver({ subtree: true })` an `#lw-seiten`, sodass jede DOM-Mutation beim Tippen alle vier weckt; `67b-musteransicht.js:102-103` plant bei jedem Klick im Editor `setTimeout(leiste, 0)`, auch wenn die Musteransicht geschlossen ist.
- **Vorschlag:** `LW.an` gibt `abmelden()` zurück; `03-glas.js` trennt Observer sauber; Seiten-Abzeichen über einen einzigen Editor-Hook statt 4 `MutationObserver` ansteuern; in `67b-musteransicht.js` früh `if (!offen) return;`.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-05 — Inkonsistente Migrations-Architektur (`MODELL_V = 3` vs. `v: 2`, `LW.migriereSchritt` ungenutzt & falsch eingehängt)
- **Ort:** `src/js/06-modell.js:5,258,428-451`, `src/js/06b-story.js:394-399`, `src/js/06d-migrationen.js:15-40`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B & Subagent).** `LW.MODELL_V` ist `3`, neue Dokumente starten mit `v: 2`, und `LW.migriereSchritt` wird nirgends aufgerufen. Schlimmer noch: durch die 3-stufige Monkey-Patch-Kette liefe ein künftiger `migriereSchritt` *nach* `S.ansichtAnbringen` und würde beim Schreiben auf das eingefrorene `r.bloecke` crashen.
- **Vorschlag:** Migrations-Pipeline explizit in `06-modell.js` orchestrieren (1. Stufen 1–2 → 2. `LW.MIGRATIONEN` → 3. `S.ansichtAnbringen`), Startversion konsistent klären.
- **Gegenprüfung:** offen (C, #9)

---

### Mittel

#### ARCH-06 — Fehlendes Bauskript `bauen-einbetten.py` für 3,1 MB `src/rest/90-ende.html`
- **Ort:** `src/js/01-lib-eingebettet.js:1`, `src/rest/90-ende.html`, `bauen.py:1-27`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (B).** `90-ende.html` (3,1 MB, 27 % der Gesamtseite) wird als statisches Artefakt mitgeschleppt; das Skript `bauen-einbetten.py` fehlt. Änderungen an `original/lib/` schlagen nicht auf die eingebetteten Bibliotheken durch (Baseline/Karte bestätigen bereits Drift bei `fontkit` und `pdf-lib`).
- **Vorschlag:** `bauen-einbetten.py` ergänzen oder klären, ob `neu/` stets mit `lib/`-Ordner ausgeliefert wird (dann könnte `90-ende.html` entfallen).
- **Gegenprüfung:** offen (C, #9)

#### ARCH-07 — Starke Code-Duplikation in Exportern, Sanitizer, Prüfregeln & Menüband
- **Ort:** `76-handzettel.js:15-149` vs. `40-export-pdf.js:22-156` (135 Z. WOFF2); 4 eigene HTML/CSS-Sanitizer (`35-htmldossier`, `48-lp-import`, `49-lp-frei`, `59-lp-zeichner`); `80-pruefregeln-lp.js:113-472` vs. `80-pruefregeln.js:55-475` (kompletter Regelmotor + Regex dupliziert); `14c-band-daten.js:684-760` (`PRAESENTATION` doppelt und von `14f-band-praesentation.js:690` überschrieben + harte Array-Indizes `DOK[0].gruppen[1]`); `17b-bereiche.js` vs. `17-panel.js`; WCAG-Kontrast 3× kopiert (`61`, `62`, `65`).
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagenten).** Sicherheits- und Regeländerungen müssen an bis zu 4 Stellen nachgezogen werden; Reihenfolgeänderungen im Dokument-Band brechen still das Präsentations-Band.
- **Vorschlag:** Gemeinsame Helfer (`LW.pdf.schrift`, zentraler Sanitizer, `80-pruefregeln-daten.js`-Helfer, ID-basierte Band-Referenzen statt Array-Indizes) einführen und totes `PRAESENTATION`-Array in `14c` streichen.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-08 — Toter Code für entfernte Schiene `#lw-schiene` & überholte Zoomleiste `19-zoomleiste.js`
- **Ort:** `src/js/16-rahmen.js:24-42,676-688,713`, `src/js/03-glas.js:80,361`, `src/js/19-zoomleiste.js:1-116`, `src/css/05-glas.css`, `10-rahmen.css`, `11-kopf.css`, `60-kern.css`, `96b-warmgrau-knoepfe.css`, `99b-kontrast.css`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagenten).** `#lw-schiene` wurde in `20-geruest.html:77` entfernt, läuft aber in JS/CSS weiter. `19-zoomleiste.js` ist durch `19b-statusleiste.js` per CSS ausgeblendet, aktualisiert aber bei 7 Events weiterhin unsichtbares DOM und enthält zugleich die fachfremde Responsive-Zuklapp-Logik (`SCHMAL`).
- **Vorschlag:** Toten `#lw-schiene`-Code entfernen; Responsive-Logik aus `19-zoomleiste.js` nach `17b-bereiche.js`/`03-glas.js` ziehen und `19-zoomleiste.js` abschalten.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-09 — `LW.faehigkeit`: 1,5 s Polling-Bremse ohne `window.claude` & dauerhaftes Negative-Caching
- **Ort:** `src/js/00-kern.js:724-740`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Ohne `window.claude` wartet jeder Fähigkeitsaufruf 15×100 ms = 1,5 s; bei Timeout/Fehler bleibt `Promise<null>` dauerhaft gecacht.
- **Vorschlag:** Einmalige Erkennung von fehlendem `window.claude` teilen; bei Timeout Cache-Eintrag nicht permanent einfrieren.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-10 — Fragile `setTimeout(..., 0)`-Ketten für `Enter` (Folgevorlage) und nicht-reentrante Export-Globals
- **Ort:** `src/js/10-editor.js:981-987,1010` + `src/js/12-text.js:224-232`; `src/js/42-export-pptx.js:18-48`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagenten).** (1) `Enter` koordiniert Überschrift-Rückfall, Folgevorlage und Undo-Schritt über 1–3 verschachtelte `setTimeout(..., 0)`-Takte. (2) `42-export-pptx.js` nutzt 12 modulglobale Arbeitsvariablen (nicht reentrant).
- **Vorschlag:** Synchroner Hook in `beiEingabe`; lokales `ctx`-Objekt in `42-export-pptx.js`.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-11 — Direktzugriffe auf `.bloecke` in ED/OB/Kern trotz Story-Regel + überholter Workaround in `12c-nummerierung.js`
- **Ort:** `00-kern.js:299`, `06-modell.js:90,103,119,270,282,487,505`, `09-feld.js:17,35`, `11-seiten.js:138`, `30-tabellen.js:387,506`, `32-suchen.js:19`, `58-werkzeugleiste.js:399,407`, `60-bilder.js:20,291`, `61-spruenge.js:17,58,254`, `64-symbole.js:74,81`; `12c-nummerierung.js:137-156,179`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagenten).** Trotz Prüfregel NX-03 greifen Basis- und Editor-Module direkt auf `r.bloecke` zu; `abgespalteneNeuMarken()` in `12c-nummerierung.js` ist nach dem Fix in `10-editor.js:480` überflüssig.
- **Vorschlag:** Schrittweise auf `LW.rahmenBloecke(r, doc)` umstellen; Workaround aus `12c` entfernen.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-12 — `LW.befehlAktiv` mutiert globalen `LW.zustand.modus` und liefert bei Fehler `true`
- **Ort:** `src/js/00-kern.js:669-684`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Temporäres Setzen von `LW.zustand.modus = 'lernende'` kann re-entrante Seiteneffekte stören; jeder Fehler in `b.aktiv()` liefert `return true` (gesperrter Befehl wirkt aktiv).
- **Vorschlag:** Modus als Parameter `b.aktiv(modus)` übergeben; bei Fehler loggen und `false` zurückgeben.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-13 — Build-/Prüflücken in `bauen.py` und `pruefen.sh`
- **Ort:** `bauen.py:12-13`, `pruefen.sh:17-46`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** `bauen.py` überschreibt `neu/lib` und `neu/schriften` nicht bei Änderungen in `original/`; `pruefen.sh` prüft nicht, ob alle JS/CSS-Dateien in `REIHENFOLGE.json` stehen.
- **Vorschlag:** Abgleich `src/` gegen `REIHENFOLGE.json` in `pruefen.sh` ergänzen.
- **Gegenprüfung:** offen (C, #9)

---

### Niedrig

#### ARCH-14 — Fragile DOM-/Hook-Kopplungen (`43-pdfwerkstatt.js`, `79-lineal.js`, `15-schau.js`, `98b-material.js`)
- **Ort:** `src/js/43-pdfwerkstatt.js:203` (`button:nth-child(8)`), `src/js/79-lineal.js:363-366` (Init ausserhalb `start`), `src/js/15-schau.js:25,27` (stilles Überschreiben von `ablaufGeber`), `src/js/98b-material.js:206,345,527-531` (unbegrenzter JSON-Cache), `src/js/59-lp-pdf.js:71` (`vorladen()` direkt beim Start)
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagenten).** Einzelne kleine Wartbarkeits- und Lebenszyklus-Mängel (z. B. `nth-child(8)` bricht bei jedem neuen Knopf; `59-lp-pdf.js` startet Schrift-Fetch beim Skriptstart auch ohne Lernpfad).
- **Vorschlag:** `data-aktion`-Selektor, `LW.an('start', ...)`, verzögertes `vorladen()`, Cache-Begrenzung.
- **Gegenprüfung:** offen (C, #9)

#### ARCH-15 — Ungenutzte Symbole / toter Code in Prüfregeln, Kern und Kaskade
- **Ort:** `src/js/80-pruefregeln.js:58,264`, `src/js/80-pruefregeln-lp.js:32,69,126,171,502`, `src/js/00-kern.js:170`, `src/js/06c-kaskade.js:75,370` (doppelte `function kopie`), `src/js/41-bibliothek-plus.js:7` (widersprüchlicher Kommentar)
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagenten).** Ungenutzte Konstanten/Funktionen und eine doppelte Funktionsdeklaration `kopie` im selben Scope (`06c-kaskade.js`).
- **Vorschlag:** Im Aufräumpaket bereinigen.
- **Gegenprüfung:** offen (C, #9)

---

## 3. UX/UI & Bedienbarkeit (`UX-`, Prüfer #17)

> **Hinweis zu Vereinfachungsvorschlägen (`ziel/CLAUDE.md` & `docs/antworten-nutzer.md`):** Jeder Vorschlag nennt ausdrücklich seine **Kosten** an Funktionsumfang, Flexibilität oder Design.

### Hoch

#### UX-01 — 5-Knöpfe-Dialog beim Lernpfad-HTML-Import (Hauptschmerzpunkt «zu viele Buttons»)
- **Ort:** `src/js/48-import-html.js:719-737` (im Zusammenspiel mit `35-htmldossier.js`, `48-lp-import.js`, `49-lp-frei.js`, `59-lernpfad.js`)
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B & Subagent).** Bei jedem Lernpfad-HTML-Import öffnet ein Dialog mit **5 Knöpfen** («Abbrechen», «In Bausteine umwandeln», «Original 1:1», «Bearbeitbar übernehmen», «Frei gestalten») und 4 langen Erklärabsätzen — ohne gemerkten Standard.
- **Vorschlag:** (a) Eine Standard-Übernahmeart (vom Nutzer wählbar + Checkbox «Für weitere Dossiers merken») einführen, sodass künftige Importe mit 1 Klick direkt starten; im Bestätigungs-Toast ein Knopf «Anders übernehmen …» für die übrigen 3 Modi. (b) Im Erst-Dialog nur 2 klare Hauptkarten («Frei gestalten» vs. «Struktur & Zonen behalten») zeigen und «Original 1:1» + «Nur Text/Bausteine» unter «Weitere Übernahmearten» ausklappbar machen.
  - **Prüfkriterium:** Alltags-Import braucht 1 Klick statt 5-Knöpfe-Entscheid; alle 4 Modi bleiben erreichbar.
  - **Kosten:** **Kein Funktionsverlust**; 1 Extraklick nur beim bewussten Abweichen vom Standard.
- **Gegenprüfung:** offen (C, #9)

#### UX-02 — PDF-Werkstatt ohne Brücke ins Lernwerkzeug-Dokument (PDFs sind Sackgasse)
- **Ort:** `src/js/16-rahmen.js:199-209`, `src/js/43-pdfwerkstatt.js:1-14,156-174,383-389`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent).** Die PDF-Werkstatt hat bereits `dok.bild()` (Seitenbilder) und `dok.text()` (Textextraktion), bietet aber **keinen Knopf**, um Text oder Seiten ins Dokument oder in die Bibliothek zu übernehmen. Im Menü «Datei übernehmen» fehlt PDF, und offene PDFs gehen beim Neuladen verloren.
- **Vorschlag:** (a) In der PDF-Werkstatt zwei Brücken-Knöpfe ergänzen: «Text als neues Dokument übernehmen» und «Gewählte Seite(n) als Bild einfügen». (b) «Datei übernehmen» in der Bibliothek zu einem einheitlichen Datei-Eingang (`.docx`, `.pptx`, `.html`, `.pdf`, Projektdatei) per Dateityp-Erkennung vereinen.
  - **Prüfkriterium:** PDF-Text oder -Seite landet in 2 Klicks im Lernwerkzeug-Dokument.
  - **Kosten:** **Kein Verlust** (spart sogar das 4-Punkte-Untermenü in der Bibliothek).
- **Gegenprüfung:** offen (C, #9)

#### UX-03 — Vault-Bausteine im 190-px-Schlitz gequetscht, ohne Markdown-Vorschau und mit Strukturverlust beim Einfügen
- **Ort:** `src/js/31-vault-suche.js:567,597-630,750-807,890-894`, `src/css/31-vaults.css:1-34`, `src/js/10b-zitat-anbindung.js:28-48`, `src/js/00b-zitat-einfuegen.js:35`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) Die gesamte Vault-Suche (Pillen, Suchfeld, Treffer mit 5 Textzeilen, Vorschau, Einfügeknöpfe) steckt in der nur **190 px breiten** rechten Leiste; Aktionsknöpfe erfordern Scrollen. (2) Die Vorschau rendert **kein Markdown**, sondern rohen Text (`white-space: pre-wrap`, inkl. `## `-Hashtags). (3) Beim Einfügen zerstört `mdZuHtml()` + `ERLAUBT` alle Überschriften (`<p><strong>`), Listen (`• `) und Tabellen (` · `) zu Flachtext, und der Undo-Schritt heisst immer `'Zitat einfügen'` (`10b-zitat-anbindung.js:46`).
- **Vorschlag:** (a) Zweistufig wie beim Material-Fenster: kompakte Schnellsuche rechts + Knopf **«Gross öffnen»** für ein 2-spaltiges Vault-Overlay (~900 px) mit gerenderter Markdown-Vorschau, Abschnitts-Navigation und fixierten Aktionsknöpfen. (b) Echten Modell-Importer `V.mdZuBloecken(md)` bauen (Überschriften → `u1`–`u3`, echte Listen, echte Tabellen, Callouts optional als Kasten).
  - **Prüfkriterium:** Formatierte Vorschau + Einfügen ohne Quetschen/Scrollen; eingefügte H2/Liste/Tabelle bleiben echte Editor-Blöcke.
  - **Kosten:** **Kein Verlust** (Flachtext-Einfügen bleibt als Option möglich).
- **Gegenprüfung:** offen (C, #9)

#### UX-04 — Vier getrennte, terminologisch kollidierende «Baustein»-Systeme ohne Verbindung
- **Ort:** `src/js/57-bausteine.js`, `src/js/59-kasten.js:90,211,406,425-429`, `src/js/82-autotext.js:38-49`, `src/js/31-vault-suche.js`, `src/js/14c-band-daten.js:390-410`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent).** Vier getrennte Systeme teilen sich das Wort «Baustein» ohne Brücke zueinander: (1) eigene Block-Vorlagen (`57-bausteine`), (2) Didaktik-Kästen (`59-kasten`, heisst im Band «Kasten», im Kontextmenü/Befehl «Baustein»), (3) Textkürzel (`82-autotext`), (4) Fach-Vault (`31-vault-suche`). Man kann keinen Vault-Treffer als Kasten einfügen oder als Baustein sichern.
- **Vorschlag:** Eindeutige Namen (`Didaktik-Kasten`, `Vorlagen-Bausteine`, `Textkürzel (AutoText)`, `Fach-Vault`) und Zusammenführung in einem gemeinsamen Overlay-Fenster «Inhalte & Bausteine» (4 Reiter) mit 1 geteiltem Band-Knopf statt 5 Einzelknöpfen; Vault-Treffer direkt als Kasten einfügbar machen.
  - **Kosten:** **Kein Funktionsverlust**; 4 Band-Knöpfe weniger, mit Split-Button 0 Mehrklicks für häufige Kästen.
- **Gegenprüfung:** offen (C, #9)

#### UX-05 — 117 sichtbare Schaltflächen im leeren Editor & 8 konkrete Doppelungen zwischen den Leisten
- **Ort:** `src/js/14c-band-daten.js:276-678`, `src/js/16b-schnellzugriff.js:229-236`, `src/js/58-werkzeugleiste.js:103-170`, `src/js/17-panel.js:64-88`, `src/js/17b-bereiche.js`, `src/js/19b-statusleiste.js`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent) / gemessen (Baseline: 117 Schaltflächen).** Sechs gleichzeitig sichtbare Leisten erzeugen 8 direkte Doppelungen: `Format übertragen` (Band + Werkzeugleiste), `Neue Seite` (3×: Band, Werkzeugleiste, Seitenleiste), `Textfeld` (Band + Werkzeugleiste), `Ausrichtung/Liste/Vorlage` (Band + Panel + Formatvorlagen-Reiter), `Vault` (Band + Panel), **`Doppelseiten` (2× im selben Band: Layout & Ansicht!)**, `Suchen` (Band + Seitenleiste + Kopfleiste), `Zoom/Ansichten` (Band + Statuszeile).
- **Vorschlag:** (a) Doppeltes `Doppelseiten` im Band sofort bereinigen. (b) Die 11 Material-Knöpfe in der linken Werkzeugleiste einklappbar machen oder in 1 Sammel-Knopf mit Schnellmenü bündeln (spart 10 Dauer-Knöpfe). (c) Rechte Leiste ohne Auswahl optional zugeklappt starten (wie Pages/Keynote).
  - **Kosten:** Bei (a) **kein Verlust**. Bei (b) 1 Klick mehr für einzelne Material-Arten (oder 0 Mehrklicks bei Hover-Flyout). Bei (c) 1 Klick zum Öffnen der rechten Leiste ohne Auswahl.
- **Gegenprüfung:** offen (C, #9)

#### UX-06 — Schaltfläche «Mit Vorschau wählen …» im Dialog «Neues Dokument» läuft sichtbar über
- **Ort:** `src/css/20-teile.css:33,67`, `src/js/16-rahmen.js:381-385`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B) / gemessen (Baseline Abschnitt 4).** In `.lw-neu-vorlage-reihe` beansprucht `.lw-auswahl` `width: 100%` (`20-teile.css:67`), während `.lw-knopf` `min-width: 32px; white-space: nowrap` ohne `flex-shrink: 0` setzt (`:33`). Flexbox schrumpft den Knopf unter seine Textbreite — «Mit Vorschau wählen …» ragt über den Knopf hinaus.
- **Vorschlag:** In `.lw-neu-vorlage-reihe` `<select>` auf `flex: 1 1 auto; min-width: 0; width: auto;` und Knopf auf `flex: 0 0 auto;` setzen. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### UX-07 — CSS-Klassenkollisionen `.lw-fv-liste` und `.lw-vp-vorschau` beschädigen Panel-Layout
- **Ort:** `src/css/34d-formatvorlagen.css:14` vs. `src/css/72-suchen.css:30`; `src/css/31-vaults.css:28` vs. `src/css/68b-vorlagenpakete.css:32`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (B).** (1) `72-suchen.css:30` lädt nach `34d-formatvorlagen.css` und verpasst der Formatvorlagen-Liste in der rechten Leiste ungewollt `max-height: 240px; overflow: auto` und einen Innenrahmen. (2) `68b-vorlagenpakete.css:32` lädt nach `31-vaults.css` und überschreibt `.lw-vp-vorschau` im Vault-Panel mit Kachel-Hintergrund, Padding und Schatten.
- **Vorschlag:** Präfixe entkoppeln (`.lw-fass-liste` in `72-suchen.css`, `.lw-vpak-` in `68b-vorlagenpakete.css`). **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### UX-08 — Direkter Widerspruch: Material-Fenster verspricht Datei-Drag-and-Drop, Editor blockiert `drop` komplett
- **Ort:** `src/js/98b-material.js:1478` vs. `src/js/10-editor.js:1143-1144`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gemessen (B).** `98b-material.js:1478` schreibt: *«Ziehe die Datei dann auf die Seite …»*. Projektweiter Scan über alle 153 JS-Dateien bestätigt: `10-editor.js:1143` blockiert `drop` pauschal mit `e.preventDefault()`, und **kein einziges Modul** registriert einen Datei-Drop-Handler für `#lw-seiten`. Die Nutzerin zieht ein Bild auf die Seite und es geschieht nichts.
- **Vorschlag:** Echtes Bild-Drag-and-Drop auf `#lw-seiten` (via `LW.bilder.freiEinfuegen` / `bild.einfuegen`) implementieren (oder falls nicht gewünscht, Text in `98b-material.js:1478` korrigieren). **Kosten:** Bei Umsetzung **kein Verlust** (reiner UX-Gewinn).
- **Gegenprüfung:** offen (C, #9)

#### UX-09 — Tabellen mit verbundenen Zellen sperren alle Struktur-Operationen; «Tabelle teilen» im Textfluss gesperrt
- **Ort:** `src/js/30-tabellen.js:6,39-46,150-317`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent).** Enthält eine Tabelle auch nur eine einzige verbundene Zelle (`cs > 1` / `rs > 1`, sehr häufig bei Word-Importen!), sperrt `ohneVerbundene` pauschal Zeilen/Spalten einfügen & löschen, Sortieren und Teilen. Zudem ist «Tabelle teilen» in Textfluss-Dokumenten (Standard!) komplett gesperrt (`:317`).
- **Vorschlag:** Matrix-Logik für Zeilen-/Spalten-Operationen bei `colspan`/`rowspan` nachrüsten (in HTML voll machbar); für Textfluss zumindest klare Anleitung/Umschalter oder Story-Teilung ergänzen. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### UX-10 — Kasten-Lösungen fehlen in der Fassungs-Übersicht (`56-fassung.js`)
- **Ort:** `src/js/56-fassung.js:213-235,263-267` vs. `src/js/59-kasten.js:139-158`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent).** Der Dialog «Lehr- und Lernendenfassung» prüft nur `s.fassung`, `b.fassung` und `span[data-lw-fassung]`, ignoriert aber `b.loesung` in Kästen. Enthält ein Arbeitsblatt Lösungen in Didaktik-Kästen, meldet der Dialog fälschlich «Noch nichts zugewiesen. Alles gilt für beide.»
- **Vorschlag:** `b.typ === 'kasten' && b.loesung` in `56-fassung.js:stellen(doc)` als «Kasten-Lösung» auflisten und anspringbar machen. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

---

### Mittel

#### UX-11 — Doppelter Einstieg für Lernpfad-Import & flache 44-Einträge-Vorlagenliste in «Neues Dokument»
- **Ort:** `src/js/16-rahmen.js:346-386`, `src/js/68b-vorlagenpakete.js:90-114`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) «Neues Dokument → Lernpfad-Dossier → Datei wählen …» ruft nur `import.html` auf (Duplikat zu «Datei übernehmen», kein leeres Lernpfad-Dossier anlegbar). (2) Das native `<select>` zeigt ~44 Vorlagen ohne Miniatur nebeneinander mit dem Button «Mit Vorschau wählen …».
- **Vorschlag:** Duplikat «Lernpfad-Dossier» in «Neues Dokument» entfernen (oder erst anbieten, wenn leere Lernpfade anlegbar sind); statt 44-Zeilen-`<select>` eine kompakte Vorschaukarte + 3–5 Schnellwahl-Chips + «Alle Vorlagen mit Vorschau …». **Kosten:** **Kein Verlust** (alle 44+ Vorlagen bleiben über die Galerie erreichbar).
- **Gegenprüfung:** offen (C, #9)

#### UX-12 — Nachbearbeitbarkeit im Werkzeug: Kästen, Formen, Kopf-/Fusszeile, Bilder & Lernpfad-Bausteine
- **Ort:** `src/js/59-kasten.js:9-10,23-34`, `src/js/62-formen.js:4,772-856`, `src/js/51-kopffuss.js:4,15,69-105`, `src/js/60-bilder.js:6`, `src/js/35-htmldossier.js:155-174`, `src/js/59-lernpfad.js:461`, `src/js/59-lp-einfuegen.js:6-7,70-82`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Mehrere Inhalte lassen sich heute nicht frei direkt auf der Seite bearbeiten, obwohl es **in HTML technisch gut machbar** ist:
  - **Didaktik-Kästen (`59-kasten.js`):** Nur im modalen Dialog editierbar, `rein()` streicht Farben/Marker/Links/Listen.
  - **Formen (`62-formen.js`):** Text nur zentriert/einfarbig im Dialog, keine Schatten/Verläufe/Eckenradien (anders als Textrahmen in `13c`).
  - **Kopf-/Fusszeilen (`51-kopffuss.js`):** Nur 3 einzeilige Klartextfelder im Dialog, kein Bild/Logo, **keine Foliennummern in Präsentationen** (`:15`).
  - **Bilder (`60-bilder.js:6`):** Destruktiver Zuschnitt (Originalränder nach Schliessen unwiederbringlich weg).
  - **«Original 1:1» (`35-htmldossier.js`):** Nur roher Text (`designMode`), kein Knopf «In bearbeitbares Dokument umwandeln».
  - **Lernpfad-Dossier (`59-lp-*`):** `html_legacy`-Blöcke starr, keine eigene Symbolwahl (kopiert blind von Nachbarbaustein), Designfarben nicht änderbar.
  - *(Positiv bestätigt: Diagramme, Mermaid, Formeln und Schaubilder sind per Doppelklick bereits nachbearbeitbar; offen bleiben dort automatische Designfarben-Übernahme und Inline-Formeln.)*
- **Vorschlag:** Schrittweise öffnen: (1) Inline-Text in Kästen & Formen + Formen im Eigenschaften-Panel; (2) Foliennummern + reichhaltigere Kopf-/Fusszeile; (3) nicht-destruktiver Bildzuschnitt; (4) Umwandlungs-Knopf in «Original 1:1» & Symbol-/Farbwahl im Lernpfad. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### UX-13 — Zwei parallele Konzepte «Master» (`67-master.js`) vs. «Musteransicht» (`67b-muster*.js`)
- **Ort:** `src/js/67-master.js:1-4,63-98` vs. `src/js/67b-muster.js` + `src/js/67b-musteransicht.js`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Zwei unterschiedliche Bedienmodelle und Begriffe («Master» per Dialog-Umweg «auf Folie zurückholen» vs. direkte «Musteransicht» mit mehreren Mustern und Vererbung).
- **Vorschlag:** Auf die direkte Musteransicht (`67b`) vereinheitlichen und Layout-Platzhalter dort integrieren. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### UX-14 — Unklare Befehls-Wirkung bei Lernpfad-Dokumenten & fehlender manueller Claude-Weg im Claude-Reiter
- **Ort:** `src/js/49-lp-frei.js:12,1129`, `src/js/59-lp-einfuegen.js:21-22`, `src/js/92-hilfe.js:518-539`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagenten).** (1) Bei «Frei gestalten» (kein Hauptrahmen) und «Bearbeitbar übernehmen» (`typ:'lp'`) bleiben unanwendbare Band-Befehle aktiv oder werden heimlich umgeleitet. (2) Im Reiter «Claude-Hilfen» fehlen die Befehle `hilfe.kontext` («Kontext für Claude kopieren») und `hilfe.vorschlaege` («Antwort prüfen»), sodass der manuelle Weg dort unsichtbar ist (besonders wenn `sample` nicht verfügbar ist).
- **Vorschlag:** Unanwendbare Befehle sauber über `aktiv()` begründet deaktivieren; im Claude-Reiter den Abschnitt «Freier Auftrag (über Claude-Chat)» direkt anzeigen. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### UX-15 — Prüfregeln-Dialog & Zeitbilanz: inkonsistente Zeiterkennung, flache 24-Regeln-Liste, Rohtext-Lernziele
- **Ort:** `src/js/80-pruefregeln.js:111,133,540-545,614-663,727-768`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** (1) Freitext erkennt nur `15 Min.` (mit Punkt), nicht `15 Min` oder `15 Minuten` (anders als Kasten `meta`, `:111`). (2) Dialog startet mit 4 langen Erklärabsätzen und 24 ungruppierten Schaltern ohne Schnell-Profile. (3) Ein Lernziel-Block im Dokument zählt sich selbst fälschlich als «abgedeckt».
- **Vorschlag:** Regex auf `/^(\d+)\s*(?:Min\.?|Minuten)$/i` angleichen; 3 Regelgruppen + 2 Profile («Arbeitsblatt» / «Lernpfad»); Lernziele-Kasten aus Abdeckungs-Scan ausnehmen. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### UX-16 — Mehrdeutige Fachwörter in der UI («Fassung», «Baustein», «Dossier»)
- **Ort:** `src/js/34-fassungen.js`, `src/js/56-fassung.js`, `src/js/57-bausteine.js`, `src/js/59-kasten.js`, `src/js/16-rahmen.js:402`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** «Fassung» bedeutet (1) Sicherungsstand, (2) Lehr-/Lernendenausgabe und (3) Programmversion; «Baustein» hat 3 Bedeutungen; «Dossier» 3 Bedeutungen.
- **Vorschlag:** Begriffe in Wörterliste & UI klar trennen (z. B. «Ausgabe» vs. «Sicherungsstand» vs. «Version»; «Kasten» vs. «Textbaustein»). **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### UX-17 — Barrierefreiheit: Exportierte PDFs sind nicht getaggt (fehlende Struktur für Vorleseprogramme)
- **Ort:** `src/js/38-barrierefrei.js:85`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Die Prüfung meldet selbst: *«Ob das exportierte PDF Strukturmarken hat (ein «getaggtes» PDF): Es hat keine.»* Für eine Lehrperson mit hohem Anspruch an Barrierefreiheit (`docs/antworten-nutzer.md:24`) ist das eine relevante Lücke im Endergebnis.
- **Vorschlag:** Mittelfristig Basis-PDF-Tagging (`H1`–`H3`, `P`, `Table`, `/Alt`) prüfen und sofort in der Export-Ansicht auf Word/HTML als barrierefreie Alternative hinweisen. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### UX-18 — Kleinere UX-Mängel: 3 Dialoge für «Übersetzen», falscher Notizen-Platzhalter, ungültige CSS-Tokens & `!important`-Konflikt
- **Ort:** `src/js/92-hilfe.js:343-361`, `src/js/70-notizen.js:28`, `src/css/41-seitengestalt.css:11-12`, `src/css/99b-kontrast.css:2` vs. `src/REIHENFOLGE.json:81-83`, `src/css/50-ansichten.css:57` vs. `src/css/90-bilder.css:20`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagenten).** (1) «Übersetzen» öffnet 3 Dialoge hintereinander (Sprachwahl + Senden + Ergebnis). (2) A4-Dokument-Notizen erwähnen «PowerPoint-Datei» (`70-notizen.js:28`). (3) `41-seitengestalt.css:11-12` nutzt nicht existierende Tokens `--lw-linie`/`--lw-akzent` (fällt immer auf `#ccc`/`#2E6B4F` zurück). (4) `99b-kontrast.css` steht trotz eigenem Kommentar nicht am Ende von `REIHENFOLGE.json` (danach laden `99c-material.css`, `84b-mermaid.css`). (5) `!important`-Konflikt zwischen `50-ansichten.css:57` und `90-bilder.css:20`.
- **Vorschlag:** Sprachwahl in Sende-Dialog integrieren; Notizen-Text für Dokumente korrigieren; Tokens auf `--linie`/`--akzent` und `99b-kontrast.css` ans Ende setzen. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

---

## 4. Soll-Ist-Abgleich (`SOLL-`, Prüfer #17)

### Hoch

#### SOLL-01 — Claude-Konnektor: Deutlich schmalerer Funktionsumfang als allgemeiner Assistent (Add-in-Vergleich: nicht prüfbar)
- **Ort:** `src/js/90-hilfe-adapter.js:1-308`, `src/js/91-hilfe-auftraege.js:1-160`, `src/js/92-hilfe.js:1-568` vs. `docs/antworten-nutzer.md:21,33`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent).**
  - **Ausdrücklich «nicht prüfbar»:** Ob der Konnektor dem echten **Claude-Add-in in Word und PowerPoint** entspricht, ist hier **nicht prüfbar**, da weder das Office-Add-in noch die Live-Laufzeit `window.claude` / `LW.faehigkeit('sample')` zugänglich sind.
  - **Belegter Ist-Umfang im Code:** Einziger Aufruf ist `LW.faehigkeit('sample')` (einzelner Einmal-Prompt, kein Chat, keine Rückfragen), hartes Limit `12 000` Zeichen (`90-hilfe-adapter.js:18`), genau **3 feste Aufträge** (Grammatik, Synonyme, Übersetzen), liest nur `absatz` und `tabelle` — **alle Didaktik-Kästen, Ausfüllfelder, Formen und Notizen werden ignoriert** (`92-hilfe.js:17-33`). Keine Layout-, Format-, Seiten- oder Objekt-Änderungen. Der manuelle Weg «Kontext für Claude kopieren» schliesst zusätzlich Tabellen (`90-hilfe-adapter.js:218`) und Kästen aus.
- **Vorschlag:** Klare Einordnung in der UI und schrittweiser Ausbau über `LW.faehigkeit('sample')` (siehe `IDEE-01` und `IDEE-02`). **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### SOLL-02 — Menüband weicht grundlegend von `OBERFLAECHE-SPEZIFIKATION.md` ab (Spec veraltet)
- **Ort:** `src/js/14c-band-daten.js:276-678`, `src/js/14f-band-praesentation.js:451-688`, `src/js/14e-band-kontext.js` vs. `soll/OBERFLAECHE-SPEZIFIKATION.md:134-152`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent).** Soll nennt 7 eigene Reiter (`Start, Einfügen, Gestaltung, Verweise, Felder, Prüfen, Ansicht`). Der Code setzt stattdessen Word-/PowerPoint-Reiter um (`Start, Einfügen, Entwurf, Layout, Referenzen, Überprüfen, Ansicht` bei Dokumenten; 8 Reiter bei Präsentationen + 5 Kontextreiter).
- **Vorschlag:** `OBERFLAECHE-SPEZIFIKATION.md` an den neueren Word-/PowerPoint-Stand anpassen (entspricht dem Wunsch nach Word-Vertrautheit in `docs/antworten-nutzer.md:16`). **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### SOLL-03 — Rechte Leiste: 7 Icon-Only-Reiter auf 190 px Breite statt 3 laut Soll + veraltetes `aria-label`
- **Ort:** `src/js/17b-bereiche.js:55-58`, `17c/17d/17e`, `src/rest/20-geruest.html:123`, `src/css/34-panel.css:77-79` vs. `soll/OBERFLAECHE-SPEZIFIKATION.md:100-103,251`
- **Schwere:** `hoch`
- **Symptom und Beleg:** **gelesen (Subagent).** Soll sieht 3 Reiter vor; der Code registriert **7 Reiter** (`eigenschaften`, `hinweise`, `formatvorlagen`, `auswahl`, `verlauf`, `claude`, `vaults`) in einer 190 px breiten Leiste ohne Textlabel (~25 px pro Icon). `20-geruest.html:123` trägt noch das veraltete `aria-label="Eigenschaften, Hinweise und Claude-Hilfen"`.
- **Vorschlag:** `aria-label` korrigieren; Standardbreite auf `>= 240px` erhöhen ODER sekundäre Reiter (`Formatvorlagen`, `Auswahl`, `Verlauf`, `Vaults`) über «Mehr»/kontextuell einblenden (bzw. Vaults ins Overlay `UX-03` lösen). **Kosten:** Bei `240px` 50 px weniger Rand; bei «Mehr» 1 Klick mehr für Nebenreiter.
- **Gegenprüfung:** offen (C, #9)

---

### Mittel

#### SOLL-04 — Verstösse gegen `UMBAU-REGELN.md` C11: Schriftgrössen < 12 px in der Oberfläche (6 Stellen)
- **Ort:** `src/css/31b-band-office.css:135` (`8px`), `13g-hilfslinien.css:27` (`10px`), `74-schreibhilfen.css:17` (`11px`), `34-panel.css:84` (`11.5px`), `96-bewegung.css:9` (`9px`), `99-aufnahme.css:19` (`9px`)
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Sechs UI-Selektoren ausserhalb von Dokument-/Miniaturvorschauen unterschreiten die verbindliche Mindestgrösse von 12 px.
- **Vorschlag:** Auf `>= 12px` anheben (bei `.lw-bo-zahl-btn` SVG-Pfeil statt 8-px-Text). **Kosten:** Minimal mehr Platz, **kein Funktionsverlust**.
- **Gegenprüfung:** offen (C, #9)

#### SOLL-05 — Verstösse gegen `UMBAU-REGELN.md` C11: Klickziele < 24 × 24 px (11 Stellen)
- **Ort:** `31b-band-office.css:78,116,135` (`18×11`, `18×24`, `22×26`), `11b-schnellzugriff.css:16` (`16×24`), `11c-statusleiste.css:30` (`h:18`), `31-vaults.css:8` (`min-h:22`), `34b-bereiche.css:19` (`h:10`), `40b-fluss.css:8` (`20×20`), `59-lp-einfuegen.css:19` (`22×26`), `79b-lineal-marken.css:5-23` (`14×8–12`), `90-bilder.css:33` (`12×12`)
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Elf interaktive Bedienelemente unterschreiten 24 × 24 px ohne `::before`-Trefferfläche.
- **Vorschlag:** Direkt auf `>= 24px` anheben oder unsichtbare `::before`-Trefferflächen `>= 24×24px` ergänzen. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### SOLL-06 — `50-funktionen.js` & `rest/30-daten.html`: Verbotenes «noch gespielt» & 568 englische DesignCraft-Reste
- **Ort:** `src/js/50-funktionen.js:31,83,117,128`, `src/js/14-band.js:55,341`, `src/rest/30-daten.html:1-2` vs. `soll/UMBAU-REGELN.md:34-35`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gemessen (B).** `'noch gespielt'` steht noch an 3 Stellen (`14-band.js:341`, `50-funktionen.js:31,117`), obwohl `UMBAU-REGELN.md:34` «noch nicht verfügbar» verlangt. Zudem zeigt die Ansicht «Alle Funktionen» 568 englische DesignCraft-Befehle und interne Spalten (`DesignCraft`, `WordCraft`, `DeckCraft`).
- **Vorschlag:** `'noch gespielt'` ersetzen; DesignCraft-Vergleich hinter einen optionalen Filter verschieben oder entfernen. **Kosten:** Bei Filter **kein Verlust**.
- **Gegenprüfung:** offen (C, #9)

#### SOLL-07 — Zeichenvorlagen fehlen weiterhin im Bereich «Formatvorlagen» (`17c`)
- **Ort:** `src/js/17c-bereich-formatvorlagen.js:50,150-194` vs. `soll/VORLAGEN-REGELN.md:83-97`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** «Basiert auf» wurde umgesetzt (`:63,92,161`), aber Zeichenvorlagen (`art: 'zeichen'`) fehlen im Bereich rechts weiterhin komplett (nur über ein Band-Menü erreichbar).
- **Vorschlag:** Abschnitt «Zeichenvorlagen» in `17c-bereich-formatvorlagen.js` ergänzen (analog zu Listen/Objektformaten). **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

#### SOLL-08 — Wörterliste- & Hilfetext-Verstösse (`16-rahmen.js`, `17-panel.js`, `98b-material.js`, rohes `e.message` in Toasts)
- **Ort:** `src/js/16-rahmen.js:635` (verweist auf entfernten Reiter «Export»), `src/js/17-panel.js:91,98` (`'Menuband'`), `src/js/98b-material.js:1171,1432,1468` (`‹…›` statt `«…»`), `src/js/92-hilfe.js:88` & `06d-migrationen.js:164` (`e.message` in `ui.toast` statt `LW.fehlerText`)
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gemessen (B).** Projektweiter Scan auf `ß` über alle 153 JS-Dateien (ohne Wörterbuch `86`/`87` und Stilsuche `81`) ergab **0 Verstösse in sichtbaren UI-Texten** (alle 20 Treffer sind Normalisierungs-Regexes oder Erklärungen zu Schweizer Schreibung). Hingegen bestehen die genannten 4 Wörterliste-/Hilfetext-Brüche.
- **Vorschlag:** Alle 4 Stellen bereinigen; Hilfetext `16-rahmen.js:635` auf aktuellen Pfad aktualisieren. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

---

### Niedrig

#### SOLL-09 — Widerspruch beim Claude-Knopf in der Kopfleiste (`OBERFLAECHE-SPEZIFIKATION.md:128` vs. `AUFTRAG.md` E4)
- **Ort:** `src/js/16-rahmen.js:174-181`, `soll/OBERFLAECHE-SPEZIFIKATION.md:128`, `soll/AUFTRAG.md:61`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagent).** Der Code folgt Davids späterem Entscheid E4 («Knopf Claude oben ja»), die ältere Spec sagt noch «steht hier nicht mehr».
- **Vorschlag:** `OBERFLAECHE-SPEZIFIKATION.md:128` an E4 angleichen. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** offen (C, #9)

---

## 5. Was mir ausserdem aufgefallen ist (`SONST-`, `IDEE-`)

### Auffälligkeiten (`SONST-`)

#### SONST-01 — `A.merke('zuletzt')` wird an 3 Stellen geschrieben, aber nirgends gelesen
- **Ort:** `src/js/16-rahmen.js:283,293,324`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gemessen (B).** Drei Schreibstellen, 0 Lesestellen — unklar, ob das zuletzt geöffnete Dokument beim Start wieder geöffnet oder oben markiert werden soll.
- **Vorschlag:** Mit Nutzer klären: entweder beim Start nutzen oder Schreibaufrufe entfernen.
- **Gegenprüfung:** offen (C, #9)

#### SONST-02 — Entwarnung zu Events `schau-*`, `#lw-beamer=` und `bereit`
- **Ort:** `src/js/15-schau.js:136-144`, `src/js/49-beamer.js:281-299`, `src/js/16-rahmen.js:701`
- **Schwere:** `niedrig` (Info / Entwarnung)
- **Symptom und Beleg:** **gemessen (B).** Die in der Karte als offen genannten Punkte sind im Code sauber verdrahtet: `15-schau.js:138-144` feuert `schau-folie`/`schau-ansicht`/`schau-schritt` dynamisch; `49-beamer.js:281-299` wertet `#lw-beamer=` aus; `16-rahmen.js:701` meldet `'bereit'`. Auch die in `OBERFLAECHE-SPEZIFIKATION.md` A5 vermerkte Import-Doppelung in der Export-Ansicht ist im Code bereits sauber bereinigt (`17-panel.js:506-518`).
- **Vorschlag:** Keine Änderung nötig; als geklärt in Etappe 3 abhaken.
- **Gegenprüfung:** offen (C, #9)

#### SONST-03 — Synchrones `H.liesSync` in `48-lp-import.js` blockiert Hauptthread bei grossen HTML-Dossiers
- **Ort:** `src/js/48-lp-import.js:1594,1658-1660`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** `H.lies` ist nur ein `Promise`-Wrapper um synchrones `H.liesSync` (bis 3 MB HTML). Bei grossen Lernpfaden friert die Oberfläche spürbar ein (Hinweis an A / #16 Performance).
- **Vorschlag:** Seitenweise in Chunks (`requestAnimationFrame`) parsen, damit Fortschritt und Abbruch reagieren.
- **Gegenprüfung:** offen (C, #9)

#### SONST-04 — Geteilte Absätze im Textfluss: Suche markiert Treffer in abgeschnittener Ursprungsseite
- **Ort:** `src/js/32-suchen.js:94,149-157`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagent).** Bei zeilenweise über zwei Seiten geteilten Absätzen springt Suchen/Ersetzen auf den abgeschnittenen Bereich der ersten Seite statt auf `.lw-fortsetzung` auf der Folgeseite.
- **Vorschlag:** Bei Treffer-Koordinaten `.lw-fortsetzung` berücksichtigen.
- **Gegenprüfung:** offen (C, #9)

#### SONST-05 — Redundante Aktualisierung der Undo/Redo-Knöpfe & kleine UI-Details
- **Ort:** `src/js/14-band.js:484-493` vs. `16b-schnellzugriff.js:207-216`; `src/js/55-verweise.js:561-564,614-616`; `src/js/71-referent.js:142`; `src/js/31-vault-suche.js:516-519`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagenten).** Doppelte `aria-disabled`-Updates auf denselben Undo/Redo-Knöpfen (`14-band` + `16b`); «Abbildungsverzeichnis» in Präsentation angeboten & hartes `'auf Seite '` (`55-verweise`); ungesäubertes `lt.innerHTML = info.html` (`71-referent:142`); inkonsistenter Rückgabetyp Array vs. String bei `treffer.fundort` (`31-vault-suche`).
- **Vorschlag:** Gezielt bereinigen.
- **Gegenprüfung:** offen (C, #9)

#### SONST-06 — Unaufgeräumte CSS-Ladereihenfolge in `src/REIHENFOLGE.json`
- **Ort:** `src/REIHENFOLGE.json:26-28,33,47,54-55,79-83`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagent).** Mehrere CSS-Dateien laden ausserhalb ihrer Nummernfolge (erhöht Kaskadenrisiko, vgl. `UX-07`, `UX-18`).
- **Vorschlag:** Reihenfolge bereinigen und bewusste Ausnahmen im Dateikopf dokumentieren.
- **Gegenprüfung:** offen (C, #9)

---

### Verbesserungs- und Erweiterungsideen (`IDEE-`, ausdrücklich vom Nutzer gewünscht)

#### IDEE-01 — Claude-Konnektor: Freies Auftragsfeld + didaktische Ein-Klick-Vorlagen direkt im Panel
- **Ort:** `src/js/91-hilfe-auftraege.js`, `src/js/92-hilfe.js`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Über das vorhandene `LW.faehigkeit('sample')` laufen bisher nur Grammatik, Synonyme und Übersetzen.
- **Vorschlag:** Im Reiter «Claude-Hilfen» ein freies Auftragsfeld plus 5 didaktische Schnell-Aktionen für Lehrpersonen ergänzen: (1) *Sprachlich vereinfachen* (≤ 20 Wörter/Satz), (2) *Musterlösung entwerfen* (direkt für `block.loesung`), (3) *Operatoren & K-Stufe prüfen/umschreiben* (nutzt `80-pruefregeln-daten.js`), (4) *Differenzierung erzeugen* (Hilfe-Tipp + «Schneller fertig»-Aufgabe), (5) *Vault-Abschnitt + Auftrag kombinieren*. **Kosten:** **Kein Verlust**; Datenschutz-Sichtprüfung bleibt gewahrt.
- **Gegenprüfung:** Direkt an Nutzer in Etappe 3 (keine Gegenprüfung laut Plan)

#### IDEE-02 — Claude-Kontext-Übergabe auf Kästen & Tabellen erweitern
- **Ort:** `src/js/90-hilfe-adapter.js:204-286`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** `hilfe.kontext` schliesst Tabellen und Didaktik-Kästen derzeit komplett aus.
- **Vorschlag:** JSON-Austauschformat abwärtskompatibel um Tabellenzellen (`"zelle":[r,c]`), Kasten-Felder (`"feld":"text"|"loesung"`) und neue Blöcke erweitern. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** Direkt an Nutzer in Etappe 3

#### IDEE-03 — Einheitlicher Drag-&-Drop-Eingang in der Bibliothek
- **Ort:** `src/js/41-bibliothek-plus.js`, `src/js/16-rahmen.js`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** In der Bibliothek lassen sich Dateien noch nicht per Ziehen importieren.
- **Vorschlag:** Jede `.docx`, `.pptx`, `.html`, `.pdf` oder `.lernwerk.json` einfach auf das Bibliothek-Fenster ziehen → automatische Erkennung und Übernahme. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** Direkt an Nutzer in Etappe 3

#### IDEE-04 — PDF-Seite als bearbeitbares Arbeitsblatt-Overlay (digital ausfüllbar machen)
- **Ort:** `src/js/43-pdfwerkstatt.js`, `src/js/36-felder.js`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** `43-pdfwerkstatt-renderer.js` rendert PDF-Seiten bereits als hochauflösende Bilder.
- **Vorschlag:** Ein-Klick-Funktion «PDF-Seite als gesperrten Arbeitsblatt-Hintergrund übernehmen», über die die Lehrperson sofort Ausfüllfelder, Textrahmen oder Markierungen legt und als ausfüllbares PDF exportiert. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** Direkt an Nutzer in Etappe 3

#### IDEE-05 — Formen direkt im rechten Eigenschaften-Panel gestalten (wie Text- und Bildrahmen)
- **Ort:** `src/js/62-formen.js`, `src/js/13c-rahmenstil.js`, `src/js/17-panel.js`
- **Schwere:** `mittel`
- **Symptom und Beleg:** **gelesen (Subagent).** Text-/Bildrahmen werden flüssig im Eigenschaften-Panel gestylt, Formen erfordern einen modalen Dialog.
- **Vorschlag:** Füllung, Kontur, Deckkraft, Schatten, Verlauf und Eckenradius von Formen direkt im rechten Panel anbieten. **Kosten:** **Kein Verlust.**
- **Gegenprüfung:** Direkt an Nutzer in Etappe 3

#### IDEE-06 — Unterrichtsalltag-Werkzeuge für Lehrpersonen (Live-Zeitbilanz, Doppel-Export, Rubrik, Schreiblinien, Lernkarten)
- **Ort:** `src/js/56-fassung.js`, `src/js/59-kasten.js`, `src/js/80-pruefregeln.js`, `src/js/19b-statusleiste.js`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagent).** Viele starke Lehrer-Funktionen stecken tief in Einzeldialogen.
- **Vorschlag:** (1) Kompakter Live-Zeitbilanz-Chip (`⏱ 45 / 90 Min.`) in der Statuszeile; (2) Ein-Klick-Doppel-Export «Unterrichtspaket» (Lernenden- + Lehrpersonen-PDF zusammen); (3) Rubrik-/Bewertungsraster-Kasten mit Punktesumme; (4) druckoptimierte Schreiblinien-/Karo-Blöcke; (5) 2-/3-spaltiges Lernkarten-Layout mit Schnittlinien & frei färbbare Kasten-Akzente. **Kosten:** **Kein Verlust**, alles optional.
- **Gegenprüfung:** Direkt an Nutzer in Etappe 3

#### IDEE-07 — Einklappbare linke Werkzeugleiste («Schreibfokus»)
- **Ort:** `src/js/58-werkzeugleiste.js`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagent).** Bei reiner Textarbeit erzeugen 19 dauerhafte Symbole links neben dem Papier visuelles Rauschen.
- **Vorschlag:** Kleiner Ein-/Ausklapp-Knopf an der Werkzeugleiste (Zustand gemerkt). **Kosten:** **Kein Funktionsverlust**; 1 Klick bei zugeklappter Leiste.
- **Gegenprüfung:** Direkt an Nutzer in Etappe 3

#### IDEE-08 — Gemeinsames Export-Vorbereitungsmodell (`LW.exportKern`) + automatische Vorlagenpaket-Prüfung (`VP.pruefe`)
- **Ort:** `src/js/40-export-pdf.js`, `42-export-pptx.js`, `45-export-word.js`, `68b-vorlagenpakete.js:120`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagenten).** Die drei ~2100-Zeilen-Exporter lösen Stories, Fassungen und Felder jeweils getrennt auf; `VP.pruefe` läuft nur passiv im Dialog.
- **Vorschlag:** Gemeinsamer Export-Vorbereiter (verhindert strukturell Lücken wie `BUG-02` und `BUG-23`) und automatisierter `VP.pruefe`-Check in `pruefen.sh` / Testsuite. **Kosten:** Mittleres Refactoring, hohe langfristige Stabilität.
- **Gegenprüfung:** Direkt an Nutzer in Etappe 3

#### IDEE-09 — Ablösung von `document.execCommand` durch die eigenen DOM-Range-Helfer
- **Ort:** `src/js/10-editor.js:1096,1100`, `12-text.js:90-91`, `30-tabellen.js:687`
- **Schwere:** `niedrig`
- **Symptom und Beleg:** **gelesen (Subagent).** `execCommand` ist veraltet und erzeugt uneinheitliches HTML, das häufige `unsauber()`-Neurenderings auslöst.
- **Vorschlag:** Mittelfristig auf `LW.textFormatiere` vereinheitlichen. **Kosten:** Mittlerer Aufwand, saubereres DOM und weniger Flackern.
- **Gegenprüfung:** Direkt an Nutzer in Etappe 3

---

## 6. Was ich nicht geprüft habe und warum

1. **Gleichwertigkeit mit dem Claude-Add-in in Word und PowerPoint:** **Nicht prüfbar**, da das Microsoft-Office-Add-in hier nicht zugänglich ist.
2. **Laufzeitverhalten in der installierten Mac-App / Claude-Artefakt-Laufzeit (`window.claude`):** **Nicht prüfbar**, da rein lesende Prüfung (Playwright zudem nicht installiert) und keine Live-Artifact-Laufzeit vorhanden. Betrifft insbesondere Vault-Dateizugriff (`desktop.fs`), `LW.faehigkeit('sample')` (Claude-Hilfen), Konto-Datenbank, Datei-Ablage, Beamer-Fenster und Schwebefenster.
3. **Dynamische Browser-Ausführung & echte Pixel-/Fokusmessungen:** Etappe 2 ist laut Plan rein lesend; Laufzeit-Nachstellung erfolgt durch C (#9) bzw. in Etappe 4 (Playwright-Tests).
4. **Fremdcode & grosse Datentabellen:** `ziel/original/lib/` ist laut Plan ausgeschlossen. In `86-sprache-lib.js` (Fremdcode), `87-sprache-daten.js` (27 929 Zeilen Wörterbuch), `68c-vorlagenpakete-daten.js` (Zeilen 26–64), `58-vorrat.js` (146 Lucide-Pfade) und `src/rest/90-ende.html` (3,1 MB Binärdaten) wurden nur Kopf/Struktur/Stichproben geprüft.
5. **Einzelne mittlere Hilfsfunktionen in 5 sehr grossen IE/LP-Dateien** (wegen Dateilänge nur Kernpfade, nicht jede Hilfsfunktion zeilenweise gelesen): `42-export-pptx.js:1216-1600`, `45-export-word.js:1257-1500`, `48-lp-import-arten.js:711-745`, `48-lp-import.js:709-799`, `49-lp-frei.js:646-799`.
6. **MathJax `speech-worker.js` (404 aus Baseline Abschnitt 8):** `85-formeln.js:44-58` deaktiviert Speech/Explorer und blockiert fremde Nachladungen über `loader.require`; ob MathJax 4.1.3 intern dennoch `new Worker(...)` startet, ist ohne Fremdcode-Analyse oder Browser-Test offen.

---

## 7. Was ich für unklar halte

1. **Strategie für die 4 HTML-Lernpfad-Modi (`ARCH-02`, `UX-01`):** Welche der 4 Modi («Frei gestalten», «Bearbeitbar übernehmen», «Original 1:1», «In Bausteine umwandeln») nutzt der Nutzer im Alltag tatsächlich? Können 1–2 davon als Nebenoption zurücktreten oder ganz entfallen?
2. **Einzeldatei-Artefakt vs. Ordner-Auslieferung (`BUG-03`, `BUG-16`, `BUG-17`, `BUG-36`, `ARCH-06`):** Muss `neu/index.html` vollständig ohne nebenliegende `lib/`- und `schriften/`-Ordner funktionieren, oder liegen diese in der installierten App immer daneben? Davon hängt ab, ob `pdf.js`, `mermaid.min.js` und die 8 Vorlagenschriften eingebettet werden müssen oder ob `90-ende.html` (3,1 MB) im Gegenteil verschlankt werden kann.
3. **Verbindliches UI-Soll (`SOLL-02`, `SOLL-03`, `SOLL-09`):** `OBERFLAECHE-SPEZIFIKATION.md` weicht stark vom neueren Code ab (Word-/PowerPoint-Band, 7 Panel-Reiter, Schnellzugriffsleiste, Claude-Knopf oben). Soll die Spec an den Code angepasst werden, oder sollen einzelne Erweiterungen (wie 7 Panel-Reiter auf 190 px) wieder verschlankt werden?
4. **Strategie Claude-Konnektor (`SOLL-01`, `IDEE-01`):** Reicht dem Nutzer ein deutlich erweiterter Einmal-Auftrags-Konnektor über `LW.faehigkeit('sample')` (freier Prompt + didaktische Vorlagen + Kästen/Tabellen), oder erwartet er einen echten Multi-Turn-Seitenleisten-Chat (was von der nicht prüfbaren `window.claude`-API abhängt)?
5. **Offene Produktentscheidungen für Etappe 3:**
   - Sollen die 568 englischen DesignCraft-Befehle (`SOLL-06`) entfernt oder nur hinter einen Entwickler-Filter verschoben werden?
   - Soll `A.merke('zuletzt')` (`SONST-01`) beim Start das letzte Dokument öffnen?
   - Ist Diktieren (`95-vorlesen.js:578-581`) für die Lehrperson noch gewünscht?
   - Sollen beliebig viele eigene Vault-Ordner verwaltbar sein (statt der 3 festen Pfade `BFS`, `Didaktik`, `BKU1`)?
   - Soll echtes Bild-Drag-and-Drop auf `#lw-seiten` (`UX-08`) eingebaut werden?
