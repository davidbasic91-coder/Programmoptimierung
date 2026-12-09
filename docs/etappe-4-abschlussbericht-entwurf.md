# Etappe 4: Abschlussbericht (Entwurf)

**Stand:** `main` 9d97db0, nachgeführt am 9.12.2026, 17:20 UTC. Entwurf für die 18 gemergten Pakete. Was fehlt, steht als «[offen: …]» oder «[offen]». Zahlen je Paket stammen aus `docs/etappe-4-abschluss-geruest.md` (dort aus GitHub-Kommentaren abgeschrieben, nicht neu gemessen), aus `docs/etappe-4-schlusstest-ablauf.md` und aus `docs/liste-fuer-spaeter.md`. Die Zahlen zum Gesamtlauf hat die Leitung gemessen. Vorab-Befunde eines Subagenten sind als solche gekennzeichnet und nicht nachgeprüft. Kürzel: «A» = Review #14, «B» = Verifikation #15, «I19» = Issue 19.

## 1. Kurzfassung

Etappe 4 hat 21 Pakete geplant: 9 aus Runde 1 (`docs/SPEC.md`) und 12 aus Runde 2 (`docs/SPEC-runde-2.md`). 18 sind auf `main`: alle 9 aus Runde 1 und 9 aus Runde 2. Sie sichern den Kern gegen Abstürze und Datenverlust, härten die Eingabe und machen das Tippen in grossen Dossiers schneller. Dazu kommen neue Wege für PDF, Dateien, Tabellen, Kästen, Vault und Claude-Hilfen. Offen sind drei Pakete. F3b ist als PR #42 gestellt und noch nicht gemergt. U3b ist gebaut, hat aber noch keinen PR. A1a ist noch nicht gestellt. Offen ist auch der Schlusstest (Welle 4). Ein Gesamtlauf auf `main` 9d97db0 (von der Leitung gemessen) ergab: `pruefen.sh` grün, 16 von 19 Abnahmepaketen grün, 161 grüne Prüfzeilen. Rot sind nur a1a, f3b und u3b, weil diese Pakete noch nicht auf `main` sind. Die Seitengrösse liegt bei 11 605 602 Bytes (+1,25 % gegen die Baseline) und damit unter der Grenze von +2 %. Die Ladezeit ist bisher nur unter Fremdlast gemessen. Die ruhige Messung steht aus.

## 2. Pakete

Je Paket: was sich für die Nutzerin oder den Nutzer ändert, danach der Beleg. «Bytes» und «Median» sind die Werte aus dem Kommentar des Reviews. Sie sind je Paket auf unterschiedlichem Stand gemessen und nicht addierbar. Bei mehreren Medianen steht die Reihenfolge wie im Kommentar.

### Runde 1

**T1, Testgerüst, `pruefen.sh`, Pflicht-Abläufe.** Für die Bedienung ändert sich nichts. Es gibt jetzt ein Testgerüst unter `ziel/tests/` und ein repariertes `pruefen.sh`, das Fehler wirklich meldet. Beleg: PR #20, Kopf 2d96946, Merge ef2fcf3 (auf `main` mit #21 als 3cc41a3). Abnahme 4/4 Ja/Nein-Kriterien (A, 7550145696; B bestätigt sie in 7550244154), dazu 42/42 Privat-Tests. Bytes 11 462 185. Median: nicht gemessen, weil das Bauergebnis unverändert ist (A: «Ladezeit darum nicht gemessen»; B: bit-identisch). Quellen: A 7550145696, B 7550244154, I19 7550274990.

**K1, Abstürze und Datenverlust im Kern.** Objektformate auf verketteten Rahmen, Export mit Lösungen in Kästen und das Wiederherstellen von Sammlungen führen nicht mehr zu Abstürzen oder stillem Datenverlust. Eine beschädigte Sammlung wird nicht mehr überschrieben. Der Browser warnt beim Schliessen, solange noch gespeichert wird. Beleg: PR #23, Kopf 0a4c9be, Merge 873cf9f, Abnahme 5/5, 11 465 536 Bytes, Median 586 / 541 ms. Quellen: A 7551143195, B 7552845164, I19 7551299449.

**K2, Projektdatei-Medien, Grössenprüfung, `htmldossier`-Roundtrip.** Bilder in Projektdateien gehen beim Laden nicht mehr verloren. «Original 1:1» lässt sich als Projektdatei speichern und wieder öffnen. Zu grosse Projektdateien werden beim Speichern gemeldet, statt später unlesbar zu sein. Beleg: PR #24, Kopf b5d85fb, Merge fd5f991, Abnahme 3/3, 11 469 443 Bytes, Median 508 / 517 ms. Quellen: A 7551353667, B 7552792767, I19 7553013504.

