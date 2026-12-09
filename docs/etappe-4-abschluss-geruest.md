# Etappe 4: Abschluss, Gerüst

**Stand:** `main` 1ba59d7 (Merge von A1a, PR #44). Alle 21 Pakete sind auf `main`. Diese Datei ist ein Gerüst. Die Zahlen in der Tabelle sind aus Kommentaren auf GitHub abgeschrieben und nicht bewertet. Wo keine Zahl im Kommentar steht, steht «nicht gefunden». Die Messungen der Leitung (A) am Schlusstest stehen unten in den Abschnitten «Massstab» und «Schlusstest».

Quellen: Pull-Requests (`pulls?state=all`), Kommentare in den PRs (Review #14 von A, Verifikation #15 von B) und Merge-Vermerke in Issue 19. Kennungen der Kommentare sind die Zahlen aus der GitHub-Schnittstelle. «A» steht für Review #14, «B» für Verifikation #15, «I19» für Issue 19.

## Pakete

21 Pakete: 9 aus Runde 1 (`docs/SPEC.md`) und 12 aus Runde 2 (`docs/SPEC-runde-2.md`).

| Kennung | Kurztitel | Runde | PR | Kopf-Commit beim Merge | Merge-Commit | Abnahme | Grösse (Bytes) | Median Ladezeit (ms) | Quelle (Kommentar-ID) |
|---|---|---|---|---|---|---|---|---|---|
| T1 | Testgerüst, `pruefen.sh`, Pflicht-Abläufe | 1 | #20 | 2d96946 | ef2fcf3 (in den Branch von A; auf `main` mit #21 als 3cc41a3) | nicht gefunden (4 Ja/Nein-Kriterien alle «ja»; 42/42 Privat-Tests) | 11 462 185 | nicht gefunden (A: «Ladezeit darum nicht gemessen») | A 7550145696; B 7550244154; I19 7550274990 |
| K1 | Abstürze und Datenverlust im Kern | 1 | #23 | 0a4c9be | 873cf9f | 5/5 | 11 465 536 | 586 / 541 | A 7551143195; B 7552845164; I19 7551299449 |
| K2 | Projektdatei-Medien, Grössenprüfung, `htmldossier`-Roundtrip | 1 | #24 | b5d85fb | fd5f991 | 3/3 | 11 469 443 | 508 / 517 | A 7551353667; B 7552792767; I19 7553013504 |
| U1a | Lernpfad-HTML: 1-Klick-Start «Frei gestalten» | 1 | #22 | 20b8292 | 5e535b8 | 4/4 | 11 463 702 | 576 (am früheren Kopf 9c339fe gemessen, am Endkopf nicht neu gemessen) | A 7550749063, 7550902636; B 7552792030; I19 7553013504 |
| F1 | Bildwerkzeuge und zentrales Feldregister | 1 | #27 | 9d815a9 | d314d53 | «alle 3 Punkte grün» | 11 468 966 | 487 / 481 | A 7551855119; B 7552815617; I19 7553013504 |
| F3 | Serienbrief-PDF, Fassung «Lernende», Lernpfad-PDF | 1 | #28 | 3f1fdff | 8f1d34e | 9/11 bei Merge (nachgemessen mit F2: 11/11) | 11 474 027 | 505 / 490 | A 7552516419; B 7552816334; I19 7553013504; Nachmessung A 7553378387 |
| F2 | Editor-Kernfunktionen (Zählen, Bild, Einfügen, Ausfüllfelder, Handzettel, Mermaid) | 1 | #29 | ab2c2d2 | 6cde001 | 7/7 | 11 484 248 | 493 / 486 | A 7553378387; B 7553448619; I19 7553461859 |
| S1 | Sicherheit und Eingabe-Härtung | 1 | #30 | 8f91e14 | 680b9ff | 8/8 (nach Korrekturrunde 2) | 11 503 362 | 496 / 482 | A 7555364767; B 7555206569; I19 7555378827 |
| P1 | Performance: Lernpfad-Dossier, DOM, Glas | 1 | #31 | bd7d397 | aad1c69 | nicht gefunden (`tippen-gross.js`: «bestanden», 3,2 ms je Zeichen) | 11 516 563 | 491 / 611 / 551 / 469 | A 7555615672; B 7555526324; I19 7555639436 |
| U1b | PDF-Werkstatt, Brücke ins Dokument | 2 | #32 (Korrektur Fehlerzweig: #36) | 346708e (#36: 0ec5597) | d43768c (#36: 83bd454) | 8/8 (#36: 8/8) | 11 525 319 (#36: 11 529 945) | 525 | A 7556219489 (#36: 7556674896); B 7556141239 (#36: 7556556180); I19 7556229455 (#36: 7556682265) |
| U1c | Ein Eingang für alle Dateien, Bibliothek, «Neues Dokument» | 2 | #38 | 1e86115 | 9ff9abb | 10/10 | 11 533 724 | 547 | A 7557273930; B 7557167159; I19 7557281898 |
| U2a | Tabellen mit verbundenen Zellen | 2 | #33 | 07c557c | 44d4be7 | 9/9 | 11 520 953 | 517 | A 7556315692; B 7556141951; I19 7556320939 |
| U2b | Kästen und Formen direkt auf der Seite schreiben | 2 | #41 | 2b60df3 | 9d97db0 | 11/11 | 11 535 802 | 546 / 548 | A 7558327647; B 7557878904; I19 7558348713 |
| U2c | Zeichenvorlagen rechts, CSS-Überlauf, Kollisionen, Mindestgrössen | 2 | #39 | 135d411 | 402a4d9 | 10/10 | 11 522 045 | 530 | A 7557386213; B 7557255633; I19 7557391970 |
| U2d | Tabelle aus Excel oder dem Web einfügen | 2 | #40 | c3ad14c | 71b5713 | 24/24 | 11 527 217 | 490 | A 7557736460; B 7557538018; I19 7557743261 |
| U3a | Vault, grosses Fenster mit Vorschau und echten Blöcken | 2 | #34 | ff829ec | aa250eb | 10/10 | 11 534 712 | 538 | A 7557032901; B 7556760199; I19 7557035257 |
| U3b | Begriffe und rechte Leiste | 2 | #43 | f5baa6f | 1eaab1b | 9/9 (Wächter U2b 11/11, K1 5/5) | 11 605 533 | 457 / 452 (im Wechsel mit `main`: 477 / 452) | A 7559664061; B (#15) 7559689014 |
| U4 | Claude-Reiter, freier Auftrag, Kästen im Kontext | 2 | #35 | 3b6cc9f (Korrektur 2; vorher 03a8d3a) | 079e42b | 14/14 | 11 541 934 | 529 / 590 | A 7558327119; B 7557793743; I19 7558348713 |
| A1a | Editor-Semantik für Vorlesehilfen | 2 | #44 | 848d954 | 1ba59d7 | `pruef-a1a.js` 10 von 11 (rot nur A1a-B3, Pfeiltasten, Altbefund A8; auf `main` da303d4 ebenso rot) | 11 610 861 | 550 / 526 (im Wechsel mit `main`: 513 / 600) | A 7560636336; B (#15) 7560427325. Variante «Fokus-Sperre» (A 7559675418; Vorschlag C 7559595360). Status: gemergt |
| A1b | Meldungen, Kontrastprüfung, Wörter, toter Code | 2 | #37 | 7c2c0c4 | 072b800 | 9/9 | 11 527 082 | 570 | A 7556922496; B 7556837213; I19 7556930479 |
| F3b | Lösungsseiten Lernpfad-Dossier in der Fassung «Lernende» | 2 | #42 | 1d35289 (Korrekturrunde 1; vorher 51a1667) | da303d4 | `pruef-f3b.js` 21/21 (Wächter F3 11/11, U1c 10/10) | 11 558 578 | 530 / 476 (im Wechsel mit `main`: 487 / 495; nicht ruhig) | A 7559984823 (Korrekturrunde 1: 7558661424); B (#15) 7559834431; C 7559700083. Status: gemergt |

### Anmerkungen zur Tabelle

- «Kopf-Commit beim Merge» ist der zweite Elternteil des Merge-Commits, mit der GitHub-Schnittstelle gelesen. Er stimmt bei allen 15 früher geprüften PRs und bei den drei neu nachgetragenen (#40, #35, #41) mit dem Kopf des PR überein. Bei F3b (#42, da303d4) und A1a (#44, 1ba59d7) sind Kopf und Merge-Commit von der Leitung gemeldet und hier nicht gegen die Schnittstelle nachgelesen. Für die drei neuen ist es gegen `git log --merges --first-parent -5 origin/main` (zweite Elternteile c3ad14c, 3b6cc9f, 2b60df3; Merge-Commits 71b5713, 079e42b, 9d97db0) und gegen `gh api …/pulls/<N>` (`head.sha`, `merge_commit_sha`) gelesen, ohne Abweichung. Bei U3b stimmt der zweite Elternteil von 1eaab1b (f5baa6f) mit dem Kopf überein (`git log --merges --first-parent origin/main`, gelesen). Die Zahlen aus den Kommentaren sind abgeschrieben (Abnahme, Bytes, Median), nicht neu gemessen.
- Bei mehreren Zahlen in «Median Ladezeit» steht die Reihenfolge so, wie sie im Kommentar steht (Messreihen im Wechsel mit `main`, jeweils der Wert für das Paket). Einzelheiten stehen im Kommentar.
- Bei U2d baute A gegen `main` vor `U1c` und `U2c`; nach dem Merge ist neu zu messen (A, 7557736460). Bei U4 und U2b lief die Messung parallel zu einem zweiten Lauf, die Ladezeit einzeln, im Wechsel mit `main` 71b5713 (524 und 618 ms). B konnte bei U4 und U2b die Browser-Tests nicht laufen lassen (kein Playwright); die Abnahmezahlen stammen von A. Bei U4 und U2b nennt B 42 Privat-Tests (Basis vor `U2a`), bei U2d 43.
- Bei P1 steht die Grösse im Kommentar von A und B gleich (11 516 563). Bei U2c nennt A den Stand «vor dem Merge von U1c».
- Die Grösse bei U1a ist die des Endkopfs 20b8292 (B und A). Beim ersten Kopf nannte A 11 463 634.
- Bei F3b und A1a sind Abnahme, Bytes und Median von der Leitung (A) am Kopf gemessen. Die Mediane sind im Wechsel mit `main` gemessen und nicht ruhig. `pruef-a1a.js` hat 11 Zeilen (B1 bis B4 neu, Commit 8aa81d9), `pruef-f3b.js` 21 Zeilen. B hat bei F3b und A1a die Browser-Tests nicht selbst laufen lassen.
- Nicht in der Tabelle, weil keine Pakete: PR #25 (T1-Korrektur, gemergt als a9201d0), PR #26 (Charakterisierungstests F2, S1, P1, gemergt als 328b1f3), PR #21 (Arbeitsstand von A nach `main`, 3cc41a3). Die alten Etappe-2-PRs (#1, #6, #9, #10, #12, #14) gehören nicht dazu.

## Massstab gegen Baseline (11 462 185 Bytes)

Schlusstest `main` 1ba59d7 (21 Pakete), ohne parallele Läufe, gemessen von A:

- Grösse: 11 620 124 Bytes, +157 939 Bytes, +1,38 %. Grenze +2 % = 11 691 428 Bytes. SHA-256 6d23621b0ee6211af9a24563d3c91111af2f99275c1a565f969760c72061a7dd, deckt sich mit B (7560783725).
- Ladezeit, ruhig: Median 540 / 498 / 482 ms. Baseline 642 ms, Grenze rund 770 ms.
- Früherer Gesamtlauf `main` da303d4 (20 Pakete): Bau 11 614 865 Bytes, Ladezeit 520 / 486 / 525 ms.

## Schlusstest

- 43 Privat-Tests, 0 rot (gemessen, A).
- Abnahmen: 18 von 19 Paketen grün, 188 grüne Zeilen, 1 rote (`A1a-B3`, Altbefund).
- `pruefen.sh` Exit 1: Zeile «A-Bed. 3» in `test-a1a.js` wackelt (auf `main` 4 Einzelläufe, 2 rot, 2 grün; am Kopf 848d954 2 Läufe, 1 rot, 1 grün). Korrekturauftrag an C (nur `test-a1a.js`): #19 / 7561100546, Stand: offen.
- Früherer Gesamtlauf da303d4: 18 von 19 Paketen grün, 183 grüne Zeilen, rot nur a1a; `pruefen.sh` einmal rot wegen `test-f3b.js` bei parallelem Lauf (T32), danach drei Einzelläufe je 34 grün.
- Grosses Dossier (116 Seiten, `main` da303d4; Befund Subagent, nicht nachgeprüft): «Frei gestalten» Median 6,7 s bis zur Meldung, 8,3 s bis ruhig, 116 Seiten, 0 Fehler (im Testbrowser nur mit Ersatz für den Browser-Speicher); «Original 1:1» 116 Seiten; «In Bausteine umwandeln» 164 Seiten (ein Lauf); «Bearbeitbar übernehmen» bricht nach rund 56 ms mit einer Verlust-Meldung ab, kein Dokument (R54, nicht geklärt). Die Angabe «162 Seiten» kam auf keinem Weg heraus, Herkunft nicht geklärt.
- `BLOECKE`-Wert auf `main` 1ba59d7: [offen]. `tippen-gross.js`: [offen].

## Liste für später

143 Punkte: R 54, B 24, A 8, T 32, N 25. Neu: R54, A8, T32. R16 ist mit F3b erledigt. Einzelheiten: `docs/liste-fuer-spaeter.md`.

## Was nicht geprüft wurde

[offen: Liste vor dem Abschluss abgleichen.] B hat `pruefen.sh` ohne `LW_TESTS=1` gemessen (kein Playwright) und die Browser-Tests nicht selbst geprüft (7561139005). Weiteres: `docs/etappe-4-abschlussbericht-entwurf.md`, Abschnitt 6.
