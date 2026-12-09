# Lernwerkzeug: Editor-Bildschirm (Oberfläche als Ganzes)

**Primary user:** David, Lehrperson FaBe | **Platform:** Web (Artifact, Desktop-Browser) | **Depth:** Full | **Status:** Draft, von David am 28.11.2026 im Grundsatz freigegeben («dann darfst du die oberfläche so umbauen»)

Geschrieben nach dem Skill `screenspec` (Vorlage `spec-template.md`, Schreibweise `layout-notation.md`, beide gelesen). Aussagen zum heutigen Stand sind im Code gelesen oder im Browser gesehen; die Datei nennt jeweils die Quelle.

## Purpose

David schreibt und gestaltet hier Dokumente und Folien für den Unterricht. Jede Bedienfläche um die Seite hat genau eine Aufgabe, und jede Sache steht an genau einem Ort. Ohne das sucht David denselben Befehl an mehreren Stellen und die Seite verliert Platz an doppelte Flächen.

**Out of scope:** Die Reiter Start, Gestaltung, Verweise, Felder, Prüfen und Ansicht werden innen nicht neu geordnet. Farben, Glas und Schrift bleiben. Die Dialoge der einzelnen Befehle bleiben.

## Users and Goals

| Role | Can do here | Cannot do here |
| --- | --- | --- |
| David (Modus «Bearbeiten») | schreiben, gestalten, Material einfügen, prüfen, exportieren | nichts gesperrt |
| David (Modus «Vorschau Lernende») | das Dokument so sehen und ausfüllen, wie Lernende es sehen | bearbeiten; Werkzeugleiste, Band und rechte Leiste sind dann weg (wie heute) |

Goals:

- Ich sehe auf einen Blick, wo ich bin und wie ich zurück komme.
- Ich finde jede Sache an einem Ort, nicht an drei.
- Die Seite bekommt so viel Platz wie möglich.
- Material füge ich direkt neben der Seite ein, ohne Reiter zu wechseln.

## Assumptions and Open Questions

| # | Assumption or question | Impact if wrong | Status |
| --- | --- | --- | --- |
| A1 | Die Schiene ganz links (Bibliothek, Editor, Export) fällt in allen Ansichten weg, nicht nur im Editor. | Sonst bliebe in der Bibliothek eine Fläche mit einem einzigen sinnvollen Knopf. | Von David freigegeben (Vorschlag vom 28.11.) |
| A2 | Fällt die Schiene weg, braucht die Bibliothek einen Weg zurück ins offene Dokument. Neu: Knopf «Zurück zu «Titel»» in der Kopfleiste, nur wenn ein Dokument offen ist. | Ohne ihn müsste David das Dokument in der Bibliothek wieder suchen und anklicken. | Angenommen (stand nicht im Vorschlag, folgt aus A1) |
| A3 | Im Funktionsverzeichnis zeigt der Pfad neu «Bibliothek › Funktionsverzeichnis». Heute steht dort nur der Name ohne Rückweg (gelesen: `16-rahmen.js`, `zeichnePfad`). | Ohne Schiene gäbe es von dort keinen sichtbaren Rückweg. | Angenommen (folgt aus A1) |
| A4 | Alle Befehle bleiben über «Befehle suchen» erreichbar, auch die aus den entfernten Reitern. | Sonst ginge eine Funktion verloren. | Muss nach dem Bau gemessen werden: Zahl der Befehle vorher = nachher |
| A5 | Die Importe (Word, PowerPoint, HTML-Dossier, Projektdatei übernehmen) gehören in die Bibliothek: Dort steht schon «Datei übernehmen» (im Browser gesehen). In der Ansicht Export stehen sie zusätzlich nicht. | Im Vorschlag stand «ziehen in die Ansicht Export». Das wäre wieder ein zweiter Ort. | **Abweichung vom Vorschlag, David vorlegen**; bis zur Antwort stehen sie an beiden Orten |
| Q1 | Soll «Befehle suchen» im Editor auch die Seitenleiste links ersetzen können (Seiten, Gliederung, Ziele)? | nichts, Seitenleiste bleibt | Offen, nicht Teil dieses Umbaus |

## Entry and Exit Points

| Direction | Screen | Trigger | State carried |
| --- | --- | --- | --- |
| In | Bibliothek | Dokument anklicken oder «Neues Dokument» | Dokument, letzte Seite |
| In | Bibliothek | «Zurück zu «Titel»» in der Kopfleiste | offenes Dokument, Seite, Schreibmarke |
| Out | Bibliothek | «Bibliothek» im Pfad | Dokument bleibt offen |
| Out | Export | «Exportieren» in der Kopfleiste | Dokument |
| In | Export | Titel des Dokuments im Pfad | Dokument, Seite |
| Out | Funktionsverzeichnis | Hilfe-Menü | Dokument bleibt offen |