**U1a, Lernpfad-HTML: 1-Klick-Start «Frei gestalten».** Ein Lernpfad-HTML öffnet ohne Zwischendialog direkt als «Frei gestalten». Die drei anderen Wege bleiben über «Anders übernehmen …» erreichbar. Beleg: PR #22, Kopf 20b8292, Merge 5e535b8, Abnahme 4/4, 11 463 702 Bytes, Median 576 ms (am früheren Kopf 9c339fe gemessen, am Endkopf nicht neu gemessen). Quellen: A 7550749063 und 7550902636, B 7552792030, I19 7553013504.

**F1, Bildwerkzeuge und zentrales Feldregister.** Zuschneiden, Drehen, Ersetzen und die Menüs funktionieren auch bei Bildern mit Textumfluss, Rahmenstil, Spiegelung, auf der Musterseite und bei Bildblöcken nach dem Word-Import. Echte Grafiktypen wie Diagramm oder Formel bleiben geschützt. Beleg: PR #27, Kopf 9d815a9, Merge d314d53, Abnahme «alle 3 Punkte grün», 11 468 966 Bytes, Median 487 / 481 ms. Quellen: A 7551855119, B 7552815617, I19 7553013504.

**F3, Serienbrief-PDF, Fassung «Lernende», Lernpfad-PDF.** Der Serienbrief als PDF enthält den Text auf allen Seiten. Export, Vorführung, Handzettel und Bausteine-Fenster geben standardmässig die Fassung «Lernende» aus (ohne Stellen «Nur Lehrperson», Kasten-Lösungen, Notizen, Kommentare). Die Lehrpersonenfassung wählt man bewusst. Lösungsseiten eines Lernpfad-Dossiers sind damit noch nicht erfasst (siehe F3b). Beleg: PR #28, Kopf 3f1fdff, Merge 8f1d34e, Abnahme 9/11 bei Merge (nachgemessen mit F2: 11/11), 11 474 027 Bytes, Median 505 / 490 ms. Quellen: A 7552516419, B 7552816334, I19 7553013504, Nachmessung A 7553378387.

**F2, Editor-Kernfunktionen.** Wörter werden bei geteilten Absätzen richtig gezählt. Bilder lassen sich einfügen und hineinziehen. Einfügen aus Google Docs und Excel klebt nicht mehr zusammen. Das Menü «Ausfüllfelder» zeigt die vier echten Feldarten. Handzettel und Mermaid laufen auch ohne Nebenordner, die PDF-Werkstatt zeigt einen Hinweis, wenn pdf.js fehlt. Beleg: PR #29, Kopf ab2c2d2, Merge 6cde001, Abnahme 7/7, 11 484 248 Bytes, Median 493 / 486 ms. Quellen: A 7553378387, B 7553448619, I19 7553461859.

**S1, Sicherheit und Eingabe-Härtung.** Präparierte Projektdateien lösen weder Code noch Abstürze aus. Die Mermaid-Vorschau erscheint als Bild. Vorlesen nimmt standardmässig lokale Stimmen. Fest eingetragene Benutzerpfade sind aus dem Code entfernt. Beleg: PR #30, Kopf 8f91e14, Merge 680b9ff, Abnahme 8/8 (nach Korrekturrunde 2), 11 503 362 Bytes, Median 496 / 482 ms. Quellen: A 7555364767, B 7555206569, I19 7555378827.

**P1, Performance: Lernpfad-Dossier, DOM, Glas.** Tippen in grossen Dokumenten reagiert schneller. Die Auswahl wird je Änderung nur einmal berechnet, das Verteilen des Textflusses beim Tippen wird gebündelt. Beleg: PR #31, Kopf bd7d397, Merge aad1c69, Abnahme: kein Wert n/n im Kommentar, `tippen-gross.js` «bestanden» (A: 3,2 ms je Zeichen, vorher 60 ms; Vorgabe der SPEC: höchstens 50 ms je Zeichen), `pruef-s1.js` 8/8 und `pruef-f2.js` 7/7 grün, 11 516 563 Bytes, Median 491 / 611 / 551 / 469 ms. Quellen: A 7555615672, B 7555526324, I19 7555639436. Die Nachmessung am echten Dossier des Auftraggebers steht aus (siehe Abschnitt 5). B nennt für `tippen-gross.js` 6,9 ms je Zeichen (Wert von C, von B nicht selbst gemessen). Die Mediane stammen aus einer Messung unter Fremdlast, A holt die ruhige Messung im Schlusstest nach.

