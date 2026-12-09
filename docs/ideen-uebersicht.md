# Ideen-Übersicht für das Lernwerkzeug

## 1. Kopf

**Zweck.** Diese Datei sammelt alle sinnvollen Weiterentwicklungen und fehlenden Funktionen des Lernwerkzeugs an einem Ort. Die Lehrperson wählt daraus selbst aus, was sie haben will. Es wird nichts davon gebaut, bis sie es ausdrücklich beauftragt.

**Stand.** 9.12.2026, abgeglichen mit `main` aa250eb. Seither kam U1c dazu (`main` 9ff9abb). Auf `main` liegen damit T1, K1, K2, U1a, F1, F3, F2, S1, P1, U1b, U2a, A1b, U3a und U1c. Als Pull-Request offen sind U4 und U2c. Im Bau sind U2b und U2d. Geplant sind U3b, A1a und F3b.

**Wie die Datei entstand.** Vier Hilfsprogramme (Subagenten) haben den Programmcode gelesen und je einen Bericht geschrieben. Nichts wurde im Browser ausprobiert. Der Aufwand ist überall geschätzt, nicht gemessen. Beim Zusammenstellen wurde jede Idee der Kurzliste und viele weitere gegen `origin/main` nachgeprüft (Suche im Programmcode mit `git grep`). Wo das nicht geschah, steht in der Spalte «Beleg»: «Subagent, nicht nachgeprüft». Wo es geschah, steht «grep main» mit Datei und Zeile (Zeilen beziehen sich auf `origin/main` aa250eb).

**Legende Aufwand.** klein = Stunden bis 1 Tag. mittel = einige Tage. gross = über eine Woche.

**Legende Stand.** neu = erst in dieser Übersicht genannt. bekannt seit Etappe 3 = stand schon in der Liste «Optionale Ideen». geplant (Paket X) = ein Paket ist beschrieben, aber nicht gebaut. gebaut (Paket X) = auf `main`. in Arbeit = Paket wird gerade gebaut oder liegt als offener Pull-Request vor.

**Lesehilfe.** [LEHR] heisst: Die Idee berührt Inhalte, die nur die Lehrperson sehen darf (Lösungen, Notizen, Kommentare). Dort darf nie etwas unbemerkt zu den Lernenden oder an Claude gehen.

---

## 2. Auf einen Blick: 15 Ideen mit dem besten Verhältnis von Nutzen zu Aufwand

Bezug zu den Schmerzpunkten der Lehrperson (`docs/antworten-nutzer.md`): Langsamkeit, zu viele Knöpfe beim Einfügen, «alles selbst überarbeiten», Zweifel am Zusammenspiel, bessere Vault-Bausteine, Claude-Konnektor. Vorgabe: einfach bleiben, nichts wegnehmen. Darum stehen hier vor allem Ideen, die vorhandene Bausteine verbinden und keinen neuen Knopf brauchen.

| Nr. | Idee in einem Satz | Nutzen | Aufwand | Warum jetzt | Schmerzpunkt |
|---|---|---|---|---|---|
| D-04 | Vor dem Export für Lernende prüfen, ob Wörter wie «Lösung» oder «Musterlösung» offen im Text stehen, mit Sprung zur Stelle. | Schützt vor dem peinlichsten Fehler: Lösungen im Arbeitsblatt der Lernenden. | klein | Nur eine Textsuche plus Dialog. Der Export filtert heute nur, was markiert ist. | Durchdachtheit, Vertrauen |
| I-05 | In der Fehlermeldung beim Speichern neben «Erneut versuchen» einen Knopf «Jetzt als Projektdatei sichern». | Die Arbeit ist auch bei vollem oder unerreichbarem Speicher gerettet. | klein | Ein Knopf, der Befehl dahinter existiert. | Vertrauen |
| G-02, D-12 | Text markieren, «Lücke setzen»: In der Lernendenfassung erscheint eine Linie, die Lösung bleibt in der Lehrfassung. | Lückentexte sind in der Berufskunde Alltag. | klein bis mittel | Der Mechanismus (Fassungen) steht schon, es fehlt der direkte Weg. Kann als Eintrag in ein bestehendes Menü. | Zu viele Schritte |
| D-01 | Alle Lösungen in Aufgabenreihenfolge als eigenes Blatt (Korrekturschlüssel). | Keine Lösungen von Hand zusammenkopieren. | mittel | Die Lösungen sind schon im Modell, nur die Sammelausgabe fehlt. | Wiederkehrende Arbeit |
| D-02, D-03, D-10 | Punkte je Aufgabe, Teilpunkte im Erwartungshorizont, daraus Summe und Notenschlüssel. | Eine Prüfung ist in einem Arbeitsgang gebaut und die Summe stimmt. | mittel | Grösste Lücke im Bereich Lernkontrolle: Es gibt keinerlei Punktelogik. | Wiederkehrende Arbeit |
| I-01, IDEE-Q01 | Ein Knopf sichert alle Dokumente samt Bildern und Bausteinen, mit Erinnerung nach 14 Tagen. | Ein Absturz oder Gerätewechsel kostet nicht das ganze Material. | mittel | Heute gibt es nur Einzeldateien. Der grösste vermeidbare Verlust. | Vertrauen |
| I-02, IDEE-06 | Ein Klick erzeugt für ein Dokument PDF für Lernende, PDF mit Lösungen, Word und Projektdatei zusammen. | Statt fünf Exporten ein Klick vor dem Unterricht. | mittel | Alle Exporte laufen schon als Funktionen. Wartet am besten auf F3b. | Zu viele Buttons |
| I-03, IDEE-Q06 | Einfügen aus Word, Web oder Claude behält Überschriften, Listen und Tabellen. | Texte werden ohne Nacharbeit zu gegliederten Dokumenten. | mittel | Die Rechenteile entstehen schon in U2d (Tabellen) und U3a (Vault). | Einfügen, «automatisch» |
| G-01, I-13 | Eigenes Dokument oder eigene Seite als Vorlage speichern, die beim Anlegen erscheint. | Der immer gleiche Kopf oder die Prüfungsseite muss nicht jedes Mal neu gebaut werden. | mittel | Ablage und Anwenden bestehen bei Bausteinen und Vorlagenpaketen. | Wiederkehrende Arbeit |
| G-14 | Folie ausblenden (in Vorführung und Export überspringen). | Reserve- und Lösungsfolien bleiben im Satz, ohne dass man sie löscht. | klein | Ein Kennzeichen an der Seite, in drei Stellen auswerten. | «Alles selbst überarbeiten» |
| D-14 | Die Seite «Lerncheck» mit «Ich kann …»-Zeilen und Ankreuzfeldern aus den Lernzielen des Dokuments erzeugen. | Der Lerncheck passt immer zu den Lernzielen, kein Abschreiben. | klein | Seitenvorlage und Lernziele gibt es beide, nur die Verbindung fehlt. | Wiederkehrende Arbeit |
| D-13 | Im Vault-Treffer «Als Lernziele übernehmen». | Lernziele und K-Stufen stimmen mit dem Lehrplan überein, ohne Abtippen. | klein | Der Leser für Lernziele ist da, U3a liefert die Vorschau. | Vault besser nutzbar |
| G-05 | Countdown-Objekt auf der Folie, mit Signal am Ende. | Arbeitsphasen sind für alle sichtbar, kein zweites Gerät. | klein bis mittel | Die Referentenansicht hat schon eine Stoppuhr. | Neue Werkzeuge |
| G-08 | Schwarzweiss-Vorschau und Warnung, wo nur die Farbe etwas unterscheidet. | Der Schulkopierer druckt schwarzweiss. Man sieht es vorher. | klein bis mittel | Vorschau per Anzeigefilter, Regel im Prüfwerkzeug. | Neue Werkzeuge |
| I-24 | Beim Öffnen eines Dokuments zur zuletzt bearbeiteten Seite springen. | Beim 162-Seiten-Dossier nicht jedes Mal von Seite 1 beginnen. | klein | Der Wert «zuletzt» wird heute dreimal geschrieben und nie gelesen. | Langsamkeit |

**Wichtig, aber gross und darum nicht in der Kurzliste:** G-03 (Zellen verbinden und teilen, Zellbereich markieren). Das trifft den Wunsch «alles selbst überarbeiten» direkt, kostet aber über eine Woche.

