# Etappe 2, #18: Querschnittsprüfung (Orchestrator C)

Stand: 9.12.2026, Code-Stand `main` 5d5fc7d (Quelle `ziel/src/js`, Build 4541e95d). Übergabe: Ü3c (C → B und A).

## Worum es geht

#18 ist das Auffangnetz. Gefragt war, was **keiner** gesucht hat. Ich habe die Karte von A (Etappe 1), die Fundlisten von A (Ü1b, Issue #8) und B (Ü3a, Issue #7) sowie meine Gegenprüfung (#9, `docs/etappe-2-gegenpruefung-b.md`) gelesen. Sechs Dimensionen fehlten oder waren nur gestreift:

| Dimension | Bisher | Hier |
|---|---|---|
| Datenverlust aus Sicht der Nutzerin | einzelne Funde (BUG-04, BUG-19, TEST-06) | eigener Durchgang |
| Robustheit bei Fehleingaben, Einfügen | TEST-11, UX-08 | eigener Durchgang |
| Import/Export als Rundreise | nur einzelne Formate | Word-Rundreise, Projektdatei-Rundreise |
| Zusammenspiel der Werkzeuge | NEU-01 (Kasten × Kette) | Serie, Muster, Anker, Ebenen, Seitenvorlagen × Textfluss |
| Konsistenz | SEC-09 | Fassung «Alles», Meldungen |
| Barrierefreiheit | nicht geprüft | eigener Durchgang |

### Wie ich gearbeitet habe (Offenlegung)

- **Abweichung:** Die Agenten-Datei für #18 wurde nicht geladen. Als Ersatz liefen vier Explore-Agenten mit der Vorgabe «nur Read, Grep, Glob» (Datenverlust, Fehleingaben/Rundreise, Zusammenspiel, Barrierefreiheit). Ihre Berichte sind deren Befund.
- **Selbst nachgeprüft:** alle Funde der Schwere hoch oder kritisch, entweder im Browser (**gemessen**, Playwright, Kopie des Repos ausserhalb des Repos, `python3 -m http.server`) oder im Code (**gelesen**, mit Datei:Zeile). Bei Funden der Schwere mittel und niedrig steht dabei, ob ich sie nachgeprüft habe.
- Im Repo habe ich nichts ausser dieser Datei geschrieben.
- Kennzeichnung: **gemessen** = selbst im Browser gesehen; **gelesen** = im Code gesehen; **vermutet** = abgeleitet. «Agent» = Befund eines Agenten, von mir nicht nachgeprüft.
- IDs: `SONST-Q01` … Bei jedem Fund steht, in welche Kategorie er nach meiner Meinung gehört (BUG, UX, A11Y …). Alle Pfade relativ zu `ziel/src/js/`.

---

## Funde kritisch und hoch (B prüft gegen)

### SONST-Q01: Serienbrief «Als PDF» schneidet bei Textfluss alles nach Seite 1 ab (Kandidat BUG)
- **Ort:** `37-serie.js:447-461` (`alsPdf`), `10d-fluss.js:18-31` (`F.teil` ohne Messung gibt den ganzen Text dem ersten Rahmen)
- **Schwere:** hoch
- **Symptom und Beleg (gemessen, t24):**
  - Fluss-Dokument mit 8 langen Absätzen: Im Editor 6 Seiten, das PDF aus dem Editor hat Text auf den Seiten 1 bis 5.
  - `LW.serie.erzeuge` mit 2 Zeilen, dann der Weg von `alsPdf` (`fuerExport` + `LW.pdf.bytes`): 12 Seiten. Je Kopie steht nur auf Seite 1 Text (3202 Zeichen, gleich viel wie Editor-Seite 1). Die Seiten 2 bis 6 jeder Kopie sind leer.
  - Kein Hinweis. Neue Dokumente haben Textfluss standardmässig an (`16-rahmen.js:311-312`, Agent).
- **Ursache (gelesen):** Das Serien-Dokument bekommt neue Story-Kennungen und wird nie im Editor gemessen. `F.stand` ist nach Story-Kennung geschlüsselt.
- **Vorschlag:** `alsPdf` über «Als Dokument» führen oder offscreen messen; mindestens `F.stand` von den Ursprungs-Stories übernehmen. Bis dahin den Knopf bei Fluss-Dokumenten sperren, mit Grund.
- **Herkunft:** Agent Zusammenspiel (N1), von mir gemessen.
- **Gegenprüfung:** offen (B)