### Runde 2

**U1b, PDF-Werkstatt, Brücke ins Dokument.** Ein neuer Knopf «In ein Dokument übernehmen …» macht aus den gewählten PDF-Seiten ein neues Dokument, wahlweise als Text oder als Seite als Bild. Beleg: PR #32, Kopf 346708e, Merge d43768c, Abnahme 8/8, 11 525 319 Bytes, Median 525 ms. Korrektur Fehlerzweig PR #36: Kopf 0ec5597, Merge 83bd454, Abnahme 8/8, 11 529 945 Bytes. Quellen: A 7556219489 (#36: 7556674896), B 7556141239 (#36: 7556556180), I19 7556229455 (#36: 7556682265).

**U1c, Ein Eingang für alle Dateien.** In der Bibliothek gibt es einen einzigen Knopf «Datei übernehmen». Er erkennt Word, PowerPoint, HTML, PDF und Projektdateien an der Endung. Das alte Menü mit vier Punkten entfällt, die Befehle bleiben über ⌘K. Beleg: PR #38, Kopf 1e86115, Merge 9ff9abb, Abnahme 10/10, 11 533 724 Bytes, Median 547 ms. Quellen: A 7557273930, B 7557167159, I19 7557281898.

**U2a, Tabellen mit verbundenen Zellen.** Zeilen und Spalten einfügen oder löschen geht auch bei verbundenen Zellen, nach den Regeln von Word. Sortieren bleibt dort gesperrt, die Meldung sagt, was geht. Beleg: PR #33, Kopf 07c557c, Merge 44d4be7, Abnahme 9/9, 11 520 953 Bytes, Median 517 ms. Quellen: A 7556315692, B 7556141951, I19 7556320939.

**U2b, Kästen und Formen direkt auf der Seite schreiben.** Doppelklick auf Titel oder Text eines Kastens öffnet ein Schreibfeld direkt auf der Seite. Das Verlassen des Felds ist ein Rückgängig-Schritt. Der Dialog bleibt für Art, Farbe, Einträge und Lösung. Beleg: PR #41, Kopf 2b60df3, Merge 9d97db0, Abnahme 11/11, 11 535 802 Bytes, Median 546 / 548 ms. Quellen: A 7558327647, B 7557878904, I19 7558348713.

**U2c, Zeichenvorlagen rechts, CSS-Überlauf, Kollisionen, Mindestgrössen.** Im Reiter «Formatvorlagen» steht ein neuer Abschnitt «Zeichenvorlagen». Auswahlfelder laufen nicht mehr über den Rand. Die Formatvorlagen-Liste wird von einer Regel des Dialogs «Sichern und Fassungen» nicht mehr gekürzt. Kleine Schriften und Klickflächen haben Mindestgrössen (Schrift mindestens 12 px, Klickfläche mindestens 24 × 24 px). Beleg: PR #39, Kopf 135d411, Merge 402a4d9, Abnahme 10/10, 11 522 045 Bytes (Stand vor dem Merge von U1c), Median 530 ms. Quellen: A 7557386213, B 7557255633, I19 7557391970.

**U2d, Tabelle aus Excel oder dem Web einfügen.** ⌘V ergibt eine echte Tabelle statt eines Absatzes je Zeile. Excel-eigene Zellformate werden nicht übernommen. Beleg: PR #40, Kopf c3ad14c, Merge 71b5713, Abnahme 24/24, 11 527 217 Bytes, Median 490 ms (A baute gegen `main` vor U1c und U2c, nach dem Merge ist neu zu messen). Quellen: A 7557736460, B 7557538018, I19 7557743261.

**U3a, Vault, grosses Fenster mit Vorschau und echten Blöcken.** Das Vault-Fenster lässt sich gross öffnen. Vorschau und Einfügen zeigen dieselben Blöcke: Überschriften, Listen und Tabellen statt Markdown-Zeichen. Der Rückgängig-Schritt heisst «Vault-Text einfügen». Beleg: PR #34, Kopf ff829ec, Merge aa250eb, Abnahme 10/10, 11 534 712 Bytes, Median 538 ms. Quellen: A 7557032901, B 7556760199, I19 7557035257.