---

## 3. Alle Ideen nach Bereich

Spalte «Hängt ab von» nennt Dateien oder Pakete, die berührt werden. Dateien liegen unter `ziel/src/js/`.

### A. Gestalten und Schreiben (26 Zeilen)

| Nr. | Idee | Nutzen für die Lehrperson | Heute vorhanden? | Aufwand (geschätzt) | Hängt ab von | Stand | Beleg |
|---|---|---|---|---|---|---|---|
| G-01, I-13 | Eigenes Dokument oder eigene Seite als Vorlage speichern. Sie erscheint im Dialog «Neues Dokument» und bei «Seite aus Vorlage». | Immer gleiche Kopfbereiche und Prüfungsseiten ohne Kopieren und Leerräumen. | Teilweise. Vorlagenpakete und 16 Seitenvorlagen sind fest im Code. «Kopie anlegen» und «Kopie für neue Klasse» gehen als Umweg. | mittel | `68b-vorlagenpakete.js`, `69-seitenvorlagen.js`, `57-bausteine.js`, `04-ablage.js` | neu | grep main: kein Treffer für eigene Vorlage speichern; `68b-vorlagenpakete.js:324` nur Vorlage je Layout. Subagent für den Rest, nicht nachgeprüft. |
| G-02, D-12 | Lücke mit einem Klick setzen. Lernendenfassung zeigt Linie gleicher Länge, Lehrfassung die Lösung. Optional Wortliste und Auswahlliste. | Lückentexte und Zuordnungen sind die häufigsten Übungen. | Teilweise. «Nur Lehrperson» wird in der Lernendenfassung zur Linie. Kein Knopf «Lücke», keine Wortliste. Lücken mitten im Satz als Feld sind «bewusst nicht drin». | klein bis mittel für den Knopf, gross für echte Felder im Satz | `56-fassung.js`, `07-dossier.js`, `36-felder.js`, `14c-band-daten.js`, Exporte [LEHR] | neu | grep main: `36-felder.js:3` («Nicht drin (bewusst): Lücken mitten im Satz … Auswahllisten»); kein Treffer für «Lücke setzen». |
| G-03a | Befehle «Zellen verbinden» und «Zellen teilen». | Tabellen frei gestalten. | Nein. U2a hat bewusst nur Zeilen und Spalten bei schon verbundenen Zellen gebaut (Variante A, Frage 4). Verbundene Zellen aus Word-Dateien bleiben erhalten. | mittel | `30-tabellen.js`, drei Exporte. Berührt die Entscheidung zu U2a. | neu (Variante B aus Frage 4 von Runde 2) | grep main: `30-tabellen.js:6` (Meldung «Zeilen und Spalten kannst du ändern. Sortieren geht nur ohne verbundene Zellen»); kein Befehl «verbinden» für Zellen; `docs/SPEC-runde-2.md` U2a Ziel 4. |
| G-03b | Zellbereich markieren (Ziehen oder Umschalt+Klick), dann Füllung, Rahmen, Ausrichtung auf den ganzen Bereich. Dazu Knöpfe für Zellfüllung und Zellrahmen. | Tabellen sind das Hauptgestaltungsmittel von Arbeitsblättern. | Teilweise. Zellenformat (Füllung, Schrift, Linie) nur über den Formatdialog. Eine Markierung über mehrere Zellen wird mit Hinweis blockiert. | gross | `30-tabellen.js`, `10-editor.js`, `06c-kaskade.js`, `13i-objektformate.js`, Exporte | neu | grep main: `30-tabellen.js:733` (Hinweis «Die Markierung geht über mehrere Zellen»), `06c-kaskade.js:561` (Zellenformat). |
| G-03c | Zeilen und Spalten einfügen oder löschen bei verbundenen Zellen. | Tabellen aus Word bleiben bearbeitbar. | Ja. | | | gebaut (Paket U2a) | grep main: `30-tabellen.js:6`; Commit 362cb9f. Siehe Abschnitt 4. |
| G-04 | Tabulatoren mit Füllzeichen (Punktlinie, Linie) über Lineal und Tab-Taste. | Ausfüllzeilen, Stundenpläne und Listen ohne Leerzeichen-Ketten. | Nein. Nur intern in Word-Verzeichnissen. Lineal sagt «Tabstopps warten auf Kern». | mittel bis gross | `06-modell.js`, `79-lineal.js`, `10-editor.js`, Word, PDF | neu | grep main: `79-lineal.js:10`. |
| G-05 | Countdown-Objekt auf der Folie («Gruppenarbeit: 10 Minuten») mit Signal am Ende. | Zeitgeführte Arbeitsphasen ohne Zweitgerät. | Nein. Stoppuhr nur in der Referentenansicht. | klein bis mittel | `15-schau.js`, `73-animationen.js`, `74-medien.js`, `42-export-pptx.js` | neu | grep main: `71-referent.js:3,43` (Stoppuhr), kein Treffer für Countdown. |
| G-06 | Freihand-Skizze im Editor (Stift oder Finger, Farbe, Stärke, Radierer). | Skizzen und Einkreisen, besonders mit iPad. | Teilweise. Der Zeichnungs-Rahmen und alle drei Exporte können Striche, aber nur die Vorführung erzeugt sie. | mittel | `75-zeichnen.js`, `58-werkzeugleiste.js`, `13-objekte.js` | neu | grep main: `58-werkzeugleiste.js:141` («Vorführung mit Stift starten»). Rest Subagent, nicht nachgeprüft. |
| G-07 | Aus der Gliederung Folien erzeugen und Folien als Dokument ausgeben. | Wer zuerst schreibt, bekommt den Foliensatz fast fertig. | Nein. Gliederung ist nur Navigation. | mittel bis gross | `54-navigation.js`, `66-folien.js`, `76-handzettel.js` | neu | Subagent, nicht nachgeprüft. |
| G-08 | Schwarzweiss-Vorschau und Export mit Warnung, wo nur die Farbe unterscheidet. | Der Kopierer druckt schwarzweiss, Ampeln und Markierungen verschwinden sonst. | Nein. | klein bis mittel | `40-export-pdf.js`, `38-barrierefrei.js`, `19b-statusleiste.js` | neu | grep main: kein Treffer für graustufen, schwarzweiss, kopierer. |
| G-09 | Bildkorrekturen (Helligkeit, Kontrast, Graustufen) und Zuschnitt auf Form (Kreis). | Scans werden kopierfähig, Porträts sauber. | Teilweise. Zuschneiden, Drehen, Eckenradius ja. Filter und Formmaske nein. | mittel | `60-bilder.js`, `08-medien.js`, `13c-rahmenstil.js` | neu | grep main: kein Treffer für helligkeit an Bildern (nur `38-barrierefrei.js:45` für Kontrast). |
| G-10 | Absatzrahmen und Absatzschattierung direkt am Absatz. | Merksätze umrahmen ohne eigene Formatvorlage. | Teilweise. In Formatvorlagen ja, am einzelnen Absatz nein. PowerPoint kennt es nicht. | mittel | `47-direktformat.js`, `12-text.js`, `14i-band-befehle.js`, Word, PPTX | neu | grep main: `14i-band-befehle.js:9`, `42-export-pptx.js:230`. |
| G-11 | Verbindungslinien, die an Formen haften und mitwandern. | Prozesse und Organigramme frei bauen und umbauen. | Teilweise. Formen und Linien frei, keine Haltepunkte. | gross | `62-formen.js`, `13-objekte.js`, `13h-gruppen.js` | neu | grep main: `62-formen.js:4` («Nicht gebaut: Punkte der Form ziehen, Verlauf, Schatten»). |
| G-12 | Farbwahl: zuletzt benutzte Farben, Pipette vom Bildschirm, eigene Schulfarben. | Einheitliche Farben ohne Hex-Codes. | Teilweise. Nur sechs Designrollen und «Andere Farbe». «Pipette» in `13c-rahmenstil.js` meint Gestaltung kopieren. | klein | `14-band.js`, `13c-rahmenstil.js`, `12-text.js` | neu | grep main: kein Treffer für EyeDropper; `13c-rahmenstil.js:283,313` ist etwas anderes. |
| G-13 | Spalten-Knopf: Rahmen in 2 oder 3 Spalten teilen (verkettete Rahmen). | Infoblätter und Glossare in Spalten. | Teilweise. Ketten von Hand, kein Befehl «Spalten». | klein bis mittel | `13d-ketten.js`, `10d-fluss.js`, `14c-band-daten.js` | neu | Subagent, nicht nachgeprüft. |
| G-14 | Folie ausblenden und Folien zu Abschnitten gruppieren. | Reserve- und Lösungsfolien bleiben im Satz. | Nein. | klein | `11-seiten.js`, `15-schau.js`, `42-export-pptx.js`, `46-import-pptx.js` | neu | grep main: kein Treffer für ausgeblendete Folien in `15-schau.js`, `11-seiten.js`. |
| G-15 | Bild beschriften mit nummerierten Marken, Hinweislinien und automatischer Legende. | Beschriftete Abbildungen sind Alltag in der Betreuung. | Nein. Einzelteile da, kein Marken-Stempel mit Zähler. | mittel | `62-formen.js`, `13h-gruppen.js`, `60-bilder.js` | neu | Subagent, nicht nachgeprüft. |
| G-16 | Getaggtes PDF (Struktur, Alternativtexte) und Prüfung der Lesereihenfolge. | Screenreader und Vorlesetools der Lernenden funktionieren. | Teilweise. Titel, Sprache, Lesezeichen ja, kein Strukturbaum. | gross | `40-export-pdf.js`, `38-barrierefrei.js` | neu | Subagent, nicht nachgeprüft. |
| G-17 | Tabelle in Diagramm umwandeln. | Notenspiegel und Messwerte nicht doppelt abtippen. | Teilweise. Diagramme haben einen eigenen Datendialog. | klein bis mittel | `84-diagramme.js`, `30-tabellen.js` | neu | grep main: kein Weg Tabelle zu Diagramm (kein Treffer). |
| G-18 | Schatten und Farbverlauf für Formen und Rahmen. | Folien wirken gestaltet. Nutzen vermutlich gering. | Nein. | mittel | `62-formen.js`, `13c-rahmenstil.js`, drei Exporte | neu | grep main: `62-formen.js:4`. |
| G-19 | Zeilennummern am Rand für Fachtexte. | Aufgaben können auf «Zeile 12 bis 15» verweisen. | Nein. | mittel | `10-editor.js`, `40-export-pdf.js`, `45-export-word.js` | neu | grep main: kein Treffer für Zeilennummer. |
| G-20 | Formel mitten im Satz und in Word bearbeitbare Formel. | Dosierungen und Prozent im Satz. Vermutlich selten gebraucht. | Teilweise. Formel nur als Bildblock. | mittel bis gross | `85-formeln.js`, `10-editor.js` | neu | grep main: `85-formeln.js:5`. |
| G-21 | Hintergrundbild für Seite oder Folie in einem Schritt. | Titelseiten ohne Handarbeit. | Teilweise. Über Rahmen, Sperre und Ebene möglich. | klein | `21b-seitengestalt.js`, `60-bilder.js`, `13f-ebenen.js` | neu | Subagent, nicht nachgeprüft. |
| G-22 | Eingabehilfen: «1. » oder «- » am Zeilenanfang wird Liste, «->» wird Pfeil. | Schnelleres Schreiben ohne Klick auf das Band. | Unklar. Autotext und Autokorrektur gibt es. Listen-Autoformat nicht ausprobiert. | klein, falls es fehlt | `10-editor.js`, `88-sprache.js` | neu | grep main: kein Treffer für Listen-Autoformat im Editor; Verhalten im Browser nicht geprüft. |
| IDEE-06 (Teil) | Schreiblinien und Karo als Hintergrund oder Baustein. | Arbeitsblätter zum Beschriften. | Nein. | klein bis mittel | `59-kasten.js`, `69-seitenvorlagen.js` | bekannt seit Etappe 3 | Subagent, nicht nachgeprüft. In `docs/SPEC.md` Liste für später. |
| IDEE-05 (B) | Formen im Eigenschaften-Panel bearbeiten. | Formen ohne Dialog ändern. | Nein. In U2b ausdrücklich ausgeschlossen. | mittel | `62-formen.js`, `17-panel.js` | bekannt seit Etappe 3 | `docs/SPEC-runde-2.md` Abschnitt 5 (Liste für später). Nicht nachgeprüft. |