### SONST-Q02: Word- und PowerPoint-Rundreise macht Kasten-Lösungen zu sichtbarem Text, auch in der Fassung «Lernende» (Kandidat BUG, Sicherheit der Fassungen)
- **Ort:** `45-export-word.js:1104-1106`, `42-export-pptx.js:679-682`, `44-import-word.js` (kennt keine Lösungen)
- **Schwere:** hoch; kritisch, sobald danach eine Lernfassung entsteht
- **Symptom und Beleg (gemessen, t22):** Lehrfassung mit Kasten-Lösung als Word exportieren, wieder importieren, dann PDF «Lernende»: Die Lösung steht im PDF. `LW.fassung.hat(doc)` ist `false`, das Programm weiss nichts mehr von einer Lösung. Zusätzlich (t18): Ein Kasten wird zur Tabelle, beide Ausfüllfelder fehlen, der Importbericht nennt «1 Formularfeld» statt 2.
- **Vorschlag:** Beim Export eine Marke ablegen (IDEE-Q05), beim Import Lösungen und Felder zurückholen oder deutlich warnen.
- **Herkunft:** Agent Fehleingaben (R18-01), gemessen.
- **Gegenprüfung:** offen (B)

### SONST-Q03: Projektdatei: Bilder in Mustern und alle Lernpfad-Medien zeigen nach dem Übernehmen auf die alte Kennung (Kandidat BUG, erweitert SONST-01)
- **Ort:** `34-fassungen.js:284-305` (`medienAblegen`), `06-modell.js:274`, `67b-muster.js:302-313`, Typfilter `34-fassungen.js:278`
- **Schwere:** hoch (Agent: kritisch, weil das Programm die Projektdatei als Sicherung empfiehlt, `34-fassungen.js:362`)
- **Symptom und Beleg:**
  - **Gemessen (t24):** Musterbild (PNG) im Dokument. `alleVon` nimmt es in die Datei. Nach `projektPruefen` + `projektMedienAblegen` zeigt `doc.muster.mx.elemente[0].medienId` weiter auf die **alte** Kennung. Das Medium liegt unter einer neuen Kennung, auf die nichts verweist.
  - **Gelesen:** `medienAblegen` hängt nur `seite.aufnahme`, Rahmen, Blöcke und `master.elemente` um, nicht `doc.muster`, nicht `doc.lernpfad.medien`, nicht `master.posterId`.
  - **Gelesen:** Der Typfilter lässt SVG, GIF und WebP weg. Lernpfad-Symbole und «Frei gestalten» speichern diese roh (`59-lernpfad.js:104`, `49-lp-frei.js:1189`). SVG-Teil gemessen in t16 (SONST-01).
  - **Vermutet:** Auf demselben Gerät fällt es nicht auf, weil die alten Kennungen als «fremd» verknüpft werden (`34-fassungen.js:302-304`). Auf einem anderen Gerät oder nach geleertem Speicher fehlen die Bilder. Meldung: «Projektdatei übernommen».
- **Vorschlag:** Umhängen über einen gemeinsamen Durchlauf, der dieselben Stellen kennt wie `LW.medienIds` (mit Muster und Lernpfad). Typliste an die Ablage angleichen. Nach dem Übernehmen zählen, was fehlt (IDEE-Q03).
- **Herkunft:** Agent Datenverlust (DV-01), Muster-Teil gemessen, Lernpfad-Teil gelesen.
- **Gegenprüfung:** offen (B)

### SONST-Q04: Bilder nach einem Seitenumbruch und Musterbilder sind für alle Bildwerkzeuge gesperrt (Kandidat BUG, neue Orte zu BUG-10)
- **Ort:** `60-bilder.js:11-12` (`RAHMEN_BEKANNT`, `BLOCK_BEKANNT`), `:43` (`meldeZiel`)
- **Schwere:** hoch (Word-Import setzt `umbruch` auf Bilder absichtlich, `44-import-word.js:902-903`, gelesen)
- **Symptom und Beleg (gemessen, t24):** `LW.bilder.fremd(Bildblock mit umbruch)` ergibt `'umbruch'`, ein Bildrahmen mit `vonMuster` ergibt `'vonMuster'`. Das Bildwerkzeug zeigt dann «Dieses Bild trägt Zusatzdaten … hier gingen die Daten verloren» und tut nichts. `umbruch` entsteht auch über `06b-story.js:226-229` (Textfluss einschalten), `11-seiten.js:331`, `10-editor.js:780-786` (Agent, Stellen gelesen: 06b).
- **Vorschlag:** `umbruch` in `BLOCK_BEKANNT`, `vonMuster` und `eigen` in `RAHMEN_BEKANNT`. Dauerhaft: Feldregister (IDEE-Q08).
- **Herkunft:** Agent Zusammenspiel (N2), gemessen.
- **Gegenprüfung:** offen (B)