**U4, Claude-Reiter, freier Auftrag, Kästen im Kontext.** Im Reiter «Claude-Hilfen» gibt es ein Feld «Auftrag an Claude», einen Knopf «Senden …» und eine Auswahl «Vorlage …». Der Text wird vor dem Senden angezeigt, jede Änderung ist einzeln übernehmbar. Kästen gehören zum Kontext, Lösungen nicht. Beleg: PR #35, Kopf 3b6cc9f (Korrektur 2; vorher 03a8d3a), Merge 079e42b, Abnahme 14/14, 11 541 934 Bytes, Median 529 / 590 ms. Quellen: A 7558327119, B 7557793743, I19 7558348713.

**A1b, Meldungen, Kontrastprüfung, Wörter, toter Code.** Meldungen mit Knopf bleiben stehen, bis man sie schliesst. Die Kontrastprüfung rechnet mit den aufgelösten Vorlagenwerten und Farben. «Noch gespielt» heisst in sichtbaren Texten «noch nicht verfügbar». Beleg: PR #37, Kopf 7c2c0c4, Merge 072b800, Abnahme 9/9, 11 527 082 Bytes, Median 570 ms. Quellen: A 7556922496, B 7556837213, I19 7556930479.

### Noch nicht gemergt

**F3b, Lösungsseiten Lernpfad-Dossier in der Fassung «Lernende».** Geplante Wirkung laut SPEC-r2: Lösungsseiten fehlen in der Fassung «Lernende» bei «Frei gestalten» und bei «Original 1:1» in HTML und PDF. Im Original gibt es einen Schalter «Mit Lösungsseiten», sichtbar nur bei einem Dossier mit Lösungsseiten. Stand: PR #42, Kopf 51a1667, nicht gemergt. Abnahme 19/19, Bau 11 557 863 Bytes, Wächter F3 11/11 und U1c 10/10 (von A). Review A 7558661424 «Korrekturrunde 1»: Der Schalter gilt im Modus «Lernende», und der Druck setzt die Marken nicht selbst. Median und Merge-Commit: [offen].

**U3b, Begriffe und rechte Leiste.** Geplante Wirkung laut SPEC-r2: einheitliche Wörter «Kasten», «Baustein» und «Textkürzel», die rechte Leiste heisst «Rechte Leiste». Stand: von C gebaut, Ast `opus-c/r2-u3b` @f5baa6f, Bau 11 605 533 Bytes, die Messung läuft, noch kein PR. Abnahme, Median, Merge-Commit: [offen].

**A1a, Editor-Semantik für Vorlesehilfen.** Geplante Wirkung laut SPEC-r2: Überschriften, Namen für Textrahmen und Seiten, Sprachangabe. Es gibt keine sichtbare Änderung. Stand: noch nicht gestellt. Abnahme, Bytes, Median, Merge-Commit: [offen].

## 3. Massstab: Grösse und Ladezeit gegen die Baseline

- **Grösse (Massstab 5).** Baseline 11 462 185 Bytes. Grenze +2 % = 11 691 428 Bytes. Der Massstab der SPEC misst +2 % gegen den Stand vor dem Paket. Hier gilt die Baseline als Bezug, das ist strenger. Letzte gemessene Zahl: `main` 9d97db0 baut 11 605 602 Bytes, das sind +1,25 %. Ausserhalb von `main`: F3b 11 557 863 Bytes, U3b 11 605 533 Bytes. Die Grenze ist eingehalten. Die Zahlen je Paket im Gerüst reichen von 11 462 185 (T1) bis 11 541 934 (U4). Sie sind auf unterschiedlichem Stand gemessen. Der Wert für `main` ist der einzige, der alle 18 Pakete zusammen abbildet.
- **Ladezeit (Massstab 6).** Grenze +20 % gegenüber der Baseline auf derselben Maschine in derselben Sitzung (Median aus 5 Läufen, laut SPEC §2). Letzte gemessene Zahl: Median 514 ms im selben Gesamtlauf auf `main` 9d97db0 (von der Leitung gemessen). Diese Messung ist nicht ruhig und hat darum nur beschränkte Aussagekraft. Die Mediane je Paket liegen zwischen 469 und 611 ms, die Streuung zwischen zwei Reihen liegt bei etwa 15 % (N1 der Liste für später). Baseline-Ladezeit laut `docs/etappe-1-baseline.md`, Abschnitt 5.1: Median 642 ms (5 Läufe, 617 bis 713 ms). Daraus folgt eine Grenze von +20 % = rund 770 ms. Diese Baseline stammt aus der Messumgebung von Etappe 1. Der Wert 514 ms stammt aus einer anderen Sitzung und ist damit nicht gegen 642 ms vergleichbar, weil der Massstab dieselbe Maschine in derselben Sitzung verlangt (Abschnitt 6 der Baseline). Eine Baseline-Messung auf derselben Maschine wie der Gesamtlauf: [offen]. Ruhige Messung (`node tests/messen.js 7`, dreimal im Wechsel mit der Baseline): [offen: Schlusstest].
- **Weitere Massstab-Punkte (1 bis 4).** Im Gesamtlauf auf `main` 9d97db0 (von der Leitung gemessen): `pruefen.sh` grün, 161 grüne Prüfzeilen. Ergebnis auf dem Endstand mit allen 21 Paketen: [offen: Schlusstest].