## Data Requirements

| Data | Read / write | Volume | Freshness | Notes |
| --- | --- | --- | --- | --- |
| Offenes Dokument (Titel, Seiten, Auswahl) | Read, Write | 1 | sofort | bestimmt Pfad, rechte Leiste, gesperrte Knöpfe |
| Zustand der Bereiche (offen, fixiert, Breite) | Read, Write | 2 Bereiche (Seitenleiste, rechte Leiste) | beim Ändern | im Browser gemerkt; der Eintrag für die Schiene entfällt |
| Befehlsliste | Read | rund 400 Befehle | beim Start | speist Band, Befehlssuche, Werkzeugleiste |

## Layout Structure

```emmet
screen[col]
  > kopfleiste[row, justify=between, align=center, gap=md]
    > ort[row, align=center, gap=sm, fill]
      > logo
      + pfad[row, align=center, gap=xs]
        > pfadStufe*
    + modus[row, hug]
      > bearbeiten
      + vorschauLernende
    + kopfAktionen[row, align=center, gap=sm, hug]
      > zurueckZumDokument?
      + befehleSuchen
      + hilfe
      + exportieren?
  + editor[col, fill]
    > band[col]
      > bandKopf[row, align=center, gap=sm]
        > rueckgaengigWiederholen[row, hug]
        + bandReiter[row, gap=xs, fill]
          > reiter*
        + bandKlappe
      + bandInhalt[row, gap=sm, scroll=x]
        > bandGruppe*
    + arbeitsbereich[row, fill]
      > seitenleiste[col, hug]
        > seitenleisteReiter[row]
          > seiten
          + gliederung
          + ziele
        + seitenleisteInhalt[col, fill, scroll=y]
      + mitte[row, fill]
        > werkzeugleiste[col, align=center, hug, scroll=y]
          > werkzeuge[col, gap=xs]
            > werkzeugKnopf*
          + materialKnoepfe[col, gap=xs]
            > materialKnopf*
        + dokumentflaeche[col, fill, scroll=y]
          > seite*
          + zoomleiste[row, sticky=bottom, hug]
      + rechteLeiste[col, hug]
        > rechteReiter[row]
          > eigenschaften
          + hinweise
          + claudeHilfen
        + rechterInhalt[col, fill, scroll=y]
  + statuszeile[row, justify=between, align=center]
    > speicherStand
    + zaehler
    + speicherOrt
  + materialSchwebe?[overlay, col]
  + materialFenster?[overlay, col]
```

## Layout Breakdown

### kopfleiste

Purpose: sagt, wo ich bin, in welchem Modus, und führt weg (zurück, suchen, exportieren).

Contains:

- `pfad`: Bibliothek › Dokument › Seite. Jede Stufe ausser der letzten ist ein Knopf. Ersetzt die Schiene.
- `modus`: Bearbeiten oder Vorschau Lernende.
- `zurueckZumDokument?`: nur in Bibliothek und Funktionsverzeichnis, und nur wenn ein Dokument offen ist.
- `befehleSuchen`: findet jeden Befehl, auch die, die kein Knopf mehr zeigt.
- `hilfe`: Tastenkürzel, Funktionsverzeichnis, «Wo wird gespeichert?».
- `exportieren?`: nur wenn ein Dokument offen ist. Einziger sichtbarer Weg in die Ansicht Export.

Der Knopf «Claude-Hilfen» steht hier nicht mehr: Die Hilfen stehen in der rechten Leiste.

### band

Purpose: was ich mit dem Text und dem Dokument tue.

Contains: sieben Reiter statt neun: Start, Einfügen, Gestaltung, Verweise, Felder, Prüfen, Ansicht.

- Reiter «Material» entfällt: Die elf Material-Arten stehen in der Werkzeugleiste.
- Reiter «Export» entfällt: PDF, Word, PowerPoint, Handzettel, Projektdatei speichern stehen in der Ansicht Export; «Sichern und Fassungen» steht im Menü am Dokumenttitel (gelesen: `dokumentMenu`).
- Reiter «Einfügen» verliert Bilder, Formen, SmartArt, Diagramme, Symbole (stehen in der Werkzeugleiste). Es bleiben: Neue Seite, Tabelle, Tabellenstil, Formeln, Bausteine, Baustein (Kasten), Sonderzeichen, Textbaustein einfügen, Textbausteine verwalten, Im Vault suchen, Video und Audio, Links, Bildbeschriftung.

### seitenleiste

Purpose: Aufbau des Dokuments (Seiten, Gliederung, Ziele). Unverändert.

### werkzeugleiste