### SONST-Q05: Bild aus der Zwischenablage wird still verworfen (Kandidat UX/BUG, neben UX-08)
- **Ort:** `10-editor.js:1084-1087`; kein `clipboardData.items`/`getAsFile` im ganzen Code (Agent, Grep)
- **Schwere:** hoch (Bildschirmfotos sind Alltag)
- **Beleg (gemessen, t22):** PNG-Datei in der Zwischenablage, Einfügen in einen Absatz: 0 neue Medien, keine Meldung.
- **Vorschlag:** Dateien aus der Zwischenablage über `LW.medien.ausBlob` übernehmen; sonst mindestens melden.
- **Herkunft:** Agent Fehleingaben (R18-05), gemessen.
- **Gegenprüfung:** offen (B)

### SONST-Q06: Einfügen aus Google Docs ergibt einen einzigen fetten Absatz (Kandidat BUG)
- **Ort:** `10-editor.js:1022-1029` (prüft nur direkte Kinder auf Block-Tags), `00-kern.js:124`
- **Schwere:** hoch (Google Docs ist in Schulen verbreitet)
- **Beleg (gemessen, t22):** HTML im Muster von Google Docs (`<b style="font-weight:normal" id="docs-internal-guid-…">` um die Absätze) ergibt einen fetten Absatz mit `<br>`. Echte Zwischenablage aus Google Docs nicht geprüft, nur das Muster.
- **Vorschlag:** Die Google-Docs-Hülle erkennen und entfernen; Block-Tags auch in tieferen Ebenen suchen.
- **Herkunft:** Agent Fehleingaben (R18-02), gemessen (Muster).
- **Gegenprüfung:** offen (B)

### SONST-Q07: Schliessen während «Speichert …» warnt nicht; in der App gibt es gar keine Rückfrage (Kandidat BUG, Datenverlust)
- **Ort:** `16-rahmen.js:569` (`ungespeichert = false` vor Abschluss), `:725` (`offen` ohne Zustand `speichert`), `:727` (App kehrt vor der Rückfrage zurück)
- **Schwere:** hoch (Teil App); Teil «laufendes Speichern» eher mittel, weil das Fenster kurz ist
- **Beleg (gelesen, selbst nachgeprüft):** Zeilen wie angegeben. In der App fehlt die Rückfrage auch bei `fehler` und `konflikt`. Einen Schliess-Hook der App gibt es im Quellcode nicht (Agent, Grep).
- **Folge (vermutet):** Scheitert in der App das Speichern (Platte voll, Rechte), gehen beim Schliessen alle Änderungen seit dem letzten Erfolg ohne Warnung verloren. Im Konto-Modus kann die letzte Änderung beim Schliessen während des Speicherns verloren gehen; der alte Stand bleibt heil.
- **Vorschlag:** `offen` um `speichertGerade || LW.zustand.speicher === 'speichert'` erweitern; in der App über die Desktop-Schnittstelle eine Rückfrage bauen.
- **Herkunft:** Agent Datenverlust (DV-04), gelesen.
- **Gegenprüfung:** offen (B). Bitte die App-Hülle ansehen, die ich nicht hatte.

### SONST-Q08: Grosse Projektdateien lassen sich speichern, aber nicht mehr übernehmen (Kandidat BUG, Datenverlust)
- **Ort:** `34-fassungen.js:49-52` (Schreiben ohne Grenze), `:314`, `:317` (Lesen höchstens 40 MB, mit Kennwort 54 MB)
- **Schwere:** hoch
- **Beleg (gelesen, nachgeprüft):** Videos kommen als Base64 ganz in die Datei (`08-medien.js:110`). Zwei Videos von je etwa 18 MB ergeben über 40 MB. Beim Speichern kommt «Die Projektdatei ist gespeichert», erst beim Übernehmen «Die Datei ist zu gross». Nicht gemessen.
- **Vorschlag:** Beim Speichern die Grösse prüfen und warnen; Lese- und Schreibgrenze angleichen.
- **Herkunft:** Agent Datenverlust (DV-02).
- **Gegenprüfung:** offen (B)

---

## Funde mittel