## 4. Was bewusst nicht gemacht wurde: Liste für später

`docs/liste-fuer-spaeter.md` führt 111 Punkte: Fehler und Risiko 45 (R), Bedienung 20 (B), Barrierefreiheit 5 (A), Tests und Skripte 19 (T), nicht geprüft oder noch zu messen 22 (N). Laut B sind R35 und T15 Scheinfunde. Doppelt oder überschneidend sind R33/R34, N2/N8, B16/B9, R16/R19/R20/B15 und B1 (= U2d). Die wichtigsten Punkte:

1. **R16:** Die Lösungsseiten eines Lernpfads sind in der Fassung «Lernende» noch drin bei «Original 1:1», bei «Frei gestalten» und bei «In Bausteine umwandeln». Das ist der Gegenstand von F3b.
2. **R1:** `LW.fehlerText` meldet «keine Verbindung zum Internet», auch wenn nur `lib/`-Dateien fehlen. Auf `main` weiter so.
3. **R11 und R12:** SVG-Medien werden bei «Frei gestalten» ohne `LW.svgBereinige` gespeichert. K2 nutzt noch den Behelf `svgSaeubern`.
4. **R13:** Eine Kommentar-Kennung `__proto__` in einer Projektdatei führt zu einem `pageerror` und verändert `Object.prototype`.
5. **R7:** Während der Probe «Hauptrahmen verbinden» wartet nur das Timer-Autosave. `beforeunload`, `visibilitychange` und ⌘S können den Probestand speichern.
6. **T6:** Der `.bloecke`-Grundwert 364 ist veraltet. Der Ist-Wert ist 362 (Vorab-Befund eines Subagenten, von der Leitung nicht nachgeprüft). Verlauf: 364, mit K1 362, mit K2 360, mit F3 361, mit U3a 362. Ob der Grundwert gesenkt wird, ist im Schlusstest zu entscheiden.
7. **T19:** Die Prüfzeile `F3-1a` (Serienbrief als PDF) scheitert bei rund 1 von 6 Läufen. Die Ursache ist nicht geklärt.
8. **N1 und N2:** Die ruhige Ladezeit und die Nachmessung am echten Dossier fehlen noch. Die Seitenzahl «162» ist ungeklärt (siehe Abschnitt 7).

## 5. Schlusstest (Welle 4)

Der Schlusstest ist noch nicht gelaufen. Ablauf und Reihenfolge stehen in `docs/etappe-4-schlusstest-ablauf.md`. Ein Gesamtlauf auf `main` 9d97db0 liegt vor (von der Leitung gemessen). Er ersetzt den Schlusstest nicht, weil F3b, U3b und A1a fehlen.

