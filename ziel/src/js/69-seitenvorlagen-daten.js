/* == 69-seitenvorlagen-daten.js: die 16 Seitenvorlagen (Daten, keine Logik). Besitzer: Paket V ==
   Herkunft der Namen: Basic Skills Studio, web/ui/seitenliste.js (VORLAGEN_NAMEN) und web/zeichnen/seite.js (SEITENVORLAGEN), Davids eigener Code.
   Im Studio ist eine Seitenvorlage nur eine Art mit Namen (die Seite startet leer). Den Aufbau (Überschrift, Kästen, Tabellen, Felder) hat das
   Lernwerkzeug ergänzt: er stammt NICHT aus dem Studio, die Texte sind Vorschläge.
   Aufbau = Liste von Teilen, in Reihenfolge von oben nach unten:
     { typ:'absatz', vorlage:'u1'|'u2'|'standard'|'hinweis'|'titel'|…, html:'Text', liste?:'punkt'|'nummer' }
     { typ:'kasten', art:'merken'|…, text?, titel?, eintraege?:[{ titel, text }] }          (ohne den Baustein Kasten wird ein Absatz «Hinweis» daraus)
     { typ:'tabelle', kopf:true, spalten:[1,2], zeilen:[['A','B'],['','']] }
     { typ:'feld', art:'mehrzeilig'|'text'|'ankreuz', beschriftung:'…', zeilen?:4 }
     { typ:'verzeichnis', art:'inhalt' }
     { typ:'rahmen', unten:true, hoehe:30, bloecke:[ … ] }   freier Rahmen am unteren Rand des Satzspiegels (Breite des Satzspiegels)
   Ein Absatz am Schluss entsteht automatisch, wenn der letzte Teil kein Absatz ist (Platz zum Weiterschreiben). */