| ID | Ort | Fund | Beleg | Herkunft | Kategorie |
|---|---|---|---|---|---|
| SONST-Q09 | `37-serie.js:210-223` | Serie auf Fluss-Dokument erzeugt N Stories `art:'haupt'`; «Textfluss ausschalten», Seite löschen/duplizieren behandeln Kopie 2..N falsch | **gemessen** (t24: 2 Hauptstories bei 2 Zeilen), Folgen vermutet | Agent N3 | BUG |
| SONST-Q10 | `37-serie.js:237-270` | Serie hängt `rahmen.anker.block` nicht um: alle Verankerungen gehen verloren | Agent (gelesen), nicht nachgeprüft | Agent N4 | BUG |
| SONST-Q11 | `69-seitenvorlagen.js:58-101` | Seitenvorlagen kennen keinen Textfluss: «Seite zurücksetzen» nimmt den Hauptrahmen aus der Kette, bei einseitigem Dokument wird der Text unsichtbar | Agent, nicht nachgeprüft | Agent N5 | BUG |
| SONST-Q12 | `67b-musteransicht.js`, `40-export-pdf.js:1983-2029` | Bei offener Musteransicht kennen PDF, Word, PPTX, Serie, Fassungen keinen `musterSeite`-Filter | Agent (Grep); ob die Menüs dann aktiv sind, ungeprüft | Agent N6 | BUG |
| SONST-Q13 | `06b-story.js:374-391` | «Projektdatei Modell 2» entfernt nur Stories; Muster und Ebenen bleiben (verlangen v3) | Agent, nicht nachgeprüft | Agent N7 | BUG |
| SONST-Q14 | `13-objekte.js:926-933`, `13d-ketten.js:21-30` | Verankerte Objekte lassen sich gruppieren und verketten; beim Weiterfliessen wird die Gruppe zerrissen | Agent, nicht nachgeprüft | Agent N8 | BUG |
| SONST-Q15 | `15-schau.js:342-349` | Präsentation zeigt geteilte Absätze im Textfluss vermutlich falsch | vermutet | Agent N11 | BUG |
| SONST-Q16 | `10-editor.js:1099-1100` | Eingefügte Absätze übernehmen alle die Formatvorlage an der Schreibmarke | **gemessen** (t22: alle u1) | Agent R18-03 | UX |
| SONST-Q17 | `00-kern.js:215`, `10-editor.js:1025,1096` | Tabelle aus Excel/Web wird zu klebendem Text («NameNote») | **gemessen** (t22) | Agent R18-04 | UX, neue Folge zu TEST-11 |
| SONST-Q18 | `00-kern.js:766` | Langer Titel schneidet den Fassungshinweis aus dem Dateinamen (Verwechslung Lehr/Lern) | Agent, nicht nachgeprüft | Agent R18-06 | UX |
| SONST-Q19 | etwa 34 `type=number`-Felder | «2,5» wird je nach Browser verworfen oder zu 0 | Agent; Safari vermutet | Agent R18-07 | UX |
| SONST-Q20 | `08-medien.js:173`, `:35-55` | HEIC nicht wählbar, GIF verliert Bewegung still, SVG wird gerastert | Agent, nicht nachgeprüft | Agent R18-11 | UX |
| SONST-Q21 | `08-medien.js:111`, `34-fassungen.js:52` | «Projektdatei gespeichert», auch wenn Medien fehlen (`catch` ohne Meldung) | **gelesen**, nachgeprüft | Agent DV-03 | BUG |
| SONST-Q22 | `04-ablage.js:479-486`, `16-rahmen.js:233` | Frühere Fassungen: bei grossen Dokumenten nur 3; der Stand beim Öffnen wird nie festgehalten | Agent, nicht nachgeprüft | Agent DV-05 | Datenverlust |
| SONST-Q23 | `16-rahmen.js:543,554-555` | Im Konflikt verwirft «Neu laden» die eigenen Änderungen ohne Fassung; ⌘S entscheidet den Konflikt still | Agent, nicht nachgeprüft | Agent DV-06 | Datenverlust |
| SONST-Q24 | `04-ablage.js:593-612`, `34-fassungen.js:325-328` | Abgebrochene Schreibvorgänge hinterlassen Medienreste, die nie aufgeräumt werden; Projektdatei-Fehler meldet «nichts verändert» | Agent (zwei Agenten unabhängig: DV-07, R18-08) | Agent | Datenverlust |
| SONST-Q25 | `77-aufnahme.js:223-231` | Zu lange oder nicht speicherbare Sprachaufnahme wird verworfen, kein Download (Video hat einen) | Agent, nicht nachgeprüft | Agent DV-08 | Datenverlust |
| SONST-Q26 | `04-ablage.js:58-64,249-250,608-648` | Zwei Fenster: `index`, `mi`, `fl-` ohne Generationsprüfung; gelöschtes Dokument kommt ohne Bilder zurück | Agent; Abläufe gelesen, Verlust vermutet | Agent DV-09 | Datenverlust |
| SONST-Q27 | `35-htmldossier.js:98-108` | HTML-Dossier im Original: keine Fassungen, keine Projektdatei; Befehle wirken vermutlich auf das zuvor offene Dokument | Agent | Agent DV-10, neue Folgen zu BUG-19/TEST-13 | Datenverlust |
| SONST-Q28 | `34-fassungen.js:466` | Projektdatei heisst «Kopie des ganzen Dokuments», enthält aber keine Fassungen, Bausteine, Einstellungen | Agent | Agent DV-11 | UX/Datenverlust |
| SONST-Q29 | `07-dossier.js:409-419`, `59-kasten.js:153-156` | Fassung «Alles» enthält Absätze «Nur Lehrperson», aber keine Kasten-Lösungen | **gemessen** (t20) | C | Konsistenz, zu SEC-09 |
| SONST-Q30 | `10d-fluss.js` | Geteilter Absatz: `.lw-geteilt` und `.lw-fortsetzung` tragen beide den vollen Text ohne `aria-hidden`; Vorlesehilfe liest doppelt | **gemessen** (t23) | Agent A11Y-01 | A11Y |
| SONST-Q31 | `10-editor.js` | Editor ohne Semantik: Überschrift u1 ist `<p>` ohne `role`/`aria-level`, Seiten ohne Rolle und Namen, Rahmen `role=textbox` ohne Namen | **gemessen** (t23, a11y.js) | Agent A11Y-02 | A11Y |
| SONST-Q32 | `02-ui.js` | Meldungen mit Knöpfen verschwinden nach Zeit (WCAG 2.2.1), F6 erreicht sie nicht | **gemessen** (t23: Knopf-Meldung mit 1500 ms nach 3 s weg) | Agent A11Y-03 | A11Y |
| SONST-Q33 | Dialog «Seiten sortieren» | Fokus geht nach jedem Pfeilklick verloren | Agent, nicht nachgeprüft | Agent A11Y-04 | A11Y |