### B. Unterricht und Didaktik (25 Zeilen: 23 Ideen D-, dazu IDEE-06 Zeitbilanz-Chip und IDEE-04)

| Nr. | Idee | Nutzen für die Lehrperson | Heute vorhanden? | Aufwand (geschätzt) | Hängt ab von | Stand | Beleg |
|---|---|---|---|---|---|---|---|
| D-01 [LEHR] | Lösungsblatt auf Knopfdruck. «Korrekturschlüssel» nur für die Lehrperson. «Selbstkontrollblatt» für Lernende nur auf ausdrückliche Wahl. | Lösungen müssen nicht von Hand in ein zweites Dokument. | Teilweise. Lösungen je Seite und Vorschau Lehrfassung. Kein Sammelblatt, kein Export nur der Lösungen. | mittel | `70-notizen.js`, `56-fassung.js`, `07-dossier.js`, Paket F3b | neu | grep main: kein Treffer für Loesungsblatt, Korrekturschl, Selbstkontrollblatt. Ob ein Selbstkontrollblatt gewollt ist, ist offen. |
| D-02 | Punkte je Aufgabe im Kasten, Übersicht mit Summe, Hinweis auf Aufgaben ohne Punkte. | Prüfungen sind in einem Arbeitsgang gebaut. | Nein. | mittel | `59-kasten.js`, `80-pruefregeln.js`, drei Exporte | neu | grep main: kein Treffer für punktzahl, maxPunkte. |
| D-03 [LEHR] | Erwartungshorizont als Liste «Antwort und Punkte». | Korrektur wird gleichmässig. | Nein. Lösung ist ein einzelner Text. | mittel | `59-kasten.js`, D-02 | neu | grep main: kein Treffer für erwartungshorizont. |
| D-04 [LEHR] | Warnung «Lösung liegt offen» vor dem Export: Textsuche nach unmarkierten Lösungswörtern, Kommentaren, Notizen. | Schützt vor Lösungen im Lernendenblatt. | Teilweise. Der Export filtert zuverlässig, was markiert ist. Keine Prüfung auf Unmarkiertes. | klein | `56-fassung.js`, `17-panel.js`, `80-pruefregeln.js` | neu (U4 deckt nur den Claude-Weg, nicht den Export) | grep main: kein Treffer für «liegt offen» oder unmarkiert. |
| D-05 [LEHR] | Kontrollanzeige «Was geht an Claude»: Zähler und Schalter für Lehrpersonen-Inhalt, Notizen, Namen. | Die Lehrperson sieht und steuert, was Claude bekommt. | Teilweise. Der Dialog zeigt den Text vor dem Senden. Der Kontext kennt «Nur Lehrperson» heute nicht. | klein bis mittel | `90-hilfe-adapter.js`, `92-hilfe.js`, `56-fassung.js` | in Arbeit (Paket U4) | grep main: kein Treffer für fassung, lehr oder notiz in `90-hilfe-adapter.js`. U4 filtert den Kontext immer nach «Lernende» (`SPEC-runde-2.md` U4 Ziel 3). Die Zähleranzeige mit Schalter ist darin nicht enthalten (Restidee). |
| D-06 | Übersicht Lernziel mal Aufgabe mal K-Stufe, mit Warnung bei Lücken. | Lücken sind sichtbar, bevor das Dossier fertig ist. | Teilweise. Dialog «Lernziele-Abdeckung» zeigt nur ja oder nein. | mittel | `80-pruefregeln.js`, `80-pruefregeln-daten.js`, `11-seiten.js` | neu | grep main: `80-pruefregeln.js:494` (Leser), `:734` (Abdeckung). |
| D-07 [LEHR] | Aufgabenbank mit Merkmalen (Lernsituation, K-Stufe, Zeit, Punkte) und Filter. | Aufgaben wandern von Klasse zu Klasse, ohne Suchen. | Teilweise. Bausteine speichern Blöcke ohne Merkmale. | mittel | `57-bausteine.js`, `04-ablage.js`, `59-kasten.js` | neu | Subagent, nicht nachgeprüft. Offen, wie Bausteine mit Kasten-Lösungen umgehen. |
| D-08 | Niveau-Fassungen «Basis / Standard / Erweitert» neben «Lehrperson/Lernende». | Ein Dossier für mehrere Niveaus. | Teilweise. Kästen «Hilfe» und «Schneller fertig». U4 bringt eine Claude-Vorlage «Differenzierung erzeugen». | gross | `07-dossier.js`, `56-fassung.js`, drei Exporte | neu (U4 deckt nur den Claude-Teil) | grep main: kein Treffer für differenzier; `59-kasten-daten.js:49` (Kasten «Hilfe»). |
| D-09 [LEHR] | Verlaufsplan als Tabelle aus Zeit, Sozialform, Phase der Auftragsköpfe. | Planung wird nicht doppelt geführt. | Teilweise. Daten liegen im Auftragskopf, keine Ausgabe. | mittel | `80-pruefregeln.js`, `30-tabellen.js` | neu | Subagent, nicht nachgeprüft. |
| D-10 [LEHR] | Notenschlüssel aus Punktesumme, linear, mit wählbarer Rundung. | Der Schlüssel steht in der Prüfung, nicht von Hand gerechnet. | Nein. | klein bis mittel | D-02, `30-tabellen.js` | neu | grep main: kein Treffer für Notenschl. |
| D-11, I-17 | Mehrere ausgefüllte PDF-Formulare einlesen, in einer Tabelle auswerten, als CSV speichern. | Man sieht, wo die Klasse unsicher ist. Rückläufe sind eine Übersicht. | Teilweise. Einzelne PDF lesen und füllen in der PDF-Werkstatt. | mittel | `43-pdfwerkstatt-kern.js`, `36-felder.js`, `30-tabellen.js` | neu | Subagent, nicht nachgeprüft. Namen bleiben lokal, nie an Claude. |
| D-13 | Im Vault-Treffer «Als Lernziele übernehmen». | Lernziele und K-Stufen ohne Abtippen. | Teilweise. Der Dialog versteht Zeilen wie «2.1 … (K3)», Eingabe nur von Hand. | klein | `31-vault-suche.js`, `80-pruefregeln.js` | neu | grep main: `80-pruefregeln.js:494,760`. Ob die Vault-Notizen das erwartete Format haben, ist nicht geprüft. |
| D-14 | Lerncheck-Seite automatisch aus den Lernzielen. | Passt immer zu den Lernzielen. | Teilweise. Seitenvorlage und Lernziele da, nicht verbunden. | klein | `69-seitenvorlagen.js`, `11-seiten.js`, `59-kasten.js` | neu | grep main: `11-seiten.js:561` (Ziele), kein Treffer für Verbindung. |
| D-15 [LEHR] | Vault-Aufgabe als Kasten mit getrenntem Lösungsfeld. | Lösungen aus dem Vault erreichen Lernende nicht aus Versehen. | Teilweise. U3a fügt Vault-Text als Blöcke ein, nicht als Kasten. «Vault-Treffer direkt als Kasten» steht in der Liste für später. | klein bis mittel | `31-vault-suche.js`, `59-kasten.js` | neu (Teilstück gebaut mit U3a) | grep main: `31-vault-suche.js:646`; `SPEC-runde-2.md` Abschnitt 5 (Liste für später). |
| D-16 | Beurteilungsraster als Baustein: Kriterien mal Stufen mit Punkten. | Offene Aufträge bekommen ein verständliches Raster. | Nein. Tabellen und Skala-Kasten vorhanden. | mittel | D-02, `30-tabellen.js` | bekannt seit Etappe 3 (IDEE-06, Rubrik-Kasten) | `SPEC.md` Liste für später. Subagent, nicht nachgeprüft. |
| D-17 | Lesbarkeit je Auftrag mit Zielwert und Ampel. | Aufgabentexte gezielt vereinfachen. | Teilweise. Flesch und Wiener Sachtextformel für Markierung oder Dokument. | klein | `88-sprache.js`, `80-pruefregeln.js` | neu | grep main: `88-sprache.js:49`. |
| D-18 | Lernkarten aus Glossar, Tabelle oder Liste als Druckbogen. | Karten für Fachbegriffe ohne Zusatzprogramm. | Nein. Seriendruck und Druckbogen als Bausteine da. | mittel | `37-serie.js`, `11b-bogen.js` | bekannt seit Etappe 3 (IDEE-06, Lernkarten-Spalten) | Subagent, nicht nachgeprüft. |
| D-19 | Hilfen in Stufen (Tipp, Ansatz, Lösungsweg), digital zum Aufdecken. | Lernende holen sich nur so viel Hilfe, wie sie brauchen. | Teilweise. Ein einzelner Kasten «Hilfe». | mittel | `59-kasten.js`, `10-editor.js` | neu | grep main: `59-kasten-daten.js:49-50`. |
| D-20 [LEHR] | Claude baut eine Aufgabe als Kasten mit Lösung im Lösungsfeld, mit Vorschau. | Fertige Bausteine statt Fliesstext. | Teilweise. U4 bringt «Musterlösung entwerfen» und Kästen im Kontext. Neue Blöcke einfügen kommt nicht vor. | mittel bis gross | U4, `91-hilfe-auftraege.js`, D-05 | neu (U4 deckt nur Teile) | `SPEC-runde-2.md` U4 Ziel 1 und 3. |
| D-21 | Dokumentwerte (Klasse, Lernsituation, Datum) einmal setzen und überall einsetzen. | Neue Klasse in einer Minute statt zehn. | Teilweise. Kopfzeile kennt {titel}, {datum}, {seite}. Keine Klasse. | mittel | `51-kopffuss.js`, `07-dossier.js`, `37-serie.js` | neu | grep main: `07-dossier.js:176,181` (Platzhalter). |
| D-22 [LEHR] | Durchführungsnotiz mit Datum und Klasse, beim Öffnen sichtbar. | Erfahrungen gehen nicht verloren. | Teilweise. Notizen je Seite, keine Datierung. | klein | `70-notizen.js`, `96-kommentare.js` | neu | Subagent, nicht nachgeprüft. |
| D-23 [LEHR] | Claude schlägt eine Rückmeldung zu einer Lernendenantwort vor. | Rückmeldungen gehen schneller. Datenschutz heikel. | Nein. | mittel | `90-hilfe-adapter.js`, D-03, D-05 | neu | Subagent, nicht nachgeprüft. Nicht ohne Gespräch mit dem Auftraggeber einplanen. |
| D-24 | Handzettel mit Notizlinien auch für A4-Dokumente. | Gleiche Funktion wie bei Folien. | Nein. Nur Präsentationen. | klein | `76-handzettel.js`, `70-notizen.js` | neu | grep main: `76-handzettel.js:5`. |
| IDEE-06 (Teil) | Live-Zeitbilanz-Chip (Zeit läuft mit). | Zeitbudget sichtbar beim Schreiben. | Teilweise. Zeitbilanz als Dialog («pruefregeln.zeit»). | klein bis mittel | `80-pruefregeln.js`, `19b-statusleiste.js` | bekannt seit Etappe 3 | grep main: `14c-band-daten.js:601`. |
| IDEE-04 | PDF-Seite als ausfüllbares Arbeitsblatt-Overlay. | Altes Arbeitsblatt digital ausfüllbar. | Teilweise. Ausfüllbare PDF aus eigenen Feldern, PDF-Werkstatt füllt vorhandene Felder. | mittel | `43-pdfwerkstatt.js`, `36-felder.js` | bekannt seit Etappe 3 | `SPEC.md` Liste für später. Subagent, nicht nachgeprüft. |