(function () {
  'use strict';
  var LW = window.LW;
  function p(t, v) { return { typ: 'absatz', vorlage: v || 'standard', html: t }; }
  function liste(t, art) { return { typ: 'absatz', vorlage: 'standard', html: t, liste: art || 'punkt' }; }
  function k(art, text, extra) { var o = { typ: 'kasten', art: art, text: text || '' }; Object.keys(extra || {}).forEach(function (x) { o[x] = extra[x]; }); return o; }
  function t(spalten, kopf, zeilen) { return { typ: 'tabelle', kopf: true, spalten: spalten, zeilen: [kopf].concat(zeilen) }; }
  function f(art, text, zeilen) { return { typ: 'feld', art: art, beschriftung: text, zeilen: zeilen }; }
  function e(titel, text) { return { titel: titel, text: text || '' }; }

  LW.seitenvorlagenDaten = { v: 1, vorlagen: [
    { id: 'titelseite', name: 'Titel', beschreibung: 'Titel, Untertitel und unten ein Feld für Name, Klasse und Datum.', aufbau: [
      p('Titel des Dokuments', 'titel'), p('Untertitel oder Lernsituation', 'hinweis'),
      { typ: 'rahmen', unten: true, hoehe: 30, bloecke: [p('Name:'), p('Klasse:'), p('Datum:')] }] },
    { id: 'landkarte', name: 'Landkarte', beschreibung: 'Überblick über die Lernsituation: Teile, Inhalt und Seite in einer Tabelle.', aufbau: [
      p('Landkarte', 'u1'), p('Das lernst du in dieser Lernsituation und so geht es weiter.'),
      t([2, 5, 1], ['Teil', 'Inhalt', 'Seite'], [['1', '', ''], ['2', '', ''], ['3', '', '']])] },
    { id: 'inhaltsverzeichnis', name: 'Inhaltsverzeichnis', beschreibung: 'Überschrift und ein Inhaltsverzeichnis, das sich selbst nachführt.', aufbau: [
      p('Inhaltsverzeichnis', 'u1'), { typ: 'verzeichnis', art: 'inhalt' }] },
    { id: 'kapitel', name: 'Kapitel', beschreibung: 'Kapitelüberschrift mit einem kurzen Einleitungstext.', aufbau: [
      p('Kapitel', 'u1'), p('Worum geht es in diesem Kapitel?'), p('Unterkapitel', 'u2'), p('')] },
    { id: 'auftakt', name: 'Auftakt', beschreibung: 'Einstieg mit Kernfrage und einem Feld für das Vorwissen.', aufbau: [
      p('Auftakt', 'u1'), k('kq', 'Welche Frage steht im Zentrum?'),
      p('Was weisst du schon?', 'u2'), f('mehrzeilig', 'Mein Vorwissen', 5)] },
    { id: 'praxissituation', name: 'Praxissituation', beschreibung: 'Ein Fall aus der Praxis mit Leitfrage und Antwortfeld.', aufbau: [
      p('Praxissituation', 'u1'), p('Beschreibe hier den Fall in einigen Sätzen.'),
      k('kq', 'Was würdest du in dieser Situation tun?'), f('mehrzeilig', 'Meine Überlegungen', 6)] },
    { id: 'wegweiser', name: 'Wegweiser', beschreibung: 'Die nächsten Schritte der Reihe nach, mit Hinweis, wie es weitergeht.', aufbau: [
      p('Wegweiser', 'u1'), k('steps', '', { eintraege: [e('Schritt 1'), e('Schritt 2'), e('Schritt 3')] }),
      k('goto', 'Weiter auf der nächsten Seite.')] },
    { id: 'auftrag', name: 'Einstieg/Auftrag', beschreibung: 'Arbeitsauftrag mit Auftragskopf (Zeit, Sozialform, Phase, Lernziel), Schritten, Antwortfeld, «Fertig, wenn», «Schneller fertig?» und «Hilfe».', aufbau: [
      p('Auftrag', 'u1'),
      k('meta', '', { eintraege: [e('Zeit', '15 Min.'), e('Sozialform', 'Einzel'), e('Hilfsmittel'), e('Phase'), e('Lernziel'), e('Nutzt')] }),
      k('steps', '', { eintraege: [e('', 'Lesen Sie die Aufgabe.'), e('', 'Lösen Sie sie.'), e('', 'Vergleichen Sie mit Ihrer Nachbarin oder Ihrem Nachbarn.')] }),
      f('mehrzeilig', 'Meine Antwort', 5), k('end', '', { eintraege: [e('', 'Ich habe alle Schritte gemacht.')] }),
      k('schneller', ''), k('hilfe', '')] },
    { id: 'wissen', name: 'Wissen (Folienstil)', beschreibung: 'Ein Wissensthema knapp: Überschrift, Kernaussagen und ein Merkkasten.', aufbau: [
      p('Wissen', 'u1'), p('Kernaussage', 'u2'), liste('Erster Punkt'), liste('Zweiter Punkt'), liste('Dritter Punkt'),
      k('merken', 'Das merke ich mir.')] },
    { id: 'zusammenfassung', name: 'Zusammenfassung', beschreibung: 'Das Wichtigste als Liste und ein Kernsatz.', aufbau: [
      p('Zusammenfassung', 'u1'), k('list', '', { eintraege: [e('Wichtiges 1'), e('Wichtiges 2'), e('Wichtiges 3')] }),
      k('keyline', 'Der wichtigste Satz in einem Satz.')] },
    { id: 'ergebnissicherung', name: 'Ergebnissicherung', beschreibung: 'Ergebnisse festhalten: Leitfrage, Reflexion und Antwortfeld.', aufbau: [
      p('Ergebnissicherung', 'u1'), k('kq', 'Welche Frage beantwortest du jetzt?'),
      k('refl', '', { eintraege: [e('Das habe ich gelernt:'), e('Das möchte ich noch klären:')] }), f('mehrzeilig', 'Mein Ergebnis', 5)] },
    { id: 'lerncheck', name: 'Lerncheck', beschreibung: 'Ich-kann-Aussagen zum Ankreuzen.', aufbau: [
      p('Lerncheck', 'u1'), p('Kreuze an, was du kannst.'),
      k('ticktable', '', { eintraege: [e('Ich kann …'), e('Ich kann …'), e('Ich kann …')] })] },
    { id: 'loesung', name: 'Lösung', fassung: 'lehr', beschreibung: 'Lösungen zu den Aufträgen in einer Tabelle (Seite nur für die Lehrperson).', aufbau: [
      p('Lösung', 'u1'), p('Lösungen zu den Aufträgen. Nur für die Lehrperson oder zur Selbstkontrolle.', 'hinweis'),
      t([1, 5], ['Auftrag', 'Lösung'], [['1', ''], ['2', ''], ['3', '']])] },
    { id: 'nachschlagen', name: 'Nachschlagen', beschreibung: 'Wichtige Begriffe und wo man sie findet.', aufbau: [
      p('Nachschlagen', 'u1'), t([3, 4, 1], ['Stichwort', 'Kurz erklärt', 'Seite'], [['', '', ''], ['', '', ''], ['', '', '']])] },
    { id: 'glossar', name: 'Glossar', beschreibung: 'Begriffe mit Erklärung in zwei Spalten.', aufbau: [
      p('Glossar', 'u1'), t([2, 5], ['Begriff', 'Erklärung'], [['', ''], ['', ''], ['', ''], ['', '']])] },
    { id: 'literatur', name: 'Literatur', beschreibung: 'Quellenliste und ein Quellenkasten.', aufbau: [
      p('Literatur', 'u1'), liste('Nachname, Vorname (Jahr): Titel. Ort: Verlag.', 'nummer'), k('src', 'Quelle: ')] }
  ] };
})();