## Funde niedrig (nur Agent, nicht nachgeprüft, ausser wo vermerkt)

| ID | Fund | Herkunft |
|---|---|---|
| SONST-Q34 | Lernpfad «Seite duplizieren» ohne neue Kennungen (`59-lp-einfuegen.js:663-678`) | N9 (niedrig bis mittel) |
| SONST-Q35 | Gruppe über mehrere Ebenen; Sperrmeldung nennt den falschen Weg (`13-objekte.js:378-381`) | N10 |
| SONST-Q36 | Desktop-Sicherung ist eine Datei je Dokument und wird überschrieben (`20-app.js:191,203`), ergänzt BUG-30 | DV-12 |
| SONST-Q37 | Kopfkommentar `41-bibliothek-plus.js:7` widerspricht der automatischen Leerung des Papierkorbs; keine Vorwarnung | DV-13 |
| SONST-Q38 | PowerPoint mit Kennwort wird als «alte .ppt-Datei» gemeldet (`46-import-pptx.js:19-20`) | R18-09 |
| SONST-Q39 | PDF mit Kopierschutz ohne Öffnen-Kennwort wird als «mit Passwort geschützt» abgelehnt (`43-pdfwerkstatt-kern.js:28-34`) | R18-10 (niedrig bis mittel) |
| SONST-Q40 | HTML-Import: UTF-16 abgelehnt, `<meta charset>` nicht ausgewertet (`48-import-html.js:29-40`) | R18-12 |
| SONST-Q41 | HTML-Import: Listenebenen auf 3 begrenzt (`48-import-html.js:265`), weitere Stelle zu BUG-26 | R18-13 |
| SONST-Q42 | Fachjargon aus dem Lernpfad-Import erreicht die Lehrperson («KeyError: 'viewbox'»), weitere Stelle zu SOLL-08 | R18-14 |
| SONST-Q43 | Dateiname: Steuerzeichen ausserhalb `\u0000-\u001f` werden nicht ersetzt (`00-kern.js:763`) | R18-15 |
| SONST-Q44 | A11Y-05 bis A11Y-12: Sperrgrund in der Werkzeugleiste nicht hörbar; falsches ARIA-Muster in Objekt-/Ebenenliste; Dokumentsprache fehlt in Editor und Word-Export; Lernpfad-Antwortfelder ohne Bezug; Rückfragen sagen nur den Titel an; Namensschilder nicht mit der Maus erreichbar; Platzhalter unter 4,5:1; eigene Schalter schwächer als Systemeinstellung | A11Y-05 bis 12 |

## Positive Befunde (gemessen)