### C. Import, Export, Ablage und Sicherheit (34 Zeilen: 24 Ideen I-, 10 aus dem Bestand, davon 8 zur Sicherheit)

| Nr. | Idee | Nutzen für die Lehrperson | Heute vorhanden? | Aufwand (geschätzt) | Hängt ab von | Stand | Beleg |
|---|---|---|---|---|---|---|---|
| I-01, IDEE-Q01 | Alles sichern, alles zurückholen, mit Erinnerung nach etwa 14 Tagen. | Absturz oder Gerätewechsel kostet nicht das Material. | Teilweise. Projektdatei je Dokument. Sicherungskopie nur in der App, eine Datei je Dokument. Keine Sammelsicherung. | mittel | `34-fassungen.js`, `04-ablage.js`, `20-app.js` | bekannt seit Etappe 3 (Q01, hier erweitert) | grep main: kein Treffer für alles sichern; `20-app.js:11` (Ordner «Sicherung»). |
| I-02, IDEE-06 (Teil) | Unterrichtspaket in einem Klick: PDF Lernende, PDF Lehrperson, ausfüllbares PDF, Word, Projektdatei als ZIP. | Ein Klick statt fünf Exporte. | Teilweise. Jeder Export einzeln, Fassungswahl gilt für alle. | mittel | `17-panel.js`, Exporte, F3b | bekannt seit Etappe 3 (nur Doppel-Export) | grep main: kein Treffer für unterrichtspaket oder export.paket. |
| I-03, IDEE-Q06 | Einfügen behält die Struktur (Überschriften, Listen, Tabellen) aus Word, Web, Claude (Markdown). Mit Meldung «übernommen / weggelassen». | Texte ohne Nacharbeit gegliedert. | Teilweise. Einfügen macht jeden Block zu einem Absatz (`absaetzeAusHtml`). Tabellen kommen mit U2d. Vault-Text kommt schon als Blöcke (U3a). Markdown aus der Zwischenablage nicht. | mittel | U2d, U3a, `10-editor.js`, `12-text.js` | neu (Teile in Arbeit U2d, gebaut U3a) | grep main: `10-editor.js:1057`, `31-vault-suche.js:646`. |
| I-04 | Word-Kommentare beim Import übernehmen (Rückweg). | Rückmeldungen der Kollegin gehen nicht verloren. | Teilweise. Export schreibt echte Word-Kommentare, Import zählt sie nur. | mittel | `44-import-word.js`, `96-kommentare.js` | neu | grep main: `45-export-word.js:234,283` (Export), `44-import-word.js:587` (nur gezählt). |
| I-05 | In der Speicherfehler-Meldung ein Knopf «Jetzt als Projektdatei sichern». | Rettung mit einem Klick. | Teilweise. Meldung mit «Erneut versuchen». | klein | `16-rahmen.js`, `34-fassungen.js` | neu | grep main: `16-rahmen.js:513`. |
| I-06 | Suche über alle Dokumente (Titel, Überschriften, Text). | Wiederfinden ohne zehn Dokumente zu öffnen. | Teilweise. Bibliothek sucht in Titel, Klasse, Lernsituation. | mittel bis gross | `04-ablage.js`, `41-bibliothek-plus.js`, `18-befehlsfeld.js` | neu | Subagent, nicht nachgeprüft. |
| I-07, IDEE-Q04 | Fassungen sparsamer speichern und «Tagesstand» 14 Tage behalten. | Auch bei grossen Dossiers geht «zurück zu gestern». | Teilweise. Volle Kopien, höchstens 20, begrenzt auf dreifache Dokumentgrösse. Wirkung nicht gemessen. | gross | `04-ablage.js`, `34-fassungen.js`, Tests aus T1 | bekannt seit Etappe 3 (Q04, hier erweitert) | Subagent, nicht nachgeprüft. Erst nach Messung sinnvoll. |
| I-08 | Bibliothek ordnen: Sortierwahl, Anpinnen, Mehrfachauswahl. | Klassenwechsel im Sommer in einem Zug. | Teilweise. Filter und Gruppieren ja, feste Sortierung. | klein bis mittel | `41-bibliothek-plus.js`, `04-ablage.js` | neu | grep main: kein Treffer für Anpinnen. Die Datei `41-bibliothek-plus.js` wird in U1c berührt. |
| I-09 | Word-Rückweg als Vergleich, ohne neues Dokument anzulegen. | Man sieht, was die Kollegin geändert hat. | Teilweise. Vergleich nur für Dokumente der Bibliothek und Fassungen. | mittel | `44-import-word.js`, `93-vergleich.js` | neu | Subagent, nicht nachgeprüft. Berührt den Wunsch «keine Änderungsverfolgung». |
| I-10 | Kommentare der Kollegin aus einer zurückgeschickten Projektdatei ins Original mischen. | Zusammenarbeit ohne Server. | Teilweise. Übernehmen legt immer ein neues Dokument an. | mittel | `34-fassungen.js`, `96-kommentare.js` | neu | grep main: kein Treffer für Zusammenführen von Kommentaren. |
| I-11 | Seiten aus einem anderen Dokument übernehmen, Dokumente zusammenführen. | Aus drei Teildossiers wird ein Block-Dossier. | Nein. | gross | `11-seiten.js`, `08-medien.js`, K1 (`LW.kopieDokument`) | neu | Subagent, nicht nachgeprüft. Grösste Unsicherheit beim Aufwand. |
| I-12 | Einzelne Seite aus einer früheren Fassung zurückholen. | Ein gelöschter Abschnitt kommt zurück, ohne alles zurückzusetzen. | Teilweise. Fassung ansehen und ganz wiederherstellen. | mittel | `34-fassungen.js`, `11-seiten.js` | neu | Subagent, nicht nachgeprüft. |
| I-14 | Bausteine, Autotext und Vorlagen als Datei austauschen. | Eine Fachschaft teilt Aufgabenformate. | Nein. | klein bis mittel | `57-bausteine.js`, `82-autotext.js` | neu | Subagent, nicht nachgeprüft. |
| I-15 | Seitenbereich beim Export («nur Seite 3 bis 7»). | Ein Kapitel einzeln abgeben. | Nein. | klein bis mittel | `17-panel.js`, drei Exporte | neu | grep main: kein Treffer für Seitenbereich im Export (`00-kern.js:662` meint Rückgängig). |
| I-16 | Lange Exporte abbrechbar, mit Restzeit. | Bei 162 Seiten weiss man, wie lange es dauert. | Teilweise. Fortschrittsanzeige ja, Abbrechen nein. Dauer nicht gemessen. | klein bis mittel | `02-ui.js`, drei Exporte | neu | Subagent, nicht nachgeprüft. |
| I-18 | Einstellungen an einem Ort (Name, Standardfassung, Ruhiger Modus, Vorlesen, Sicherungs-Erinnerung). | Weniger Suchen nach Schaltern. | Nein. Verstreut. | mittel | `16-rahmen.js`, `20-app.js`, U1a | neu | Subagent, nicht nachgeprüft. |
| I-19, IDEE-Q02 | Speicherübersicht mit «Aufräumen» und Warnung vor dem Vollwerden. | Aufräumen, bevor das Speichern scheitert. | Teilweise. Nur die Fehlermeldung, wenn es voll ist. | mittel | `04-ablage.js`, `41-bibliothek-plus.js` | bekannt seit Etappe 3 (Q02) | Subagent, nicht nachgeprüft. Obergrenze im Konto unbekannt. |
| I-20 | Excel-Dateien (.xlsx) direkt einlesen (Klassenliste, Tabelle). | Klassenlisten der Schule kommen meist als Excel. | Nein. Serienbrief nennt «Excel-Dateien kann das Werkzeug nicht lesen». Eingefügte Zellen gehen. | klein bis mittel | `37-serie.js`, JSZip (vorhanden) | neu | grep main: `37-serie.js:335`. |
| I-21 | Seiten oder Folien als Bilder (PNG, JPG), auch als ZIP. | Für Teams, Moodle, Wiki. | Nein. Nur einzelne Objekte. | mittel | `40-export-pdf.js`, `13-objekte.js` | neu | Subagent, nicht nachgeprüft. Hängt davon ab, ob pdf.js eingebettet ist. |
| I-22, IDEE-Q13 | HTML-Einzeldatei für Lernende, barrierefrei, auch als Rückweg für übernommene Lernpfad-Dossiers. | Das Dossier lässt sich nach der Überarbeitung wieder als HTML weitergeben. | Teilweise. «Als HTML speichern» nur für «Original 1:1». | gross | `35-htmldossier.js`, `49-lp-frei.js`, `07-dossier.js` | bekannt seit Etappe 3 (Q13, hier erweitert) | Subagent, nicht nachgeprüft. |
| I-23 | Kommentare im PDF als Anhangsseite. | Rückmeldung auch an Personen ohne Word. | Nein. PDF meldet «Kommentare sind im PDF nicht enthalten». | klein bis mittel | `40-export-pdf.js`, `96-kommentare.js` | neu | grep main: `40-export-pdf.js:1745`. |
| I-24 | Beim Öffnen die letzte Seite und Ansicht wiederherstellen, «Weitermachen» in der Bibliothek. | Beim 162-Seiten-Dossier nicht jedes Mal Seite 1. | Teilweise. «zuletzt» wird geschrieben, nie gelesen. | klein | `16-rahmen.js`, `04-ablage.js`, `41-bibliothek-plus.js` | neu | grep main: `16-rahmen.js:288,298,329` (nur Schreiben). |
| I-25 | Foto oder Scan (auch mehrere) als neues Dokument, eine Seite je Bild. | Alte Arbeitsblätter als Ausgangspunkt. | Teilweise. PDF-Seite als Bild in Dokument (U1b). | klein | `43-pdfwerkstatt.js`, `08-medien.js`, U1c | neu (hängt an U1c) | grep main: `43-pdfwerkstatt.js:14` («In ein Dokument übernehmen …»). |
| I-26 | Teilen per Link und gemeinsames Bearbeiten. | Wie Teams oder Drive. | Nein. Braucht Server oder Fremddienst. | gross | `04-ablage.js`, Entscheid des Auftraggebers | neu | Subagent, nicht nachgeprüft. Näherungen ohne Server: I-02, I-09, I-10, I-22. |
| IDEE-Q05 | Rundreise-Marke in Word und PowerPoint. Import erkennt sie, holt Lösungen und Felder zurück oder warnt. | Lösungen gehen bei Word-Rundreisen nicht still verloren. | Teilweise. Der Export meldet, dass Lösungen beim Re-Import zu Text werden. Keine Marke. | mittel | `07-dossier.js`, `44-import-word.js`, `46-import-pptx.js` | neu | grep main: `07-dossier.js:438`, `45-export-word.js:2330`. |
| IDEE-Q17 | Rückfrage, bevor ein Stand verworfen wird. «Neu laden» hält den eigenen Stand als Fassung fest. | Keine Arbeit geht beim Wechsel verloren. | Teilweise. Band mit «Neu laden» und «Meinen Stand behalten». Das Festhalten als Fassung nicht gefunden. | klein | `16-rahmen.js`, `04-ablage.js` | neu | grep main: `16-rahmen.js:559`. |
| IDEE-02 (#4 Sicherheit) | Beim «An Claude senden» den Text gegen Namen aus der Serienliste und Kommentar-Autoren abgleichen. | Lernendennamen gehen nicht an Claude. | Teilweise. Der Dialog mahnt «Entferne vorher Namen». | klein bis mittel | `90-hilfe-adapter.js`, `37-serie.js`, U4 | neu (Nähe zu D-05) | grep main: kein Treffer für «Namen gefunden». |
| IDEE-03 (#4 Sicherheit) | Beim Speichern der unverschlüsselten Projektdatei warnen, wenn Serie, Kommentare oder Lösungen enthalten sind. | Keine Lösungen oder Namen in Dateien, die man weitergibt. | Nein. Der Schutz im Werkzeug ist nur gegen Versehen (`14-band.js:21`). | klein | `34-fassungen.js` | neu | grep main: kein Treffer. |
| IDEE-04 (#4 Sicherheit) | `script[data-url]` auf `script[id^="lw-lib-"]` einengen. | Kleine Sicherheitslücke geschlossen. | Nein. | klein | `01-lib-eingebettet.js` | neu | grep main: `01-lib-eingebettet.js:17-21` noch `script[data-url]`. |
| IDEE-05 (#4), IDEE-21, IDEE-22, IDEE-61, IDEE-81 | Eine zentrale Eingangsprüfung für fremde Dokumente (erlaubte Schlüssel, Längen, sichere Ids) und ein Helfer `LW.eigen`. | Beschädigte oder feindliche Projektdateien stürzen nichts ab. | Teilweise. Id-Regel `/^[\w-]{1,64}$/` und `pruefeProjekt` bestehen. Längen und Schlüssellisten nicht. | mittel | `00-kern.js`, `34-fassungen.js` | teilweise gebaut (Paket S1), Rest neu | grep main: `00-kern.js:398`, `34-fassungen.js:279`; kein Treffer für `LW.eigen`. |
| IDEE-06 (#4 Sicherheit) | Kennwort der Projektdatei: Mindestlänge und Stärkeanzeige. | Das Kennwort schützt wirklich. | Nein. | klein | `34-fassungen.js` | neu | grep main: kein Treffer für Mindestlänge. |
| IDEE-07 (#4 Sicherheit) | Export mit «Alles» fragt nach, wenn Lehrperson-Inhalt vorhanden ist. | Kein Export der Lösungen aus Versehen. | Teilweise. Seit F3 ist «Lernende» der Standard, Fassungswahl ist sichtbar. | klein | `17-panel.js` | teilweise gebaut (Paket F3), Rückfrage neu | grep main: `40-export-pdf.js:2005` (Fassung für den Export). |
| IDEE-01 (#4 Sicherheit) | Isolierung und Content-Security-Policy, `LW.app.roh()` nicht öffentlich. | Fremdcode kann nicht eingreifen. | Offen. Nur Dokumentation (SEC-01) in S1. | mittel | S1 | geplant (Paket S1, nur Dokumentation) | `SPEC.md` S1 Ziel; grep main: kein Treffer für `LW.app.roh`. Ob die Laufzeit eine eigene Policy setzt, ist nicht prüfbar. |
| IDEE-23, IDEE-62, IDEE-82 | Testdateien mit bösartigem Inhalt (Ids `__proto__`, 100 000 `<br>`, `format.h = 1e999`). Geprüft wird: kein Fehler, keine Anfrage nach aussen. | Sicherheit bleibt bei Änderungen erhalten. | Teilweise. Tests `test-s1.js`, `test-s1-mehr.js`, `test-s1-lib.js` bestehen. | klein bis mittel | `ziel/tests/browser/` | neu (Rest) | grep main: `ziel/tests/browser/test-s1-mehr.js` vorhanden; Inhalt nicht gelesen. |

### D. Bedienung, Hilfe, Barrierefreiheit, Technik (21 Zeilen, alte IDEE-Einträge)

| Nr. | Idee | Nutzen für die Lehrperson | Heute vorhanden? | Aufwand (geschätzt) | Hängt ab von | Stand | Beleg |
|---|---|---|---|---|---|---|---|
| IDEE-Q14 | Schalter «Hoher Kontrast» neben «Ruhiger Modus». | Lesbarkeit bei schwachem Sehen. | Teilweise. CSS folgt der Systemeinstellung (`prefers-contrast`, `forced-colors`). Kein eigener Schalter. | klein | `99b-kontrast.css`, `03-glas.js` | bekannt seit Etappe 3 | grep main: `ziel/src/css/99b-kontrast.css:3-5`. |
| IDEE-Q16 | Gemeinsames Zahlenfeld, das Komma annimmt. | Eingaben mit Dezimalkomma funktionieren überall. | Unklar. | klein | Dialoge | bekannt seit Etappe 3 | grep main: kein Treffer. |
| IDEE-07 (optional) | Einklappbare Werkzeugleiste, nur auf ausdrücklichen Wunsch. | Mehr Platz auf dem Blatt. | Laut Paketbeschreibung ist die Leiste schon einklappbar (`03-glas.js:287-311`). | klein | `03-glas.js` | bekannt seit Etappe 3 | `SPEC-runde-2.md` Abschnitt 5. Nicht selbst nachgeprüft. |
| IDEE-08 (B), IDEE-09 (B) | Inhalt nirgends beschrieben. | Unklar. | Unklar. | unklar | unklar | bekannt seit Etappe 3 (Beschreibung fehlt) | Nur in `SPEC-runde-2.md` Abschnitt 5 genannt. Rückfrage nötig. |
| IDEE-01 (#16 Performance) | Schalter «Bewegung» (Voll, Ruhig, Aus) sichtbar machen, automatisch zurückschalten bei niedriger Bildrate. | Weniger Langsamkeit auf schwachen Geräten. | Teilweise. Ruhiger Modus und Systemeinstellung. | klein bis mittel | `03-glas.js` | neu | grep main: `03-glas.js:25,28`. |
| IDEE-02 (#16) | Hintergrundanimation beim Tippen und Scrollen anhalten. | Flüssigeres Tippen. | Teilweise. Anhalten nach 60 s Ruhe. | klein | `03-glas.js`, `05-glas.css` | neu | grep main: `05-glas.css:20-21`. |
| IDEE-03 (#16) | Auswahl einmal je Tick berechnen. | Schnelleres Tippen im grossen Dossier. | Ja. | | | gebaut (Paket P1) | grep main: `10-editor.js:372-380` (auswahlStand). Siehe Abschnitt 4. |
| IDEE-04 (#16) | Ein gemeinsamer Beobachter für `#lw-seiten`. | Weniger Last. | Teilweise. P1 bündelt «die 4 bis 5 Beobachter». Stand nicht durchgesehen. | klein | P1 | geplant/teilweise (Paket P1) | `SPEC.md` P1 Ziel 5. Nicht nachgeprüft. |
| IDEE-05 (#16) | Wörterbuch und WASM im Hintergrund (Worker) laden. | Schnellerer Start. | Nein. | mittel | `86-sprache-lib.js`, `88-sprache.js` | neu | Subagent, nicht nachgeprüft. |
| IDEE-06 (#16) | Autospeichern nur für geänderte Einheiten, im Leerlauf. | Weniger Verzögerung beim Speichern. | Nein. | mittel bis gross | `04-ablage.js`, `16-rahmen.js` | neu | Subagent, nicht nachgeprüft. |
| IDEE-07 (#16) | Messhaken im Programm und Menüpunkt «Leistungsbericht». | Man sieht, wo es langsam ist. | Nein. | klein bis mittel | `00-kern.js` | geplant (Paket P1, optional), nicht gebaut | grep main: kein Treffer für performance.mark oder Leistungsbericht. |
| IDEE-08 (#16) | Testdokumente für grosse Dossiers (10 000 Rahmen, 100 Seiten Fluss). | Messungen sind wiederholbar. | Teilweise. `tippen-gross.js` besteht. | klein bis mittel | `ziel/tests/abnahme-a/` | neu | grep main: `ziel/tests/abnahme-a/tippen-gross.js:27`. |
| IDEE-01 (#5 Testlücken) | Zufällige, aber feste Befehlsfolgen, danach Rückgängig muss das Ausgangsdokument ergeben. | Findet Fehler, die niemand erwartet. | Nein. | mittel | T1, `ziel/tests/` | neu | Subagent, nicht nachgeprüft. |
| IDEE-02 (#5) | Testabdeckung messen (`page.coverage`). | Zeigt ungeprüfte Teile. | Nein. | klein | `ziel/tests/` | neu | grep main: kein Treffer für page.coverage. |
| IDEE-03 (#5) | Zufall und Zeit in Tests festlegen (`page.clock`). | Stabile Tests. | Teilweise. A1b nutzt `page.clock`. | klein | `ziel/tests/` | teilweise gebaut (Paket A1b) | grep main: `ziel/tests/browser/test-a1b.js:11`. |
| IDEE-04 (#5) | Testhaken `LW.ruhe()`. | Weniger Warten in Tests. Produktänderung. | Nein. | klein | `00-kern.js` | neu | grep main: kein Treffer für LW.ruhe. |
| IDEE-05 (#5) | Bewegungslauf mit `?glas=voll`. | Prüft die Animationen. | Teilweise. Adresse existiert, eigene Tests laufen damit. | klein | `03-glas.js` | neu | grep main: `03-glas.js:25`. |
| IDEE-06 (#5) | Automatischer Testlauf auf GitHub (Continuous Integration). | Fehler fallen sofort auf. Rückfrage an den Auftraggeber. | Nein. | klein | `.github/` | neu | Subagent, nicht nachgeprüft. |
| IDEE-07 (#5), IDEE-63 | `pruefen.sh` prüft, dass jede Datei in `REIHENFOLGE.json` steht, und warnt bei unsicherem Selektor-Bau. | Vergessene Dateien fallen auf. | Nein. | klein | `ziel/pruefen.sh` | neu | Subagent, nicht nachgeprüft. |
| IDEE-08 (#5) | Fehlerwache für Ereignisse: Hörer-Fehler sichtbar machen. | Stille Fehler werden bemerkt. | Nein. | klein | `00-kern.js` | neu | Subagent, nicht nachgeprüft. |
| IDEE-P01 | Die 163 Tests im privaten Repo «lernwerkzeug» könnten T1 beschleunigen. | Mehr Tests ohne Neuschreiben. | Teilweise. T1 ist gebaut. | | T1 | bekannt seit Etappe 3 | `etappe-3-priorisierung.md` Zeile 77 (Hinweis). Auswirkung auf T1 nicht nachgeprüft. |

---

## 4. Schon vorhanden oder schon geplant

Diese Ideen führten die Berichte als fehlend oder als Idee. Sie sind es nicht mehr.

- **Zeilen und Spalten in Tabellen mit verbundenen Zellen** (Teil von G-03): gebaut mit Paket U2a. Beleg: grep main `30-tabellen.js:6`, Commit 362cb9f. Was fehlt: Befehle «Zellen verbinden/teilen» (G-03a) und Zellbereich (G-03b).
- **Nur-Lehrperson-Text geht an Claude** (D-05, Filter-Teil): in Arbeit (Paket U4, offener Pull-Request). Der Kontext wird immer aus der Lernendenfassung gebaut. Beleg: `docs/SPEC-runde-2.md` U4 Ziel 3.
- **Freie Aufträge an Claude, Kästen im Kontext, Vorlagen** (IDEE-01 und IDEE-02 von B): in Arbeit (Paket U4).
- **Ziehen von Dateien in die Bibliothek, ein Eingang für alle Dateien** (IDEE-03 von B): in Arbeit (Paket U1c). Beleg: grep main kein Treffer für `importDatei`.
- **Tabelle aus Excel oder dem Web einfügen** (Teil von I-03): in Arbeit (Paket U2d).
- **Vault-Text als echte Blöcke, Vorschau, grosses Fenster** (Teil von I-03 und D-15): gebaut (Paket U3a). Beleg: grep main `31-vault-suche.js:646` (`V.mdZuBloecken`).
- **PDF-Seite als Bild oder Text ins Dokument** (Teil von I-25): gebaut (Paket U1b). Beleg: grep main `43-pdfwerkstatt.js:14`.
- **Begriffe vereinheitlichen (Kasten, Baustein, Textkürzel)**: geplant (Paket U3b). Nicht Teil der Ideenliste.
- **Editor-Semantik für Vorlesehilfen** (IDEE-Q11): geplant (Paket A1a).
- **Meldungen mit Knopf bleiben und sind mit F6 erreichbar** (kleine Form von IDEE-Q12): gebaut (Paket A1b). Beleg: grep main `02-ui.js:86,100`. Der Verlauf der letzten 20 Meldungen ist nicht gebaut.
- **Lösungsseiten in der Fassung «Lernende»** (zu D-01): geplant (Paket F3b).
- **Einheitlicher Standard «Lernende» im Export**: gebaut (Paket F3). Betrifft IDEE-07 (#4) teilweise.
- **Hinweis, dass Lösungen beim Re-Import zu Text werden** (IDEE-Q15): gebaut (Paket F3). Beleg: grep main `07-dossier.js:438`.
- **Muster-Seiten aus dem Export filtern** (IDEE-Q10): gebaut (Paket F3). Beleg: grep main `07-dossier.js:420-425`.
- **Fehlende Medien beim Übernehmen melden** (IDEE-Q03): gebaut (Paket K2).
- **Eine tiefe Kopie `LW.kopieDokument`** (IDEE-Q07): gebaut (Paket K1). Beleg: grep main `00-kern.js:462`.
- **Feldregister `LW.felder`** (IDEE-Q08): gebaut (Paket F1). Beleg: grep main `00-kern.js:977`.
- **Kombinations-Rauchtest** (IDEE-Q09): gebaut (Paket T1). Beleg: `ziel/tests/LIESMICH.md:24`, `test-kombi.js`.
- **Mermaid-Vorschau als Bild** (IDEE-01 von #8): gebaut (Paket S1). Beleg: grep main `84b-mermaid.js:288`.
- **Auswahl einmal je Tick berechnen** (IDEE-03 von #16): gebaut (Paket P1). Beleg: grep main `10-editor.js:372-380`.
- **Id-Regel für fremde Projektdateien** (Teil von IDEE-05 (#4) und IDEE-21): gebaut (Paket S1). Beleg: grep main `00-kern.js:398`.
- **Mehrfachauswahl von Seiten, Hilfslinien, Raster, Gruppieren, Ebenen, Silbentrennung, Fussnoten, Handzettel für Folien u. a.**: vorhanden laut Bericht A. Nicht einzeln nachgeprüft.
- **Änderungen nachverfolgen, Lizenzanzeige im Material**: bewusst nicht gebaut, auf Wunsch des Auftraggebers. Keine Idee.

---

## 5. Widersprüche und doppelte Nummern im Bestand

Quelle: `0-bestand.md`. Nummern wie «IDEE-01» gelten in dieser Datei nur zusammen mit dem Prüfer oder Bereich in Klammern.

- **IDEE-01 bis IDEE-08 sind mehrfach vergeben.** Prüfer #4 (Sicherheit) vergab 01 bis 07, Prüfer #5 (Testlücken) 01 bis 08, Prüfer #16 (Performance) 01 bis 08. Dazu kommen B (01, 02, 03, 05, 08, 09), #8 (01) und die optionalen Ideen (04, 06, 07). Es gibt also bis zu vier verschiedene «IDEE-01».
- **IDEE-03 steht für drei Dinge:** Warnung beim Speichern (#4), Auswahl je Tick (#16), Datei-Eingang (B). **IDEE-07 steht für zwei:** Messhaken (#16) und einklappbare Werkzeugleiste (optional).
- **IDEE-04, IDEE-06, IDEE-07 in `etappe-3-priorisierung.md` Zeile 69** sind andere Inhalte als die gleichen Nummern von #4, #5 und #16.
- **IDEE-Q15 hat zwei Inhalte.** Die Querschnittsquelle meint eine Hilfeseite «Was geht beim Austausch mit Word und PowerPoint verloren». `SPEC.md` und die Priorisierung meinen eine Warnung im Exportbericht. Gebaut ist die Warnung (Paket F3). Die Hilfeseite ist nicht gebaut. Grep main `44-import-word.js:1300` zeigt nur einen Text im Importbericht («Immer verloren gehen …»).
- **IDEE-Q11 und IDEE-Q12:** `SPEC.md` nennt das Paket «A1». `SPEC-runde-2.md` teilt es in A1a und A1b.
- **IDEE-01 (#8), IDEE-01 bis -03 und -05 (B):** Die Berichte von #8 und B fehlen unter den Quellen. Die Beschreibung stammt nur aus Paketzeilen.
- **IDEE-08 und IDEE-09 (B):** nirgends beschrieben.
- **IDEE-04, IDEE-06, IDEE-07 (optional):** Der Urheber ist unbekannt.
- **G-03 widerspricht dem Paketstand.** Der Bericht A nahm an, U2 bringe Verbinden und Teilen. U2a hat nur Zeilen und Spalten gebaut und Variante B (neue Befehle) bewusst abgelehnt.
- **D-04 und D-05 in einem Auftrag zusammengefasst.** U4 behebt nur den Claude-Weg (D-05). D-04 (Warnung vor dem Export) bleibt offen.
- **Zeilenzahlen aus den Berichten** stammen von `main` 44d4be7. In dieser Datei gelten die Zeilen von aa250eb.
- **Veraltete Kopfkommentare im Programm** (`66-folien.js:3`, `63-ausrichten.js:3`, `62-formen.js:4`) widersprechen zum Teil dem Code. Darum wurden «Nein»-Angaben im Code nachgesehen.

---

## 6. Was nicht geprüft ist, und was unklar ist

**Nicht geprüft**
- Nichts wurde ausgeführt. Kein Browser, keine installierte App, keine Messung. Alle «Nein» beruhen auf Suche im Code. Eine Funktion unter anderem Namen kann existieren.
- Dauer und Speicherbedarf von Export, Speichern und Fassungen bei einem Dossier mit 162 Seiten.
- Verhalten in der installierten Mac-App (Ablage, Sicherungsordner, Vault, Drucken).
- Ob die Konto-Datenbank des Artefakts Grössenabfrage oder Teilen zwischen Personen erlaubt (I-19, I-26).
- Ob pdf.js in der ausgelieferten Seite vorhanden ist (I-21).
- Ob die Vault-Notizen das Format haben, das der Lernziele-Leser versteht (D-13, D-15).
- Word-Import und -Export im Einzelnen. Ob eine Eigenschaft in Word, PowerPoint und PDF gleich ankommt.
- Das rechte Panel (`17-panel.js`) und die Formatvorlagen-Bereiche. Dort könnten Einstellungen liegen, die als fehlend geführt sind.
- Ob der Claude-Konnektor dem Claude-Add-in in Word und PowerPoint entspricht. Das Add-in ist nicht zugänglich. U4 erklärt es im Reiter ehrlich, ohne Gleichwertigkeit zu behaupten.
- Wie `docs/SPEC.md` und `docs/SPEC-runde-2.md` im Ganzen auf einzelne Ideen wirken. Gelesen wurden die Abschnitte der Pakete U1c, U2a, U2d, U3a, U3b, U4, A1b, F2, F3, S1, P1, K2 und die Listen für später.
- Ideen mit «Subagent, nicht nachgeprüft» in der Spalte «Beleg».

**Unklar**
- G-22: Ob Listen-Autoformat beim Tippen greift.
- D-01: Ob ein Selbstkontrollblatt für Lernende überhaupt gewollt ist. Die Lösungsvorlage deutet es an, die Fassungslogik schliesst es aus.
- D-12: Warum Lücken im Satz «bewusst» nicht gebaut sind. Vermutlich wegen des Editors.
- D-23: Claude und Lernendentexte ist datenschutzrechtlich heikel. Nur mit Entscheid der Lehrperson.
- I-07: Ob die Grenze «dreifache Dokumentgrösse» bei 162 Seiten wirklich nur wenige Stände zulässt. Nicht gemessen.
- I-09 und I-12: Gezieltes Zurückholen einzelner Stellen kann dem Wunsch «keine Änderungsverfolgung» widersprechen. Bestätigung nötig.
- G-12: Ob die Pipette-Funktion des Browsers in der installierten Mac-App läuft.
- Aufwand bei G-03, G-04, G-07, G-11, G-16, I-11: kann deutlich abweichen, weil Rückschreiben aus dem Editor und die drei Exporte oft mehr kosten.
- IDEE-08 und IDEE-09 (B): Inhalt unbekannt.

---

## 7. Wie auswählen

Zuerst die Schutz-Ideen entscheiden, denn sie sind klein und betreffen das Vertrauen: D-04 und I-05, danach IDEE-03 und IDEE-07 aus der Sicherheit. Danach die Frage nach der Prüfung als Ganzes: Wenn Punkte, Lösungsblatt und Notenschlüssel (D-01, D-02, D-03, D-10) gewollt sind, sollten sie als ein Paket bestellt werden, weil sie aufeinander aufbauen. Dann die Wiederholungs-Ideen, die Zeit sparen: Eigene Vorlagen (G-01), Lücke mit einem Klick (G-02), Lerncheck aus Lernzielen (D-14), Unterrichtspaket (I-02) und Sammelsicherung (I-01). Grosse Ideen (G-03, G-04, I-11, I-22, I-07) erst danach und einzeln, mit einer Messung oder einem kleinen Vorversuch. Ideen, die auf laufende Pakete warten (I-03 auf U2d, I-25 auf U1c, I-02 auf F3b, D-20 auf U4), sollten erst nach deren Abschluss beauftragt werden.
