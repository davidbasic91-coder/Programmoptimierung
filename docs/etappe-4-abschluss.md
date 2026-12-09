# Etappe 4: Abschluss

**Stand:** `main` e3dea7a (21 von 21 Paketen auf `main` seit 1ba59d7, dazu die Korrektur eines Prüfskripts, PR #45), abgeschlossen am 9.12.2026. Die Zahlen des Schlusstests auf `main` 1ba59d7 hat die Leitung (A) gemessen, ohne parallele Läufe. Frühere Gesamtläufe (`main` 9d97db0 mit 18 Paketen, `main` da303d4 mit 20 Paketen) stehen als «früherer Gesamtlauf». Zahlen je Paket stammen aus `docs/etappe-4-abschluss-geruest.md` (dort aus GitHub-Kommentaren abgeschrieben, nicht neu gemessen), aus `docs/etappe-4-schlusstest-ablauf.md` und aus `docs/liste-fuer-spaeter.md`.

Kennzeichnung jeder Zahl: «gemessen A» (von der Leitung gemessen), «gemessen B» (von der Verifikation gemessen), «gelesen» (in Datei oder Code gesehen), «Befund Subagent, nicht nachgeprüft», «vermutet». Was nicht belegt ist, steht als «nicht geprüft» oder «offen». Kürzel: «A» = Review #14 und Leitung, «B» = Verifikation #15, «C» = Bau, «I19» = Issue 19.

## 1. Kurzfassung

- **Erreicht:** Alle 21 geplanten Pakete sind im Programm (`main` 1ba59d7). Es stürzt seltener ab und verliert keine Daten still. Fremde Dateien werden vorsichtiger geöffnet.
- **Schneller:** Tippen in grossen Dokumenten braucht 3,6 ms je Zeichen (gemessen A), erlaubt wären 50. Vorher waren es 60.
- **Neu bedienbar:** ein Knopf für alle Dateiarten, Tabellen mit verbundenen Zellen, Kästen direkt auf der Seite schreiben, grösseres Vault-Fenster, Claude-Auftrag mit Vorschau.
- **Für Lernende:** Die Fassung «Lernende» lässt Lösungen, Notizen und Lehrpersonen-Stellen weg, auch bei den Lösungsseiten eines Lernpfads.
- **Grösse und Tempo:** Das Programm ist 1,38 % grösser als die Ausgangslage (erlaubt 2 %). Die Ladezeit ist nicht schlechter (gemessen A).
- **Prüfung:** Auf dem Endstand `main` e3dea7a ist die ganze Prüfung grün (gemessen A). Ein Prüfskript für die Pfeiltasten wackelte, es ist mit PR #45 korrigiert. Der Pfeiltasten-Befund selbst bleibt und steht auf der Liste für später.
- **Grosses Dossier:** «Frei gestalten» übernimmt das Dossier des Auftraggebers in rund 7 bis 8 Sekunden mit 116 Seiten, «Bearbeitbar übernehmen» bricht ab (Befund Subagent, nicht nachgeprüft).
- **Nicht geprüft:** Bildschirmleser, echtes Excel und die Laufzeit des Artefakts konnten nicht geprüft werden.
- **Entscheiden:** Soll die Zählgrenze für direkte `.bloecke`-Zugriffe von 364 auf 362 gesenkt werden (Punkt T6)? Empfehlung von A: ja.
- **Schon entschieden (9.12.2026):** Pfeiltasten-Befund und Abbruch beim Übernehmen des grossen Dossiers kommen auf die Liste für später.
- **Danach:** 143 Punkte stehen auf der Liste für später. Fünf Vorschläge dazu in Abschnitt 9, nichts davon ist beschlossen.

## 2. Pakete

Je Paket: was sich für die Nutzerin oder den Nutzer ändert, danach der Beleg. «Bytes» und «Median» sind die Werte aus dem Kommentar des Reviews. Sie sind je Paket auf unterschiedlichem Stand gemessen und nicht addierbar. Bei mehreren Medianen gilt die Reihenfolge des Kommentars.

### Runde 1

**T1, Testgerüst, `pruefen.sh`, Pflicht-Abläufe.** Für die Bedienung ändert sich nichts. Es gibt ein Testgerüst unter `ziel/tests/` und ein repariertes `pruefen.sh`, das Fehler wirklich meldet. Beleg: PR #20, Kopf 2d96946, Merge ef2fcf3 (auf `main` mit #21 als 3cc41a3). Abnahme 4/4 Ja/Nein-Kriterien (A, 7550145696; B bestätigt in 7550244154), dazu 42/42 Privat-Tests. Bytes 11 462 185. Median nicht gemessen, weil das Bauergebnis unverändert ist (A; B: bit-identisch). Quellen: A 7550145696, B 7550244154, I19 7550274990.

**K1, Abstürze und Datenverlust im Kern.** Objektformate auf verketteten Rahmen, Export mit Lösungen in Kästen und das Wiederherstellen von Sammlungen führen nicht mehr zu Abstürzen oder stillem Datenverlust. Eine beschädigte Sammlung wird nicht mehr überschrieben. Der Browser warnt beim Schliessen, solange noch gespeichert wird. Beleg: PR #23, Kopf 0a4c9be, Merge 873cf9f, Abnahme 5/5, 11 465 536 Bytes, Median 586 / 541 ms. Quellen: A 7551143195, B 7552845164, I19 7551299449.

**K2, Projektdatei-Medien, Grössenprüfung, `htmldossier`-Roundtrip.** Bilder in Projektdateien gehen beim Laden nicht mehr verloren. «Original 1:1» lässt sich als Projektdatei speichern und wieder öffnen. Zu grosse Projektdateien werden beim Speichern gemeldet. Beleg: PR #24, Kopf b5d85fb, Merge fd5f991, Abnahme 3/3, 11 469 443 Bytes, Median 508 / 517 ms. Quellen: A 7551353667, B 7552792767, I19 7553013504.

**U1a, Lernpfad-HTML: 1-Klick-Start «Frei gestalten».** Ein Lernpfad-HTML öffnet ohne Zwischendialog direkt als «Frei gestalten». Die drei anderen Wege bleiben über «Anders übernehmen …» erreichbar. Beleg: PR #22, Kopf 20b8292, Merge 5e535b8, Abnahme 4/4, 11 463 702 Bytes, Median 576 ms (am früheren Kopf 9c339fe gemessen, am Endkopf nicht neu gemessen). Quellen: A 7550749063 und 7550902636, B 7552792030, I19 7553013504.

**F1, Bildwerkzeuge und zentrales Feldregister.** Zuschneiden, Drehen, Ersetzen und die Menüs funktionieren auch bei Bildern mit Textumfluss, Rahmenstil, Spiegelung, auf der Musterseite und bei Bildblöcken nach dem Word-Import. Echte Grafiktypen wie Diagramm oder Formel bleiben geschützt. Beleg: PR #27, Kopf 9d815a9, Merge d314d53, Abnahme «alle 3 Punkte grün», 11 468 966 Bytes, Median 487 / 481 ms. Quellen: A 7551855119, B 7552815617, I19 7553013504.

**F3, Serienbrief-PDF, Fassung «Lernende», Lernpfad-PDF.** Der Serienbrief als PDF enthält den Text auf allen Seiten. Export, Vorführung, Handzettel und Bausteine-Fenster geben standardmässig die Fassung «Lernende» aus (ohne Stellen «Nur Lehrperson», Kasten-Lösungen, Notizen, Kommentare). Die Lehrpersonenfassung wählt man bewusst. Lösungsseiten eines Lernpfad-Dossiers erfasst erst F3b. Beleg: PR #28, Kopf 3f1fdff, Merge 8f1d34e, Abnahme 9/11 bei Merge (nachgemessen mit F2: 11/11), 11 474 027 Bytes, Median 505 / 490 ms. Quellen: A 7552516419, B 7552816334, I19 7553013504, Nachmessung A 7553378387.

**F2, Editor-Kernfunktionen.** Wörter werden bei geteilten Absätzen richtig gezählt. Bilder lassen sich einfügen und hineinziehen. Einfügen aus Google Docs und Excel klebt nicht mehr zusammen. Das Menü «Ausfüllfelder» zeigt die vier echten Feldarten. Handzettel und Mermaid laufen auch ohne Nebenordner, die PDF-Werkstatt zeigt einen Hinweis, wenn pdf.js fehlt. Beleg: PR #29, Kopf ab2c2d2, Merge 6cde001, Abnahme 7/7, 11 484 248 Bytes, Median 493 / 486 ms. Quellen: A 7553378387, B 7553448619, I19 7553461859.

**S1, Sicherheit und Eingabe-Härtung.** Präparierte Projektdateien lösen weder Code noch Abstürze aus. Die Mermaid-Vorschau erscheint als Bild. Vorlesen nimmt standardmässig lokale Stimmen. Fest eingetragene Benutzerpfade sind aus dem Code entfernt. Beleg: PR #30, Kopf 8f91e14, Merge 680b9ff, Abnahme 8/8 (nach Korrekturrunde 2), 11 503 362 Bytes, Median 496 / 482 ms. Quellen: A 7555364767, B 7555206569, I19 7555378827.

**P1, Performance: Lernpfad-Dossier, DOM, Glas.** Tippen in grossen Dokumenten reagiert schneller. Die Auswahl wird je Änderung nur einmal berechnet, das Verteilen des Textflusses beim Tippen wird gebündelt. Beleg: PR #31, Kopf bd7d397, Merge aad1c69. Abnahme: kein Wert n/n im Kommentar; `tippen-gross.js` «bestanden» (A: 3,2 ms je Zeichen, vorher 60 ms; Vorgabe der SPEC höchstens 50 ms), `pruef-s1.js` 8/8 und `pruef-f2.js` 7/7 grün. 11 516 563 Bytes, Median 491 / 611 / 551 / 469 ms (Messung unter Fremdlast; die ruhige Messung steht in Abschnitt 5). Quellen: A 7555615672, B 7555526324, I19 7555639436. B nennt 6,9 ms je Zeichen (Wert von C, von B nicht selbst gemessen). Die Nachmessung am echten Dossier des Auftraggebers steht aus (Abschnitt 5).

### Runde 2

**U1b, PDF-Werkstatt, Brücke ins Dokument.** Ein neuer Knopf «In ein Dokument übernehmen …» macht aus den gewählten PDF-Seiten ein neues Dokument, wahlweise als Text oder als Seite als Bild. Beleg: PR #32, Kopf 346708e, Merge d43768c, Abnahme 8/8, 11 525 319 Bytes, Median 525 ms. Korrektur Fehlerzweig PR #36: Kopf 0ec5597, Merge 83bd454, Abnahme 8/8, 11 529 945 Bytes. Quellen: A 7556219489 (#36: 7556674896), B 7556141239 (#36: 7556556180), I19 7556229455 (#36: 7556682265).

**U1c, Ein Eingang für alle Dateien.** In der Bibliothek gibt es einen einzigen Knopf «Datei übernehmen». Er erkennt Word, PowerPoint, HTML, PDF und Projektdateien an der Endung. Das alte Menü mit vier Punkten entfällt, die Befehle bleiben über ⌘K. Beleg: PR #38, Kopf 1e86115, Merge 9ff9abb, Abnahme 10/10, 11 533 724 Bytes, Median 547 ms. Quellen: A 7557273930, B 7557167159, I19 7557281898.

**U2a, Tabellen mit verbundenen Zellen.** Zeilen und Spalten einfügen oder löschen geht auch bei verbundenen Zellen, nach den Regeln von Word. Sortieren bleibt dort gesperrt, die Meldung sagt, was geht. Beleg: PR #33, Kopf 07c557c, Merge 44d4be7, Abnahme 9/9, 11 520 953 Bytes, Median 517 ms. Quellen: A 7556315692, B 7556141951, I19 7556320939.

**U2b, Kästen und Formen direkt auf der Seite schreiben.** Doppelklick auf Titel oder Text eines Kastens öffnet ein Schreibfeld direkt auf der Seite. Das Verlassen des Felds ist ein Rückgängig-Schritt. Der Dialog bleibt für Art, Farbe, Einträge und Lösung. Beleg: PR #41, Kopf 2b60df3, Merge 9d97db0, Abnahme 11/11, 11 535 802 Bytes, Median 546 / 548 ms. Quellen: A 7558327647, B 7557878904, I19 7558348713.

**U2c, Zeichenvorlagen rechts, CSS-Überlauf, Kollisionen, Mindestgrössen.** Im Reiter «Formatvorlagen» steht ein neuer Abschnitt «Zeichenvorlagen». Auswahlfelder laufen nicht mehr über den Rand. Die Formatvorlagen-Liste wird von einer Regel des Dialogs «Sichern und Fassungen» nicht mehr gekürzt. Kleine Schriften und Klickflächen haben Mindestgrössen (Schrift mindestens 12 px, Klickfläche mindestens 24 × 24 px). Beleg: PR #39, Kopf 135d411, Merge 402a4d9, Abnahme 10/10, 11 522 045 Bytes (Stand vor dem Merge von U1c), Median 530 ms. Quellen: A 7557386213, B 7557255633, I19 7557391970.

**U2d, Tabelle aus Excel oder dem Web einfügen.** ⌘V ergibt eine echte Tabelle statt eines Absatzes je Zeile. Excel-eigene Zellformate werden nicht übernommen. Beleg: PR #40, Kopf c3ad14c, Merge 71b5713, Abnahme 24/24, 11 527 217 Bytes, Median 490 ms (A baute gegen `main` vor U1c und U2c, nach dem Merge ist neu zu messen). Quellen: A 7557736460, B 7557538018, I19 7557743261.

**U3a, Vault, grosses Fenster mit Vorschau und echten Blöcken.** Das Vault-Fenster lässt sich gross öffnen. Vorschau und Einfügen zeigen dieselben Blöcke: Überschriften, Listen und Tabellen statt Markdown-Zeichen. Der Rückgängig-Schritt heisst «Vault-Text einfügen». Beleg: PR #34, Kopf ff829ec, Merge aa250eb, Abnahme 10/10, 11 534 712 Bytes, Median 538 ms. Quellen: A 7557032901, B 7556760199, I19 7557035257.

**U3b, Begriffe und rechte Leiste.** Einheitliche Wörter: «Kasten» für den Didaktik-Kasten, «Textkürzel» für AutoText, «Baustein» nur noch für gespeicherte Block-Vorlagen. Die rechte Leiste heisst «Rechte Leiste», die Schrift der Segment-Knöpfe ist 12 px. Befehls-IDs, Klassen, Symbolname und Taste `TB` bleiben unverändert. Beleg: PR #43, Kopf f5baa6f, Merge 1eaab1b, Abnahme 9/9, Wächter U2b 11/11 und K1 5/5, 11 605 533 Bytes, Median im Wechsel `main` 477 / 452 ms, U3b 457 / 452 ms (kein Unterschied laut A). Quellen: A 7559664061, B 7559689014. Vermerkt, nicht verlangt: «AutoText verwalten» steht weiter neben «Textkürzel» (B23). Weitere «Baustein»-Stellen ausserhalb der Dateiliste: B24.

**U4, Claude-Reiter, freier Auftrag, Kästen im Kontext.** Im Reiter «Claude-Hilfen» gibt es ein Feld «Auftrag an Claude», einen Knopf «Senden …» und eine Auswahl «Vorlage …». Der Text wird vor dem Senden angezeigt, jede Änderung ist einzeln übernehmbar. Kästen gehören zum Kontext, Lösungen nicht. Beleg: PR #35, Kopf 3b6cc9f (Korrektur 2; vorher 03a8d3a), Merge 079e42b, Abnahme 14/14, 11 541 934 Bytes, Median 529 / 590 ms. Quellen: A 7558327119, B 7557793743, I19 7558348713.

**A1b, Meldungen, Kontrastprüfung, Wörter, toter Code.** Meldungen mit Knopf bleiben stehen, bis man sie schliesst. Die Kontrastprüfung rechnet mit den aufgelösten Vorlagenwerten und Farben. «Noch gespielt» heisst in sichtbaren Texten «noch nicht verfügbar». Beleg: PR #37, Kopf 7c2c0c4, Merge 072b800, Abnahme 9/9, 11 527 082 Bytes, Median 570 ms. Quellen: A 7556922496, B 7556837213, I19 7556930479.

### Runde 2, zuletzt gemergt

**F3b, Lösungsseiten Lernpfad-Dossier in der Fassung «Lernende».** Lösungsseiten fehlen in der Fassung «Lernende» bei «Frei gestalten» und bei «Original 1:1» in HTML und PDF. Im Original gibt es einen Schalter «Mit Lösungsseiten», sichtbar nur bei einem Dossier mit Lösungsseiten. Im Modus «Lernende» steht statt eines ausgeblendeten Schalters eine Meldung. Eine leere Seite nach dem Filtern fällt in der exportierten Fassung weg. Beide sichtbaren Änderungen sind angenommen. Beleg: PR #42, Kopf 1d35289, Merge da303d4. Review A 7559984823, Verifikation #15 von B 7559834431. Ein erster Kopf 51a1667 (Abnahme 19/19, 11 557 863 Bytes; Review A 7558661424) brauchte Korrekturrunde 1 (Marken, Schalter im Modus «Lernende»). Am Kopf 1d35289 (gemessen A): Bau 11 558 578 Bytes, `pruefen.sh` grün, `pruef-f3b.js` 21/21 (inklusive F3b-K1 und F3b-K2), Wächter `pruef-f3.js` 11/11 und `pruef-u1c.js` 10/10. Ladezeit im Wechsel: `main` 487 / 495 ms, F3b 530 / 476 ms (nicht ruhig). Nachmessung von C: 7559700083.

**A1a, Editor-Semantik für Vorlesehilfen.** Überschriften, Namen für Textrahmen und Seiten, Sprachangabe. Es gibt kaum sichtbare Änderung. Variante «Fokus-Sperre» (Vorschlag C 7559595360, von A angenommen 7559675418): in Ruhe `aria-hidden` und `contenteditable="false"` an der Fortsetzung, beides weg, sobald der Rahmen den Fokus hat. Beleg: PR #44, Kopf 848d954, Merge 1ba59d7. Review A 7560636336, Verifikation #15 von B 7560427325. Am Kopf 848d954 (gemessen A): Bau 11 610 861 Bytes, `pruefen.sh` Exit 0 (ein Lauf), `pruef-a1a.js` 10 von 11 Zeilen grün (A1a-1 bis A1a-6, B1, B2, B4 und 0 `pageerror` grün). Rot nur `A1a-B3` (Pfeiltasten, Altbefund, auf `main` da303d4 ebenso rot). Wächter `pruef-f3.js` 11/11, `pruef-a1b.js` 9/9, `pruef-f1.js` grün, `pruef-u2b.js` 10/11 (rot U2b-10 wegen der Skript-Falle «10-editor.js unverändert», kein Paketfehler, auf `main` wieder grün). Ladezeit im Wechsel: `main` 513 / 600 ms, A1a 550 / 526 ms. Angenommene Grenzen: Der Text steht zweimal, solange der Fokus im Rahmen der Fortsetzung ist. Chromium gibt dem Textrahmen den ganzen Text als Wert (A6, A7). Pfeiltasten führen nicht verlässlich in die Fortsetzung (Altbefund A8, Entscheid des Auftraggebers am 9.12.2026: Liste für später). `pruef-a1a.js` hat 11 Zeilen (B1 bis B4 neu, Commit 8aa81d9). Die nachträgliche Korrektur des Prüfskripts (PR #45) steht in Abschnitt 5.

## 3. Massstab: Grösse und Ladezeit gegen die Baseline

- **Grösse (Massstab 5).** Baseline 11 462 185 Bytes. Grenze +2 % = 11 691 428 Bytes. Der Massstab der SPEC misst +2 % gegen den Stand vor dem Paket. Hier gilt die Baseline als Bezug, das ist strenger. Schlusstest `main` 1ba59d7 (21 Pakete, gemessen A): 11 620 124 Bytes, das sind +157 939 Bytes und +1,38 %. Die Grenze ist eingehalten. Früherer Gesamtlauf: `main` da303d4 (20 Pakete) 11 614 865 Bytes, `main` 9d97db0 (18 Pakete) 11 605 602 Bytes (+1,25 %). Die Zahlen je Paket in Abschnitt 2 sind auf unterschiedlichem Stand gemessen und nicht addierbar.
- **Ladezeit (Massstab 6).** Grenze +20 % gegenüber der Baseline (Median aus 5 Läufen, laut SPEC §2). Baseline laut `docs/etappe-1-baseline.md`, Abschnitt 5.1: Median 642 ms (5 Läufe, 617 bis 713 ms), daraus folgt eine Grenze von rund 770 ms. Schlusstest `main` 1ba59d7, ruhig, ohne parallele Läufe (gemessen A): Median 540 / 498 / 482 ms. Alle drei Werte liegen unter der Baseline. Einschränkung: Die Baseline stammt aus der Messumgebung von Etappe 1, der Massstab verlangt dieselbe Maschine in derselben Sitzung (Baseline, Abschnitt 6). Eine Baseline-Messung auf derselben Maschine in derselben Sitzung ist offen. Früherer Gesamtlauf `main` da303d4: 520 / 486 / 525 ms (gemessen A); `main` 9d97db0: 514 ms (nicht ruhig). Die Mediane je Paket liegen zwischen 452 und 611 ms, die Streuung zwischen zwei Reihen bei etwa 15 % (N1).
- **Weitere Massstab-Punkte (1 bis 4).** Schlusstest `main` 1ba59d7: 43 Privat-Tests, 0 rot (gemessen A). `pruefen.sh` auf `main` 1ba59d7 Exit 1, weil eine Zeile in `test-a1a.js` wackelt (Abschnitt 5). Früherer Gesamtlauf `main` da303d4: `pruefen.sh` einmal rot wegen `test-f3b.js` (Zeile «Bausteine mit Textfluss», 4 statt 3 Seiten) während eines parallelen Laufs, drei Einzelläufe danach je 34 grün (Wackler, T32). Nach der Korrektur (PR #45): `pruefen.sh` auf `main` e3dea7a Exit 0, «alles grün» (gemessen A, ein Lauf).
- **Tippen im grossen Dokument.** `tippen-gross.js` auf `main` 1ba59d7 (gemessen A): bestanden, 3,6 ms je Zeichen (Vorgabe höchstens 50), erzeugtes Dokument 1667 Absätze und 50 Seiten, Import 3020 ms, 0 Seitenfehler, längste lange Aufgabe 87 ms.
- **Direkte `.bloecke`-Zugriffe.** `main` 1ba59d7 (gemessen A): 362 Zugriffe, Grundwert 364 (Hinweiszeile von `pruefen.sh`). Siehe T6 in Abschnitt 4.

## 4. Was bewusst nicht gemacht wurde: Liste für später

`docs/liste-fuer-spaeter.md` führt 143 Punkte: Fehler und Risiko 54 (R), Bedienung 24 (B), Barrierefreiheit 8 (A), Tests und Skripte 32 (T), nicht geprüft oder noch zu messen 25 (N). Neu seit dem Stand 19 von 21: R54, A8 und T32. Früher neu: die Randbefunde des Querschnitts von B (R46 bis R49), die Funde aus dem Audit der 27 Browser-Tests (T21 bis T31) und das Run-Book (T20). Laut B sind R35 und T15 Scheinfunde. Doppelt oder überschneidend sind R33/R34, N2/N8, B16/B9, R16/R19/R20/B15 und B1 (= U2d). Die wichtigsten Punkte:

1. **R16:** Erledigt mit F3b (gemergt als da303d4). Die Lösungsseiten eines Lernpfads fehlten in der Fassung «Lernende» bei «Original 1:1» und bei «Frei gestalten». Ob «In Bausteine umwandeln» dasselbe leistet: offen.
2. **R1:** `LW.fehlerText` meldet «keine Verbindung zum Internet», auch wenn nur `lib/`-Dateien fehlen. Auf `main` weiter so.
3. **R11 und R12:** SVG-Medien werden bei «Frei gestalten» ohne `LW.svgBereinige` gespeichert. K2 nutzt noch den Behelf `svgSaeubern`.
4. **R13:** Eine Kommentar-Kennung `__proto__` in einer Projektdatei führt zu einem `pageerror` und verändert `Object.prototype`.
5. **R7:** Während der Probe «Hauptrahmen verbinden» wartet nur das Timer-Autosave. `beforeunload`, `visibilitychange` und ⌘S können den Probestand speichern.
6. **T6:** Der `.bloecke`-Grundwert 364 ist veraltet. Ist-Wert auf `main` 1ba59d7: 362 (gemessen A, 9.12.2026). Verlauf: 364, mit K1 362, mit K2 360, mit F3 361, mit U3a 362. Frühere Messung von B auf `main` 9d97db0: ebenfalls 362 (7559834950, von der Leitung damals nicht nachgemessen). Entscheid zum Senken des Grundwerts: offen, Empfehlung A: auf 362 senken.
7. **T19:** Die Prüfzeile `F3-1a` (Serienbrief als PDF) scheiterte früher bei rund 1 von 6 Läufen. `pruef-f3.js` wartet jetzt mit `flussRuhig` (Commit 683ca96). Im Schlusstest 11/11 grün, nicht über viele Läufe belegt. Die Ursache ist nicht abschliessend geklärt.
8. **R46 bis R50:** Vier kleine Randbefunde aus dem Querschnitt über die 18 Pakete (gelesen, B; keine kritischen Wechselwirkungen): `F6` im offenen Inline-Feld wird blockiert, ein Null-Guard fehlt in `10-editor.js:1272`, `CSS.escape` fehlt in `59-kasten.js:252`, ein veralteter CSS-Kommentar. Dazu R50: Der PDF-Export prüft `LW.fluss.beschaeftigt()` nicht (Befund Subagent, nicht nachgeprüft), vermutlich die Ursache von T19.
9. **T22 und T21:** Aus dem Audit der 27 Browser-Tests (B, gelesen): `test-u2b.js:407-412` vergleicht `git diff` an `10-editor.js` mit leer und bricht auf jedem Branch, der `10-editor.js` ändert (bei A1a eingetreten, rot U2b-10, kein Paketfehler). `test-u4.js:27` wartet mit einer Bedingung, die immer wahr ist. Zusammen mit T5 sind das Tests, die nichts abwarten oder nichts prüfen.
10. **R54, A8 und T32:** Entscheid des Auftraggebers am 9.12.2026: A8 und R54 kommen auf die Liste für später, kein eigenes Paket. R54: «Bearbeitbar übernehmen» bricht am grossen Dossier nach rund 56 ms mit einer Verlust-Meldung ab, es entsteht kein Dokument (Befund Subagent, nicht nachgeprüft, nicht geklärt). A8: Pfeiltasten führen nicht verlässlich in die Fortsetzung (Altbefund, `A1a-B3`). T32: `test-f3b.js` wackelt bei parallelen Läufen.
11. **N1 und N2:** Die Ladezeit ist im Schlusstest ruhig gemessen (Abschnitt 5). Die Nachmessung am grossen Dossier des Auftraggebers liegt vor (Abschnitt 5, Befund Subagent, nicht nachgeprüft). Die Seitenzahl «162» ist ungeklärt (Abschnitt 7).

## 5. Schlusstest (Welle 4)

Der Schlusstest lief auf `main` 1ba59d7 (21 Pakete), ohne parallele Läufe (gemessen A). Ablauf und Reihenfolge: `docs/etappe-4-schlusstest-ablauf.md`. Ein früherer Gesamtlauf auf `main` da303d4 (20 Pakete) liegt ebenfalls vor (gemessen A).

- **Bau, Grösse, Prüfsumme:** 11 620 124 Bytes, +157 939 Bytes, +1,38 % gegen die Baseline 11 462 185 (Grenze +2 % = 11 691 428). SHA-256 6d23621b0ee6211af9a24563d3c91111af2f99275c1a565f969760c72061a7dd. Das deckt sich mit der Messung von B (7560783725). Früherer Gesamtlauf: da303d4 11 614 865 Bytes.
- **Massstab 1 bis 4:** 43 Privat-Tests, 0 rot (gemessen A). `pruefen.sh` auf `main` 1ba59d7 endet mit Exit 1. Ursache: Die Zeile «A-Bed. 3: Pfeil runter bringt die Schreibmarke vom ersten Teil in die Fortsetzung» in `test-a1a.js` wackelt. Auf `main` waren es 4 Einzelläufe mit 2 rot und 2 grün, am Kopf 848d954 2 Läufe mit 1 rot und 1 grün. Das ist ein Wackler des Tests, kein Befund am Paket (Pfeiltasten: Altbefund A8). Nach der Korrektur (PR #45, siehe unten) auf `main` e3dea7a: Exit 0 (gemessen A, ein Lauf).
- **Korrektur des Prüfskripts, PR #45** (Ast `opus-c/r2-a1a-k1`, Kopf 29c21dd). Der PR ändert nur `ziel/tests/browser/test-a1a.js` (+31/−5). Die zwei Pfeiltasten-Zeilen sind als bekannter Altbefund A8 vermerkt (`t.bekannt`). Neu geprüft wird, dass `focus()` am Rahmen der Fortsetzung die Sperre aufhebt und das Tippen genau einmal ankommt. Der Bau ist bit-identisch zu `main` 1ba59d7 (11 620 124 Bytes, gleiche Prüfsumme; gemessen A und B). `pruefen.sh` am Kopf 29c21dd: Exit 0, «alles grün» (gemessen A). #15 von B: bestanden (7561484814; B ohne Browser-Tests). Der frühere Auftrag an C steht in #19 / 7561100546. Nachgetragen: zehn Einzelläufe von `test-a1a.js`: zehnmal Exit 0, sechsmal «43 grün», viermal «42 grün, 1 bekannt» (gemessen A); Review A 7561762414, bestanden; Merge-Commit e3dea7a; `pruefen.sh` mit `LW_TESTS=1` auf `main` e3dea7a nach dem Merge: Exit 0, «alles grün», 43 Privat-Tests 0 rot, Bau 11 620 124 Bytes, Prüfsumme unverändert (gemessen A, ein Lauf).
- **Alle Abnahmen von A** (`sh tests/abnahme-a/alle-abnahmen.sh`): 18 von 19 Paketen grün, 188 grüne Zeilen, 1 rote (`A1a-B3`, Pfeiltasten, Altbefund, auf `main` da303d4 ebenso rot). Früherer Gesamtlauf da303d4 (20 Pakete): 18 von 19 grün, 183 grüne Zeilen, rot nur a1a (damals noch nicht auf `main`). Früherer Gesamtlauf 9d97db0: 16 von 19, 161 Zeilen.
- **Ladezeit (Massstab 6), ruhig:** Median 540 / 498 / 482 ms (Baseline 642 ms, Grenze rund 770 ms). Früherer Gesamtlauf da303d4: 520 / 486 / 525 ms.
- **Grosses Dokument (`tippen-gross.js`), `main` 1ba59d7 (gemessen A):** bestanden, 3,6 ms je Zeichen (Vorgabe höchstens 50), 1667 Absätze, 50 Seiten, Import 3020 ms, 0 Seitenfehler, längste lange Aufgabe 87 ms.
- **Verifikation #15 von B auf demselben Stand:** Prüfsumme bestätigt (7560783725). Der Teil von B bestand (7560783725). B hat `pruefen.sh` ohne `LW_TESTS=1` gemessen (kein Playwright), Browser-Tests bei B nicht geprüft (7561139005).
- **Lauf ohne `lib/`-Nebenordner (`LW_OHNE_ORDNER=1`):** Befund Subagent, nicht nachgeprüft. `test-export.js` ist so nicht lauffähig, weil der Test `lib/pdfjs-pdf.min.js` selbst lädt. Die PDF-Werkstatt ohne Nebenordner ist mit 13 Prüfungen grün. Eigener Lauf: offen.
- **`.bloecke`-Grundwert:** Ist-Wert 362 gegen Grundwert 364 auf `main` 1ba59d7 (gemessen A). Entscheid offen (T6, Abschnitt 4).
- **Nachmessung am grossen Dossier** (116 Seiten, `main` da303d4; Befund Subagent, nicht nachgeprüft). Nur diese Zahlen liegen vor:
  - «Frei gestalten»: Median 6,7 s bis zur Meldung, 8,3 s bis ruhig, 116 Seiten, 0 Fehler. Im Testbrowser nur mit einem Ersatz für den Browser-Speicher messbar. Im Artefakt nicht geprüft.
  - «Original 1:1»: 116 Seiten.
  - «In Bausteine umwandeln»: 164 Seiten (ein Lauf).
  - «Bearbeitbar übernehmen»: bricht nach rund 56 ms mit einer Verlust-Meldung ab, es entsteht kein Dokument (R54, auf der Liste für später).
  - Das grosse Dossier ist das Dossier des Auftraggebers. Ob die Seiten nach der Übernahme richtig aussehen und sich bearbeiten lassen: nicht geprüft.
- **Weitere Nachmessungen, alle offen:** `.ppt` im PowerPoint-Weg, Band «Layout» unter 1440 px, Zeile `U2d-23` auf `main`, Eingrenzung von `F3-1a`.

## 6. Was nicht geprüft wurde

- Bildschirmleser am echten Gerät (A1a, A1b): die Skripte prüfen Rollen und Namen im DOM, nicht die Ausgabe von VoiceOver.
- Echtes Excel und echte Zwischenablage (U2d): die Abnahme baut die Zwischenablage nach.
- Laufzeit des Artefakts (`window.claude`): Vault, Claude-Hilfen und Konto-Speicher laufen im Test nur mit eingeschleustem Ersatz (U4).
- Gleichwertigkeit des Konnektors mit dem Add-in: laut SPEC-r2 Abschnitt 5 nicht prüfbar.
- Browser-Tests und Ladezeit sind bei allen B-Verifikationen nur im Container von A und C gemessen (N20). B hat lokal kein Playwright und konnte die Browser-Tests nirgends selbst laufen lassen. Die Abnahmezahlen der Browser-Tests stammen von A und C. B hat 27 Browser-Tests gelesen (Audit 7559764694, T21 bis T31), nicht ausgeführt.
- Aussehen und Bearbeitbarkeit des grossen Dossiers nach der Übernahme, `.ppt`-Weg, Band «Layout» unter 1440 px, `U2d-23` auf `main`: offen (Abschnitt 5).
- Weitere offene Punkte: N3 bis N25 der Liste für später. Ein vollständiger Abgleich dieser Liste mit den tatsächlichen Prüfungen: offen.

## 7. Was unklar ist

- Ob ein Integrations-Branch nötig ist. `docs/Vorgehensplan.md` sieht einen vor, der Ablauf des Schlusstests hält ihn für unnötig, weil die Pakete einzeln und konfliktfrei nach `main` gemergt wurden. B stimmt zu (I19 / 7557844314).
- Die Ursache der Schwankung bei `F3-1a` (Umbruch oder Zeitpunkt des PDF-Abgriffs). Seit `flussRuhig` im Schlusstest 11/11, nicht über viele Läufe belegt.
- Ob das Verhalten bei «Bearbeitbar übernehmen» am grossen Dossier (R54) ein Fehler des Programms oder der Messumgebung ist.
- Warum die Zeile «A-Bed. 3» in `test-a1a.js` wackelt. PR #45 behandelt sie als bekannten Altbefund (A8), eine Ursache ist damit nicht geklärt.
- Die Angabe «162 Seiten» in den Unterlagen. Sie kam bei der Nachmessung auf keinem Weg heraus: «Frei gestalten» und «Original 1:1» ergaben 116 Seiten, «In Bausteine umwandeln» 164 (Befund Subagent, nicht nachgeprüft). `docs/etappe-2-funde-a.md` nennt 162 Seiten für ein Dossier aus Etappe 2. Die Herkunft ist nicht geklärt.
- Der Entscheid zur Lücke «___» bei Lehr-Stellen in der Auswahl (R30, U4).
- Weitere `unklar`-Punkte der Liste für später (zum Beispiel R10, R14, R19, R20, B2, B3, B16, N13, N16).

## 8. Was mir ausserdem aufgefallen ist

- `docs/Vorgehensplan.md` nennt als Ergebnis `docs/etappe-4-abschluss.md` (Zeilen 199 und 244, gelesen). Das ist diese Datei. Der Entwurf liegt unverändert unter `docs/etappe-4-abschlussbericht-entwurf.md`.
- Die Zahl der Privat-Tests auf `main` (43, im Schlusstest bestätigt) weicht von der Arbeitskopie und von SPEC §2 (42) ab. Ursache laut B (7559834950): U2a (PR #33) hat `ziel/tests/privat/test-tabellen-verbunden.js` neu hinzugefügt. `ziel/tests/alle.sh:2` und `ziel/tests/LIESMICH.md:16` nennen noch «42» (T20; per `git show origin/main` gelesen). Auch das Run-Book in `ziel/CLAUDE.md` ist veraltet (Bytes, Bibliotheksliste ohne `mermaid`, Grundwert).
- Die Quellen widersprechen sich beim Bezug der Grössengrenze: SPEC §2 misst gegen den Stand vor dem Paket, dieser Bericht gegen die Baseline.
- `pruef-u2b.js` ist am Kopf von A1a rot (U2b-10), obwohl das Paket nicht schuldig ist. Das ist die Skript-Falle aus T22.
- Neue Ideen und offene Verbesserungen stehen in der Liste für später (zum Beispiel B5 bis B7 und B24: gemeinsames Fenster «Inhalte und Bausteine», fünfte Vorlage «Vault-Abschnitt kombinieren»).

## 9. Wie es weitergehen kann

Fünf Vorschläge aus `docs/liste-fuer-spaeter.md` (143 Punkte). Es sind Vorschläge der Leitung, nichts davon ist beschlossen.

1. **Vorschlag, R54:** «Bearbeitbar übernehmen» am grossen Dossier klären, damit entweder ein Dokument entsteht oder die Meldung ehrlich sagt, warum nicht.
2. **Vorschlag, R1:** Die Fehlermeldung «keine Verbindung zum Internet» so ändern, dass sie fehlende Programmdateien nicht als Netzproblem ausgibt.
3. **Vorschlag, R7:** Beim Probieren von «Hauptrahmen verbinden» auch beim Schliessen und bei ⌘S sauber speichern.
4. **Vorschlag, R11 und R12:** SVG-Bilder bei «Frei gestalten» durch dieselbe Reinigung schicken wie überall sonst.
5. **Vorschlag, T21 und T22:** Die Prüfskripte reparieren, die nichts abwarten oder auf jedem Branch rot werden, damit künftige Prüfungen verlässlich sind.