- **Speicher voll (t19):** Den Browser-Speicher bis aufs letzte Byte gefüllt: klare Meldung, Status «Nicht gespeichert» mit «Erneut versuchen», der alte Stand bleibt intakt.
- **Kaputte Importe (t18):** Kaputte, leere und falsche Word-Dateien werden verständlich gemeldet, es entsteht kein halbes Dokument. Importe legen immer ein neues Dokument an (gelesen, Agent Datenverlust).
- **Grundbau Barrierefreiheit (a11y.js):** Bibliothek 9, Editor 131 Bedienelemente, alle mit zugänglichem Namen. Skip-Link, sichtbarer Fokus. Dialoge mit `role=dialog`, `aria-modal`, Fokusfalle, Esc und Fokus zurück. Meldungen in einer Live-Region.
- **Rückgängig (gelesen, Agent):** Vorlage, Design, Master, Muster, Seiten, Serienbrief, Suchen/Ersetzen laufen über `LW.aendern`. Fassung wiederherstellen legt vorher «Vor dem Wiederherstellen» ab.

## Widersprüche und Doppelungen zwischen A und B

| Punkt | Ergebnis | Beleg |
|---|---|---|
| SONST-05 (A) gegen `71-referent` (B) | A hat recht | gelesen, Details in `etappe-2-gegenpruefung-b.md` |
| ARCH-09 | niedrig, mit Vorbehalt Negativ-Cache | gelesen |
| TEST-17 und BUG-07 | derselbe Fund (beschädigte Bausteine-Sammlung lädt als leer) | **gemessen** t21 |
| BUG-22 und PERF-19 | doppelt | gelesen |
| SEC-09 | bestätigt, siehe SONST-Q29 | **gemessen** t20 |
| R18-08 und DV-07 | zwei Agenten fanden denselben Fund unabhängig → SONST-Q24 | Agent |
| NEU-01 (meine Gegenprüfung) | Offene Frage beantwortet: Kasten lässt sich über die Oberfläche in verkettete Rahmen und Präsentationen einfügen (`59-kasten.js:175-201` prüft keine Rahmenart). Neuer Ort: Serie-PDF | Agent (gelesen), nicht nachgeprüft |

## Ideen (`IDEE-`, gehen ohne Gegenprüfung an den Nutzer)

| ID | Idee | Löst | Kosten |
|---|---|---|---|
| IDEE-Q01 | **«Alles sichern / Alles zurückholen»:** eine Datei mit allen Dokumenten, Medien, Fassungen nach Wahl, Bausteinen und Einstellungen | Q28, BUG-04 | ein Befehl im Dialog «Sichern und Fassungen»; Grössenfrage (Q08) muss gelöst sein |
| IDEE-Q02 | **Speicherübersicht mit «Aufräumen»** (`A.speicherbedarf` gibt es schon ohne Oberfläche, `04-ablage.js:295-319`) | Q24 | ein Dialog; gelöscht wird nur, was keinen Verweis hat |
| IDEE-Q03 | **Bericht beim Übernehmen einer Projektdatei:** «38 Bilder übernommen, 2 fehlen» | Q03, Q21 | eine Meldung; `ui.bericht` gibt es |
| IDEE-Q04 | **Fassung «Stand beim Öffnen»** und Ausdünnung nach Alter statt «älteste weg» | Q22 | wenige Zeilen; mehr Speicher bei grossen Dokumenten |
| IDEE-Q05 | **Rundreise-Marke** in Word/PowerPoint (`docProps/custom.xml`): Import erkennt sie, holt Lösungen und Felder zurück oder warnt | Q02 | 1–2 Tage, Testmaterial nötig (TEST-09) |
| IDEE-Q06 | **Ein Einfüge-Kern für alle Quellen** (Google Docs, Word, Web, Excel, Bild) mit kurzer Meldung «übernommen / weggelassen» | Q05, Q06, Q16, Q17 | keine Funktion fällt weg; mittel |
| IDEE-Q07 | **`LW.kopieDokument`** als einzige tiefe Kopie, dazu ein Test gegen `JSON.parse(JSON.stringify(doc` ausserhalb | NEU-01, Q34, Q10 | klein für die Funktion, mittel für etwa 6 Aufrufer |
| IDEE-Q08 | **Feldregister** `LW.felder`: Module melden ihre Felder, BEKANNT-Listen und Migration lesen daraus | Q04, BUG-10 | etwa 1 Tag |
| IDEE-Q09 | **Kombinations-Rauchtest:** ein Fluss-Dokument mit Kette, Anker, Gruppe, Ebene, Muster, Kasten durch Serie, Export, Fassung V2 und Seitenvorlage; Invarianten prüfen | Q01, Q09–Q14 | 1–2 Tage; gehört zu Etappe 4 (Tests) |
| IDEE-Q10 | **Exportfilter zentral:** `musterSeite` in `fuerExport` entfernen | Q12 | etwa 1 Stunde plus Test |
| IDEE-Q11 | **Editor-Semantik in einem Schritt:** Überschriftenrollen, Rahmen- und Seitennamen, `aria-hidden` an Kopien, `lang` | Q30, Q31 | klein, etwa 30 Zeilen, nichts Sichtbares |
| IDEE-Q12 | **Meldungsverlauf:** die letzten 20 Meldungen mit Knöpfen, im F6-Ring | Q32 | klein |
| IDEE-Q13 | **Barrierefreier HTML-Export für Lernende** (es gibt heute keinen HTML-Export ausser dem Dossier 1:1; PDF ist nicht getaggt, UX-17) | Lernende mit Vorlesehilfe | mittel; als Format im vorhandenen Exportdialog, nicht als neuer Knopf |
| IDEE-Q14 | **Schalter «Hoher Kontrast»** neben «Ruhiger Modus» | A11Y | klein |
| IDEE-Q15 | **Hilfeseite «Was geht beim Austausch mit Word und PowerPoint verloren»**, verlinkt aus den Berichten; Bericht danach unter Datei abrufbar | Q02, Rundreise | klein |
| IDEE-Q16 | **Ein gemeinsames Zahlenfeld**, das Komma annimmt | Q19 | Vereinheitlichung von etwa 34 Stellen |
| IDEE-Q17 | **Rückfrage, bevor ein Stand verworfen wird** («Neu laden» hält den eigenen Stand als Fassung fest) | Q23 | ein Satz im Dialog, kein neuer Knopf |

