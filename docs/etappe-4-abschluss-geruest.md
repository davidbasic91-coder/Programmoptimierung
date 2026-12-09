# Etappe 4: Abschluss, Gerüst

**Stand:** `main` 1eaab1b (Merge von U3b, PR #43). 19 von 21 Paketen sind auf `main` (offen: `F3b`, `A1a`). Diese Datei ist ein Gerüst. Die Zahlen sind aus Kommentaren auf GitHub abgeschrieben und nicht bewertet. Wo keine Zahl im Kommentar steht, steht «nicht gefunden».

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
| A1a | Editor-Semantik für Vorlesehilfen | 2 | | | | | | | Status: offen (kein PR). Variante «Fokus-Sperre» von A angenommen (A 7559675418; Vorschlag C 7559595360), noch nicht gebaut |
| A1b | Meldungen, Kontrastprüfung, Wörter, toter Code | 2 | #37 | 7c2c0c4 | 072b800 | 9/9 | 11 527 082 | 570 | A 7556922496; B 7556837213; I19 7556930479 |
| F3b | Lösungsseiten Lernpfad-Dossier in der Fassung «Lernende» | 2 | #42 | Kopf 1d35289 (Korrekturrunde 1; vorher 51a1667; offen, Merge offen) | | Abnahme: Messung von A läuft (Korrekturrunde 1: A 7558661424); B (#15) bestanden | 11 558 578 | nicht gefunden | C 7559700083; B (#15) 7559834431. Status: offen (PR #42 noch nicht gemergt) |

### Anmerkungen zur Tabelle

- «Kopf-Commit beim Merge» ist der zweite Elternteil des Merge-Commits, mit der GitHub-Schnittstelle gelesen. Er stimmt bei allen 15 früher geprüften PRs und bei den drei neu nachgetragenen (#40, #35, #41) mit dem Kopf des PR überein. Für die drei neuen ist es gegen `git log --merges --first-parent -5 origin/main` (zweite Elternteile c3ad14c, 3b6cc9f, 2b60df3; Merge-Commits 71b5713, 079e42b, 9d97db0) und gegen `gh api …/pulls/<N>` (`head.sha`, `merge_commit_sha`) gelesen, ohne Abweichung. Bei U3b stimmt der zweite Elternteil von 1eaab1b (f5baa6f) mit dem Kopf überein (`git log --merges --first-parent origin/main`, gelesen). Die Zahlen aus den Kommentaren sind abgeschrieben (Abnahme, Bytes, Median), nicht neu gemessen.
- Bei mehreren Zahlen in «Median Ladezeit» steht die Reihenfolge so, wie sie im Kommentar steht (Messreihen im Wechsel mit `main`, jeweils der Wert für das Paket). Einzelheiten stehen im Kommentar.
- Bei U2d baute A gegen `main` vor `U1c` und `U2c`; nach dem Merge ist neu zu messen (A, 7557736460). Bei U4 und U2b lief die Messung parallel zu einem zweiten Lauf, die Ladezeit einzeln, im Wechsel mit `main` 71b5713 (524 und 618 ms). B konnte bei U4 und U2b die Browser-Tests nicht laufen lassen (kein Playwright); die Abnahmezahlen stammen von A. Bei U4 und U2b nennt B 42 Privat-Tests (Basis vor `U2a`), bei U2d 43.
- Bei P1 steht die Grösse im Kommentar von A und B gleich (11 516 563). Bei U2c nennt A den Stand «vor dem Merge von U1c».
- Die Grösse bei U1a ist die des Endkopfs 20b8292 (B und A). Beim ersten Kopf nannte A 11 463 634.
- Nicht in der Tabelle, weil keine Pakete: PR #25 (T1-Korrektur, gemergt als a9201d0), PR #26 (Charakterisierungstests F2, S1, P1, gemergt als 328b1f3), PR #21 (Arbeitsstand von A nach `main`, 3cc41a3). Die alten Etappe-2-PRs (#1, #6, #9, #10, #12, #14) gehören nicht dazu.

## Massstab gegen Baseline (11 462 185 Bytes)

## Schlusstest

## Liste für später

## Was nicht geprüft wurde