- Frischer Stand, Grösse und Prüfsumme von `main`: 9d97db0 baut 11 605 602 Bytes (gemessen). Prüfsumme: [offen]
- Massstab 1 bis 4 (`LW_TESTS=1 sh pruefen.sh`, 43 Privat-Tests, 0 `pageerror`): `pruefen.sh` grün, 161 grüne Prüfzeilen (gemessen). Privat-Tests und `pageerror` einzeln: [offen]
- Alle Abnahmen von A (`sh tests/abnahme-a/alle-abnahmen.sh`, 19 `pruef-*.js`): 16 von 19 grün (gemessen). Rot nur a1a, f3b, u3b, weil diese Pakete noch nicht auf `main` sind.
- Grosses Dokument (`tippen-gross.js`): [offen]
- Massstab 5 und 6 (Grösse, ruhige Ladezeit): Grösse +1,25 % (gemessen). Ladezeit Median 514 ms im Gesamtlauf, nicht ruhig. Ruhige Messung: [offen]
- Lauf ohne `lib/`-Nebenordner (`LW_OHNE_ORDNER=1`): Vorab-Befund eines Subagenten, nicht nachgeprüft. `test-export.js` ist so nicht lauffähig, weil der Test `lib/pdfjs-pdf.min.js` selbst lädt. Die PDF-Werkstatt ohne Nebenordner ist mit 13 Prüfungen grün. Eigener Lauf: [offen]
- Entscheid zum `BLOECKE`-Grundwert: Vorab-Befund eines Subagenten, Ist-Wert 362 gegen Grundwert 364. Entscheid: [offen]
- Nachmessungen:
  - «Frei gestalten» am grossen Dossier: Vorab-Befund eines Subagenten, nicht nachgeprüft. Ein Dossier mit 5,2 MB brauchte 5,7 s und ergab 116 Seiten, 0 `pageerror`. Im Testbrowser war das nur mit einem Eingriff messbar, weil `localStorage` voll war («Der Browser-Speicher ist voll oder gesperrt.»). Im Artefakt ist es nicht geprüft. Das Dossier des Auftraggebers: [offen]
  - `.ppt` im PowerPoint-Weg [offen], Band «Layout» unter 1440 px [offen], Zeile `U2d-23` auf `main` [offen], Eingrenzung von `F3-1a` [offen]
- Verifikation #15 von B auf demselben Commit: [offen]

## 6. Was nicht geprüft wurde

[offen: Liste nach dem Schlusstest abgleichen.] Bisher bekannt aus `docs/etappe-4-schlusstest-ablauf.md` (was der Schlusstest nicht leisten kann):

- Bildschirmleser am echten Gerät (A1a, A1b): die Skripte prüfen Rollen und Namen im DOM, nicht die Ausgabe von VoiceOver.
- Echtes Excel und echte Zwischenablage (U2d): die Abnahme baut die Zwischenablage nach.
- Laufzeit des Artefakts (`window.claude`): Vault, Claude-Hilfen und Konto-Speicher laufen im Test nur mit eingeschleustem Ersatz (U4).
- Gleichwertigkeit des Konnektors mit dem Add-in: laut SPEC-r2 Abschnitt 5 nicht prüfbar.
- Browser-Tests und Ladezeit bei allen B-Verifikationen nur im Container von A und C gemessen (N20). Bei U4 und U2b konnte B die Browser-Tests nicht laufen lassen, die Abnahmezahlen stammen dort von A.
- Weitere offene Punkte: N3 bis N22 der Liste für später.

## 7. Was unklar ist

[offen: nach dem Schlusstest ergänzen.] Bisher bekannt:

- Ob ein Integrations-Branch nötig ist. `docs/Vorgehensplan.md` sieht `opus-c/integration` vor, der Ablauf des Schlusstests hält ihn für unnötig, weil die Pakete einzeln und konfliktfrei nach `main` gemergt wurden. B stimmt zu (I19 / 7557844314).
- Die Ursache der Schwankung bei `F3-1a` (Umbruch oder Zeitpunkt des PDF-Abgriffs).
- Die Angabe «162 Seiten» in den Unterlagen. Das grosse Dossier im Test ergab 116 Seiten (Vorab-Befund eines Subagenten). `docs/etappe-2-funde-a.md` nennt 162 Seiten für ein Dossier aus Etappe 2. Ob es dasselbe Dossier ist, ist ungeklärt.
- Der Entscheid zur Lücke «___» bei Lehr-Stellen in der Auswahl (R30, U4).
- Weitere `unklar`-Punkte der Liste für später (zum Beispiel R10, R14, R19, R20, B2, B3, B16, N13, N16).

## 8. Was mir ausserdem aufgefallen ist

[offen: nach dem Schlusstest ergänzen.] Bisher bekannt:

- `docs/Vorgehensplan.md` nennt als Ergebnis `docs/etappe-4-abschluss.md`. Dieser Entwurf liegt unter `docs/etappe-4-abschlussbericht-entwurf.md`. Der endgültige Dateiname ist zu klären.
- Die Zahl der Privat-Tests auf `main` (43) weicht von der Arbeitskopie (42) ab. Die Zahl in SPEC §2 ist 42.
- Die Quellen widersprechen sich beim Bezug der Grössengrenze: SPEC §2 misst gegen den Stand vor dem Paket, der Entwurf misst gegen die Baseline.
- Neue Ideen und offene Verbesserungen stehen in der Liste für später (zum Beispiel B5 bis B7: gemeinsames Fenster «Inhalte und Bausteine», fünfte Vorlage «Vault-Abschnitt kombinieren»).