## Was mir ausserdem aufgefallen ist

- Fällt die Konto-Ablage beim Start aus (`00-kern.js:724-740`), arbeitet die ganze Sitzung im Browser-Speicher. Dort angelegte Dokumente sind in der nächsten Konto-Sitzung unsichtbar, eine Übernahme gibt es nicht (Agent, gelesen). Für die Lehrperson sind sie «verschwunden».
- Benannte Fassungen («Vor dem Wiederherstellen», «Stand aus anderem Fenster») räumt das Programm nie auf (`04-ablage.js:481`, Agent).
- `verborgen` auf einem Kettenglied: Dessen Textanteil verschwindet in Editor und PDF, statt weiterzufliessen (Agent, Folge vermutet).
- Geschütztes Fluss-Dokument wird nach einer Schriftänderung beim Laden nicht neu verteilt (`10d-fluss.js:488-524`, Agent, vermutet, niedrig).
- In t24 enthielt der eingefügte Text `{{Name}}` als Klartext; das ist nicht die Feldsyntax der Serie und kein Fund, aber ein Hinweis, dass ich die Feldersetzung selbst nicht geprüft habe.
- Animationen sind headless nicht messbar, weil das Programm bei `navigator.webdriver` in den ruhigen Modus schaltet (gemessen). Für Tests von Etappe 4 wichtig.

## Was ich nicht geprüft habe und warum

- **Desktop-App:** Hülle, Schliessen, Datei-Ablage, `/_blob/`-Videos. Ich habe nur das Web-Bündel.
- **Konto-Modus** (`window.claude`): nicht verfügbar in der Kopie. Alle Konto-Aussagen sind gelesen oder vermutet.
- **Echte Zwischenablage** aus Google Docs, Word, Excel: nur nachgebaute HTML-Muster (Q06, Q17).
- **Safari, Firefox, Vorlesehilfen:** nur Chromium headless. Q19 (Komma) und die Ansage in Vorlesehilfen sind nicht gemessen.
- **Grosse Dateien** (Q08): nicht erzeugt, nur gelesen.
- **Alle mittleren und niedrigen Agenten-Funde ohne Vermerk «gemessen»/«nachgeprüft»:** aus Zeitgründen nicht selbst geprüft.
- **Nicht untersuchte Kombinationen** (Agenten): Fassungen-Vergleich × Muster, Lernpfad × Ebenen, Kasten × Serie mit Lösungsfeld, Handzettel/EPUB/Druckbogen auf `musterSeite`.
- **Leistung, Sicherheit, Architektur:** nicht Teil von #18; das haben A und B abgedeckt.

## Was ich für unklar halte