Purpose: Werkzeuge für die Seite und alles, was als Bild eingefügt wird.

Contains:

- `werkzeuge`: Auswahl, Text, Lücke, Textfeld, Bild (eigene Datei), Leere Seite, Format übertragen, Hand, Lupe.
- `materialKnoepfe`: Fotos, Illustrationen, Icons, Piktogramme, Emojis, Figuren, Formen, Schaubilder, Diagramme, Muster, Farben.

### rechteLeiste

Purpose: was zum Gewählten gehört (Eigenschaften), was am Dokument auffällt (Hinweise), und die Claude-Hilfen.

### statuszeile

Purpose: Speicherstand, Seiten- und Wörterzahl. Unverändert.

### materialSchwebe, materialFenster

Shown when: Zeiger ruht auf einem Material-Knopf (Schwebe mit den zehn häufig genutzten) oder Klick darauf (Fenster mit allem). «Im Web suchen» steht im Fenster, nicht mehr im Band.

## Component Details

### pfad

Type: Brotkrumenpfad

Why it exists: einziger Ort, der zeigt, wo David ist, und der zurück führt; übernimmt die Aufgabe der Schiene.

Data: Ansicht, Dokumenttitel, Seitennummer.

Fields:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| Stufe «Bibliothek» | Knopf | Ja | in der Bibliothek selbst Text, kein Knopf |
| Stufe Dokument | Knopf mit Menü | wenn Dokument offen | Menü: Umbenennen, Kopie, Lernsituation, Sichern und Fassungen, Papierkorb |
| Stufe Seite / Export / Funktionsverzeichnis | Text | Ja | zeigt den jetzigen Ort |

Behavior:

- Klick auf «Bibliothek» zeigt die Bibliothek; das Dokument bleibt offen.
- Im Export führt der Dokumenttitel zurück in den Editor.

Validation: N/A, keine Eingabe.

States:

| State | What the user sees | What the user can do |
| --- | --- | --- |
| Empty | nur «Bibliothek» (kein Dokument offen) | Dokument öffnen oder anlegen |
| Loading | N/A, der Pfad lädt nichts nach | |
| Populated | Bibliothek › Titel › Seite 3 | jede Stufe davor anklicken |
| Error | N/A, keine Fehlerquelle | |

### zurueckZumDokument

Type: Knopf

Why it exists: Ohne Schiene fehlt in der Bibliothek der Knopf «Editor». Dieser Knopf bringt David mit einem Klick zurück in das offene Dokument.

Data: Titel des offenen Dokuments.

Behavior: zeigt «Zurück zu «Titel»»; lange Titel werden gekürzt, der ganze Titel steht im Tipp. Klick öffnet den Editor an der Stelle von vorher.

States:

| State | What the user sees | What the user can do |
| --- | --- | --- |
| Empty | Knopf fehlt (kein Dokument offen) | |
| Loading | N/A | |
| Populated | «Zurück zu «Arbeitsblatt Hygiene»» | zurück in den Editor |
| Error | N/A | |

### bandReiter

Type: Reiter

Why it exists: ordnet die Befehle für Text und Dokument nach Tätigkeit.

Behavior: sieben Reiter. Der zuletzt offene Reiter wird gemerkt; war es «Material» oder «Export», öffnet «Start».

States: Empty, Loading, Error N/A (feste Liste). Populated: sieben Reiter, einer gewählt.

### werkzeugleiste

Type: senkrechte Symbolleiste

Why it exists: Werkzeuge und Bildmaterial stehen direkt neben der Seite, damit David beim Arbeiten nicht nach oben wechseln muss.

Behavior:

- Werkzeug-Knöpfe schalten die Art um oder führen einen Befehl aus (wie heute).
- Material-Knöpfe: Darüberfahren zeigt die Schwebe mit Namen der Art und den zehn häufig genutzten; Klick öffnet das Fenster bei dieser Art.
- Jeder Material-Knopf nennt seine Art: als Titel der Schwebe und, falls die Schwebe nicht kommt, als Tipp.

States:

| State | What the user sees | What the user can do |
| --- | --- | --- |
| Empty | N/A (feste Liste) | |
| Loading | Material noch nicht geladen: Schwebe zeigt «lädt» | Klick öffnet das Fenster trotzdem |
| Populated | 20 Symbole | Werkzeug wählen, Material einfügen |
| Error | Material nicht ladbar: Schwebe und Fenster sagen, was fehlt, und bieten «Nochmals versuchen» | nochmals versuchen; die Werkzeuge gehen weiter |

### rechteLeiste

Type: Leiste mit drei Reitern

Why it exists: zeigt, was zum Gewählten gehört; sammelt Hinweise; startet die Claude-Hilfen.

States:

| State | What the user sees | What the user can do |
| --- | --- | --- |
| Empty | Hinweise: «keine Hinweise»; Claude nicht erreichbar: Grund oben, Hilfen gesperrt | Reiter wechseln |
| Loading | N/A | |
| Populated | Felder zum Gewählten, Liste der Hinweise, drei Hilfen | ändern, zeigen lassen, Hilfe starten |
| Error | Grund im Reiter | |

## User Flow

Primary path:

1. David öffnet ein Dokument in der Bibliothek. Der Editor erscheint, der Pfad zeigt Bibliothek › Titel › Seite 1.
2. Er schreibt; Format holt er im Band (Start), ein Foto über die Werkzeugleiste neben der Seite.
3. Er prüft rechts die Hinweise.
4. Er klickt oben «Exportieren» und wählt das Format.

Alternate paths:

- Zurück in die Bibliothek: «Bibliothek» im Pfad. Von dort zurück: «Zurück zu «Titel»».
- Befehl nicht gefunden: «Befehle suchen» in der Kopfleiste.

## Interaction Rules

| Trigger | Result | Feedback | Reversible |
| --- | --- | --- | --- |
| Klick «Bibliothek» im Pfad | Bibliothek erscheint, Dokument bleibt offen | Pfad zeigt «Bibliothek», Knopf «Zurück zu …» erscheint | Ja, mit «Zurück zu …» |
| Klick «Zurück zu «Titel»» | Editor erscheint an der alten Stelle | Pfad zeigt wieder drei Stufen | Ja |
| Klick «Exportieren» | Ansicht Export | Pfad zeigt Bibliothek › Titel › Export | Ja, über den Titel im Pfad |
| Zeiger ruht auf Material-Knopf | Schwebe mit den zehn häufig genutzten | Titel nennt die Art | schliesst beim Verlassen |
| Klick auf Material-Knopf | Material-Fenster bei dieser Art | Fenster füllt den Bildschirm | Esc schliesst |
| Alter Zustand merkt Reiter «Material» oder «Export» | Reiter «Start» öffnet | keines | N/A |

## Validation Rules

N/A: Der Bildschirm selbst nimmt keine Eingaben entgegen; die Felder der rechten Leiste prüfen sich wie bisher selbst.

## Screen States

| State | When | What the user sees | Available actions |
| --- | --- | --- | --- |
| First use | kein Dokument vorhanden | Bibliothek mit «Neues Dokument» und «Datei übernehmen» | anlegen, übernehmen |
| No results | N/A im Editor (keine Filter) | | |
| Loading | Start des Werkzeugs | Bibliothek, sobald die Liste da ist | |
| Error | Dokument lässt sich nicht öffnen | Meldung mit Grund, Bibliothek bleibt | anderes Dokument, Fassungen |
| No permission | Modus «Vorschau Lernende» | Seite ohne Band, Werkzeugleiste, rechte Leiste | zurück zu «Bearbeiten» in der Kopfleiste |

## Responsive Behavior

| Size | What changes | Why |
| --- | --- | --- |
| Wide | wie im Baum | |
| Medium | Seitenleiste und rechte Leiste lassen sich zuklappen und schweben dann über der Seite (wie heute); das Band rollt seitlich | die Seite behält ihre Breite |
| Narrow | Werkzeugleiste rollt senkrecht, wenn die Höhe nicht reicht; die Kopfleiste kürzt den Titel im Pfad zuerst | kein Knopf verschwindet |

## Accessibility

- Keyboard: Alles Entfernte bleibt über «Befehle suchen» erreichbar. Die Kürzel für Export und Ansichten bleiben. Pfad-Stufen sind Knöpfe in Lesereihenfolge.
- Focus: Beim Wechsel der Ansicht landet der Fokus wie heute auf der Hauptfläche. Nach «Zurück zu …» steht die Schreibmarke an der alten Stelle.
- Screen reader: Die Kopfleiste trägt jetzt die Hauptnavigation (Pfad mit Rolle Navigation, die jetzige Stufe als «aktuelle Seite»). Der Knopf «Zurück zu …» nennt den ganzen Titel.
- Non-color cues: Der jetzige Ort ist im Pfad die letzte Stufe und kein Knopf, nicht nur anders gefärbt.
- Targets and motion: Pfad-Knöpfe und «Zurück zu …» erfüllen die Mindestgrösse der Plattform; kein neues Bewegungsbild.

## Future Extensibility

- Die Reiter «Prüfen» (18 Knöpfe) und «Gestaltung» (13) lassen sich später gleich ordnen, ohne dass sich die Flächen ändern.
- Weitere Material-Arten kommen als weitere Knöpfe in die Werkzeugleiste; sie rollt, wenn die Höhe nicht reicht.