- Ob die Exportmenüs während der Musteransicht aktiv sind (Q12). Wenn nicht, sinkt die Schwere auf niedrig.
- Ob die Präsentation geteilte Absätze wirklich falsch zeigt (Q15); hängt vom Clipping ab.
- Wie ein älteres Programm Muster- und Ebenenfelder in einer v2-Datei behandelt (Q13).
- Ob die Schwere von Q03 kritisch ist: Der Fehler zeigt sich nur auf einem anderen Gerät oder nach geleertem Speicher, trifft dann aber genau den Fall, für den die Projektdatei gedacht ist.
- Ob Q04 hoch oder mittel ist: Es geht nichts verloren, aber die Bildwerkzeuge sind nach jedem Word-Import mit Bild nach Umbruch blockiert, mit einer Meldung, die das Falsche sagt.
- Wie oft Lehrpersonen zwei Fenster oder Geräte gleichzeitig nutzen (Q26).

## Gegenprüfung durch B

B trägt bei SONST-Q01 bis SONST-Q08 das Ergebnis ein: `bestätigt`, `verworfen` oder `unklar` (neutral gebriefter, frischer lesender Gegenprüfer + Querschnitts-Scan von B, 9.12.2026).

| ID | Gegenprüfung (B) | Begründung (gelesen/gemessen, B) |
|---|---|---|
| SONST-Q01 | **bestätigt** (`hoch`) | **gelesen:** `37-serie.js:191,210-223,447-461` vergibt neue Story-IDs und ruft `LW.pdf.bytes` ohne Editor-Messung auf; `10d-fluss.js:24-31` weist unbekannten Stories alle Blöcke dem ersten Rahmen zu → Folgeseiten leer. |
| SONST-Q02 | **bestätigt** (`mittel` bis `hoch`) | **gelesen:** `45-export-word.js:1104-1108` und `42-export-pptx.js:678-684` exportieren `p.loesung` ohne Fassungs-Metadaten; `44-import-word.js` / `46-import-pptx.js` stellen keine Lösungen/Fassungen her (`LW.fassung.hat` wird `false`). |
| SONST-Q03 | **bestätigt** (`kritisch`) | **gelesen (B):** `34-fassungen.js:278` verwirft SVG/GIF/WebP und `medienAblegen` (`:284-305`) schreibt weder `doc.muster`, `doc.lernpfad.medien`, `master.posterId` noch `doc.stories`-Medien-IDs um. Trifft genau den Sicherungs-/Gerätewechsel-Fall → Einschätzung `kritisch`. |
| SONST-Q04 | **bestätigt** (`hoch`) | **gelesen:** `umbruch` (u. a. aus `44-import-word.js:902-903`, `06b-story.js:226-229`) und `vonMuster` (`67b-muster.js:161`) fehlen in `BLOCK_BEKANNT`/`RAHMEN_BEKANNT` (`60-bilder.js:11-12`) → Bildwerkzeuge gesperrt. |
| SONST-Q05 | **bestätigt** (`hoch`) | **gemessen (B):** Projektweiter Scan über alle 153 JS-Dateien: 0 Treffer für `clipboardData.items`/`getAsFile`. `10-editor.js:1080-1088` liest nur Text/HTML und verwirft Bilder aus der Zwischenablage still. |
| SONST-Q06 | **bestätigt** (`mittel` bis `hoch`) | **gelesen:** `10-editor.js:1022-1031` prüft nur direkte Kinder auf `BLOCKTAGS`; `<b style="font-weight:normal">` um `<p>` wird nicht zerlegt, `00-kern.js:124` behält `<b>` → ein fetter Absatz mit `<br>`. |
| SONST-Q07 | **bestätigt** (`mittel`, App-Teil `unklar`) | **gelesen:** `16-rahmen.js:569` setzt `ungespeichert = false` vor Abschluss, `:722-729` prüft weder `speichertGerade` noch `speicher === 'speichert'` und kehrt bei `LW.app.da()` sofort zurück. Ob die native App-Hülle das Schliessen abfängt, ist ohne App-Code **unklar**. |
| SONST-Q08 | **bestätigt** (`hoch`) | **gelesen:** `34-fassungen.js:49-52,179-181` speichert ohne Grössenprüfung (Videos als Base64 via `08-medien.js:110`), `:314,317` lehnt beim Laden >40 MB (>54 MB verschlüsselt) ab. |
| NEU-01 (aus #9) | **bestätigt** (`hoch`) | **gelesen:** `59-kasten.js:153-157` erzeugt via `JSON.parse(JSON.stringify(doc))` eine Kopie ohne den nicht-aufzählbaren `r.bloecke`-Getter (`06b-story.js:77-81`), sodass `10-editor.js:110` beim PDF-Export einer Präsentation mit Kasten+Lösung in einer Kette (`alle`) abstürzt. |
