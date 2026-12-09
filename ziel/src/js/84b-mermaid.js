/* == 84b-mermaid.js: Diagramme aus Text mit Mermaid (Runde 2, Paket «diagramme») ==
   Bibliothek: Mermaid 11.17.2 (MIT), liegt bei der Seite (lib/mermaid.min.js, eigenständige Browser-Datei, lädt nichts nach)
   und wird erst beim ersten Öffnen des Dialogs geladen (LW.ladeSkript). Lizenz: material/lizenzen/mermaid.txt.
   Im Dokument: Bildblock (typ 'bild', medienId = fertiges PNG) mit Feld `mermaid` = { v:1, art, text, altAuto }, nach dem Muster
   von 83-grafik.js. Darum gehen PDF, Word und PowerPoint ohne Änderung: Sie sehen ein Bild mit Alternativtext.
   Sicherheit: securityLevel 'strict', keine HTML-Beschriftungen (htmlLabels false, sonst foreignObject und die Leinwand wäre
   gesperrt), Klicks und Links in Diagrammen sind aus. Einstellungen aus dem Text (%%{init}%%, Kopf «config:») dürfen
   Sicherheit, Farben und Schrift nicht ändern (Liste `secure`).
   Farben aus dem Design des Dokuments (LW.farbe @akzent, @flaeche, @text, @linie), Schrift Inter (im PNG als eingebettete Schrift).
   Nicht drin (bewusst): Farben nach einem Designwechsel von selbst nachführen (wie bei Schaubildern), Klick-Links in Diagrammen. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui, el = ui.el, G = LW.grafik;

  /* TESTBAR-ANFANG: Dieser Teil braucht kein LW. Die Testseite material-bau/werkzeug/mermaid-test.html liest ihn aus dieser Datei. */
  /* ---------- Farben rechnen ---------- */
  function rgb(hex) { var n = parseInt(String(hex).slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function hex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  /* mische(a, b, t): t = 0 gibt a, t = 1 gibt b */
  function mische(a, b, t) { var x = rgb(a), y = rgb(b); return hex([0, 1, 2].map(function (i) { return x[i] + (y[i] - x[i]) * t; })); }
  function lum(h) { return rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  function kontrast(a, b) { var la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
  /* Schrift auf einer Fläche: die bevorzugte bei genug Kontrast (4,5), sonst weiss oder fast schwarz */
  function textAuf(fl, bevorzugt) {
    if (bevorzugt && kontrast(bevorzugt, fl) >= 4.5) return bevorzugt;
    return kontrast('#FFFFFF', fl) >= kontrast('#1A1A1A', fl) ? '#FFFFFF' : '#1A1A1A';
  }
  /* Gut unterscheidbare Farben für Stücke (wie in 84-diagramme.js), die erste ist der Akzent des Designs */
  var STUECKE = ['#0072B2', '#C17A00', '#00896A', '#8F3E2E', '#A8578C', '#3E8FC4', '#4C3826', '#6B7A1E', '#7A5AA6', '#B0472F', '#2F6F6F'];

  /* ---------- Vorlagen: je ein gut lesbares deutsches Beispiel und zwei Sätze, wie man es ändert ----------
     typ = erstes Wort im Text (so erkennt Mermaid die Art). icon: viewBox 0 0 40 28, Strich in currentColor. */
  var VORLAGEN = [
    { id: 'fluss', name: 'Flussdiagramm', typ: 'flowchart', wort: 'Flussdiagramm', woerter: 'fluss ablauf schritte prozess pfeile',
      tipp: 'Jede Zeile verbindet zwei Kästen mit einem Pfeil -->. Den Text in den eckigen Klammern änderst du frei; «LR» zeichnet von links nach rechts, «TD» von oben nach unten.',
      text: 'flowchart LR\n  A[Morgenkreis] --> B[Freispiel]\n  B --> C[Znüni]\n  C --> D[Ausflug in den Wald]\n  D --> E[Mittagessen]',
      icon: '<rect x="1" y="10" width="9" height="8" rx="1.5"/><rect x="15.5" y="10" width="9" height="8" rx="1.5"/><rect x="30" y="10" width="9" height="8" rx="1.5"/><path d="M10 14h5M24.5 14h5"/><path d="M13.5 12.5l1.5 1.5-1.5 1.5M28 12.5l1.5 1.5-1.5 1.5"/>' },
    { id: 'entscheidung', name: 'Ablauf mit Entscheidung', typ: 'flowchart', wort: 'Ablauf mit Entscheidung', woerter: 'entscheidung frage ja nein verzweigung flussdiagramm',
      tipp: 'Geschweifte Klammern { } machen eine Raute für die Frage. Den Text an einem Pfeil schreibst du zwischen zwei senkrechte Striche, zum Beispiel -->|Ja|.',
      text: 'flowchart TD\n  A[Ein Kind weint] --> B{Ist es verletzt?}\n  B -->|Ja| C[Erste Hilfe leisten]\n  B -->|Nein| D[Trösten und nachfragen]\n  C --> E[Eltern informieren]\n  D --> F[Zurück ins Spiel]',
      icon: '<rect x="14" y="1" width="12" height="5" rx="1"/><path d="M20 8.5l5 4.5-5 4.5-5-4.5z"/><rect x="2" y="22" width="12" height="5" rx="1"/><rect x="26" y="22" width="12" height="5" rx="1"/><path d="M20 6v2.5M15 13H8v9M25 13h7v9"/>' },
    { id: 'mindmap', name: 'Mindmap', typ: 'mindmap', wort: 'Mindmap', woerter: 'mindmap gedanken ideen sammeln thema',
      tipp: 'Die Einrückung mit Leerzeichen bestimmt, was wozu gehört. Die doppelten runden Klammern um das Thema in der Mitte machen einen Kreis.',
      text: 'mindmap\n  root((Gesunde Ernährung))\n    Getränke\n      Wasser\n      Ungesüsster Tee\n    Früchte und Gemüse\n      Fünf Portionen am Tag\n    Bewegung\n      Draussen spielen\n    Gemeinsam essen',
      icon: '<ellipse cx="20" cy="14" rx="6" ry="4"/><path d="M14.5 12.5L7 6M14.5 15.5L7 22M25.5 12.5L33 6M25.5 15.5L33 22"/><circle cx="5" cy="5" r="2.5"/><circle cx="5" cy="23" r="2.5"/><circle cx="35" cy="5" r="2.5"/><circle cx="35" cy="23" r="2.5"/>' },
    { id: 'zeitstrahl', name: 'Zeitstrahl', typ: 'timeline', wort: 'Zeitstrahl', woerter: 'zeitstrahl zeit geschichte jahre ereignisse timeline',
      tipp: 'Links vom Doppelpunkt steht die Zeit, rechts das Ereignis. Eine Zeile, die mit einem Doppelpunkt beginnt, hängt ein weiteres Ereignis an dieselbe Zeit.',
      text: 'timeline\n  title Mein Weg zur Fachperson Betreuung\n  2024 : Schnupperlehre in der Kita\n  2025 : Lehrbeginn\n       : Erster Kurs in der Schule\n  2026 : Projektwoche im Wald\n  2027 : Qualifikationsverfahren',
      icon: '<path d="M2 14h36"/><circle cx="8" cy="14" r="2" fill="currentColor"/><circle cx="20" cy="14" r="2" fill="currentColor"/><circle cx="32" cy="14" r="2" fill="currentColor"/><rect x="3" y="2" width="10" height="6" rx="1"/><rect x="15" y="20" width="10" height="6" rx="1"/><rect x="27" y="2" width="10" height="6" rx="1"/>' },
    { id: 'sequenz', name: 'Ablauf zwischen Personen', typ: 'sequenceDiagram', wort: 'Ablauf zwischen Personen', woerter: 'sequenz gespräch nachrichten personen kommunikation',
      tipp: 'Oben stehen die Personen: vor «as» ein kurzes Zeichen, danach der Name. Jede Zeile danach ist eine Nachricht; ->> zeichnet eine Linie, -->> eine gestrichelte Antwort.',
      text: 'sequenceDiagram\n  participant M as Mutter\n  participant F as FaBe\n  participant L as Leitung\n  M->>F: Mein Kind hat Fieber.\n  F->>L: Darf ich das Kind abmelden?\n  L-->>F: Ja, bitte im Journal notieren.\n  F-->>M: Gute Besserung!',
      icon: '<rect x="2" y="1" width="9" height="5" rx="1"/><rect x="15.5" y="1" width="9" height="5" rx="1"/><rect x="29" y="1" width="9" height="5" rx="1"/><path d="M6.5 6v21M20 6v21M33.5 6v21" stroke-dasharray="2 2"/><path d="M6.5 11H20M20 17h13.5M33.5 22H6.5"/><path d="M18 9.5l2 1.5-2 1.5M31.5 15.5l2 1.5-2 1.5M8.5 20.5l-2 1.5 2 1.5"/>' },
    { id: 'zustaende', name: 'Zustände', typ: 'stateDiagram-v2', wort: 'Zustandsdiagramm', woerter: 'zustände wechsel zustand übergang',
      tipp: '[*] ist der Anfang oder das Ende. Hinter dem Doppelpunkt steht, was den Wechsel auslöst; Namen mit Leerzeichen schreibst du so: state "Sehr müde" as S.',
      text: 'stateDiagram-v2\n  [*] --> Wach\n  Wach --> Müde : nach dem Mittagessen\n  Müde --> Schlafen : im Ruheraum\n  Schlafen --> Wach : nach dem Mittagsschlaf\n  Wach --> [*] : Abholen',
      icon: '<circle cx="4" cy="14" r="2.5" fill="currentColor"/><rect x="10" y="9" width="10" height="10" rx="4"/><rect x="26" y="9" width="11" height="10" rx="4"/><path d="M6.5 14H10M20 14h6"/><path d="M15 9c0-6 16-6 16 0" stroke-dasharray="2 2"/>' },
    { id: 'gantt', name: 'Zeitplan', typ: 'gantt', wort: 'Zeitplan', woerter: 'zeitplan gantt projekt planung aufgaben termine wochen',
      tipp: 'Jede Aufgabe hat einen Namen, ein kurzes Zeichen, einen Anfang und eine Dauer in Tagen (3d heisst drei Tage). «after a1» heisst: beginnt, wenn a1 fertig ist.',
      text: 'gantt\n  title Projektwoche im Wald\n  dateFormat YYYY-MM-DD\n  axisFormat %d.%m.\n  section Vorbereitung\n    Material sammeln     :a1, 2027-03-01, 3d\n    Eltern informieren   :a2, 2027-03-02, 2d\n  section Durchführung\n    Waldtage             :b1, after a1, 4d\n    Fotos ordnen         :b2, after b1, 2d\n  section Abschluss\n    Fest mit den Eltern  :c1, after b2, 1d',
      icon: '<path d="M2 3v23h36"/><rect x="5" y="5" width="12" height="4" rx="1"/><rect x="12" y="11" width="10" height="4" rx="1"/><rect x="20" y="17" width="14" height="4" rx="1" fill="currentColor"/>' },
    { id: 'baum', name: 'Organigramm', typ: 'flowchart', wort: 'Organigramm', woerter: 'organigramm baum hierarchie aufbau team leitung',
      tipp: 'Jeder Kasten hat ein kurzes Zeichen vor der Klammer, zum Beispiel K oder G1. Mit --> hängst du einen Kasten unter einen anderen.',
      text: 'flowchart TD\n  K[Kita-Leitung] --> G1[Gruppe Sonne]\n  K --> G2[Gruppe Mond]\n  G1 --> F1[FaBe Lea]\n  G1 --> L1[Lernende Mia]\n  G2 --> F2[FaBe Tom]\n  G2 --> P2[Praktikant Ben]',
      icon: '<rect x="14" y="1" width="12" height="6" rx="1.5"/><rect x="3" y="20" width="12" height="6" rx="1.5"/><rect x="25" y="20" width="12" height="6" rx="1.5"/><path d="M20 7v6M9 20v-7h22v7"/>' },
    { id: 'kreis', name: 'Kreis aus Text', typ: 'pie', wort: 'Kreisdiagramm', woerter: 'kreis torte anteile prozent pie',
      tipp: 'Jede Zeile ist ein Stück: der Name in Anführungszeichen, dann Doppelpunkt und Zahl. Die Prozente rechnet das Werkzeug selbst aus.',
      text: 'pie title Wie kommen die Kinder in die Kita?\n  "Zu Fuss" : 12\n  "Velo" : 5\n  "Auto" : 7\n  "Bus" : 4',
      icon: '<circle cx="20" cy="14" r="11"/><path d="M20 14V3M20 14l-9.5 5.5"/><path d="M20 14V3a11 11 0 0 1 0 22 11 11 0 0 1-9.5-5.5z" fill="currentColor" fill-opacity=".35"/>' },
    { id: 'quadranten', name: 'Quadranten', typ: 'quadrantChart', wort: 'Quadrantendiagramm', woerter: 'quadranten matrix vier felder einordnen wichtig dringend',
      tipp: 'Jeder Punkt hat zwei Zahlen von 0 bis 1: zuerst nach rechts, dann nach oben. Die Felder benennst du mit quadrant-1 (oben rechts) bis quadrant-4 (unten rechts).',
      text: 'quadrantChart\n  title Aufgaben ordnen\n  x-axis Wenig wichtig --> Sehr wichtig\n  y-axis Nicht dringend --> Dringend\n  quadrant-1 Sofort erledigen\n  quadrant-2 Abgeben\n  quadrant-3 Später\n  quadrant-4 Einplanen\n  Elternbrief: [0.8, 0.85]\n  Spielzeug putzen: [0.3, 0.6]\n  Fotos sortieren: [0.2, 0.2]\n  Lernbericht: [0.75, 0.3]',
      icon: '<rect x="4" y="2" width="32" height="24"/><path d="M20 2v24M4 14h32"/><g fill="currentColor" stroke="none"><circle cx="29" cy="7" r="1.8"/><circle cx="11" cy="10" r="1.8"/><circle cx="27" cy="20" r="1.8"/></g>' },
    { id: 'reise', name: 'Erlebnis-Reise', typ: 'journey', wort: 'Erlebnis-Reise', woerter: 'reise journey erlebnis stimmung tagesablauf',
      tipp: 'Die Zahl nach dem ersten Doppelpunkt ist die Stimmung von 1 (schlecht) bis 5 (sehr gut). Danach stehen die beteiligten Personen, getrennt mit Komma.',
      text: 'journey\n  title Ein Morgen in der Kita\n  section Ankommen\n    Abschied von den Eltern: 2: Kind, Mutter\n    Begrüssung: 4: Kind, FaBe\n  section Spielen\n    Freispiel: 5: Kind\n    Aufräumen: 3: Kind, FaBe\n  section Essen\n    Znüni: 5: Kind, FaBe',
      icon: '<path d="M2 24h36"/><path d="M5 18l8-8 8 6 8-11 7 7"/><g fill="currentColor" stroke="none"><circle cx="5" cy="18" r="1.8"/><circle cx="13" cy="10" r="1.8"/><circle cx="21" cy="16" r="1.8"/><circle cx="29" cy="5" r="1.8"/><circle cx="36" cy="12" r="1.8"/></g>' },
    { id: 'venn', name: 'Mengen (Venn)', typ: 'venn-beta', wort: 'Mengendiagramm', woerter: 'venn mengen schnittmenge gemeinsam überschneidung kreise',
      tipp: 'Jede Zeile mit «set» ist ein Kreis: vor der Klammer ein kurzes Zeichen, in der Klammer der Name. «union A,B» beschriftet, was beide Kreise gemeinsam haben.',
      text: 'venn-beta\n  title Was Kita und Schule gemeinsam haben\n  set A["Kita"]\n  set B["Schule"]\n  union A,B["Betreuung am Mittag"]',
      icon: '<circle cx="15" cy="14" r="10"/><circle cx="25" cy="14" r="10"/><path d="M20 5.3a10 10 0 0 1 0 17.4 10 10 0 0 1 0-17.4z" fill="currentColor" fill-opacity=".35"/>' },
    { id: 'ursachen', name: 'Ursachen (Fischgräte)', typ: 'ishikawa', wort: 'Ursache-Wirkungs-Diagramm', woerter: 'ishikawa fischgräte ursachen wirkung problem gründe',
      tipp: 'Die erste Zeile nach «ishikawa» ist das Problem. Darunter stehen eingerückt die Bereiche und noch weiter eingerückt die Ursachen.',
      text: 'ishikawa\n  Unruhe beim Mittagessen\n    Raum\n      Laut und hallig\n      Zu wenig Platz\n    Ablauf\n      Lange Wartezeit\n    Kinder\n      Grosser Hunger\n      Müde nach dem Morgen',
      icon: '<path d="M2 14h30"/><path d="M32 9l6 5-6 5z"/><path d="M8 5l6 9M20 5l6 9M8 23l6-9M20 23l6-9"/>' },
    { id: 'aufgaben', name: 'Aufgabenbrett', typ: 'kanban', wort: 'Aufgabenbrett', woerter: 'kanban aufgaben brett offen erledigt planung',
      tipp: 'Zeilen ohne grosse Einrückung sind Spalten, eingerückte Zeilen sind Karten darin. Jede Spalte und jede Karte braucht ein eigenes kurzes Zeichen vor der Klammer.',
      text: 'kanban\n  offen[Offen]\n    a1[Elternbrief schreiben]\n    a2[Bastelmaterial kaufen]\n  arbeit[In Arbeit]\n    a3[Lernbericht schreiben]\n  fertig[Erledigt]\n    a4[Gruppenraum dekorieren]',
      icon: '<rect x="2" y="2" width="10" height="24" rx="1"/><rect x="15" y="2" width="10" height="24" rx="1"/><rect x="28" y="2" width="10" height="24" rx="1"/><path d="M4 7h6M4 11h6M17 7h6M30 7h6"/>' },
    { id: 'saeulen', name: 'Säulen und Linie aus Text', typ: 'xychart-beta', wort: 'Säulendiagramm', woerter: 'säulen linie text xy chart zahlen',
      tipp: 'In den eckigen Klammern stehen die Namen unten und die Zahlen, getrennt mit Komma. «bar» zeichnet Säulen, «line» eine Linie; eine der beiden Zeilen darfst du löschen.',
      text: 'xychart-beta\n  title "Anwesende Kinder in der Woche"\n  x-axis [Mo, Di, Mi, Do, Fr]\n  y-axis "Kinder" 0 --> 20\n  bar [14, 16, 12, 18, 9]\n  line [14, 16, 12, 18, 9]',
      icon: '<path d="M4 25h32"/><rect x="7" y="14" width="5" height="11"/><rect x="17.5" y="8" width="5" height="17"/><rect x="28" y="12" width="5" height="13"/><path d="M9.5 11l10.5-6 10.5 4" stroke-width="2"/>' },
    { id: 'netz', name: 'Netz aus Text', typ: 'radar-beta', wort: 'Netzdiagramm', woerter: 'netz radar spinne profil kompetenzen stärken',
      tipp: '«axis» nennt die Ecken des Netzes, jede mit kurzem Zeichen und Namen. Jede Zeile mit «curve» ist eine Fläche; die Zahlen in { } stehen in derselben Reihenfolge wie die Ecken.',
      text: 'radar-beta\n  title Stärken in der Gruppe\n  axis s["Sprache"], b["Bewegung"], m["Musik"], g["Gestalten"], n["Natur"]\n  curve lea["Lea"]{4, 3, 5, 2, 4}\n  curve tom["Tom"]{2, 5, 3, 4, 3}\n  max 5\n  min 0',
      icon: '<path d="M20 2l11.4 8.3-4.4 13.4H13l-4.4-13.4z"/><path d="M20 6l8 5.4-4 8.1-9.3 1.8-2.3-9.8z" fill="currentColor" fill-opacity=".35"/>' },
    { id: 'flaechen', name: 'Flächen nach Grösse', typ: 'treemap-beta', wort: 'Flächendiagramm nach Grösse', woerter: 'treemap flächen grösse anteile kacheln',
      tipp: 'Die Einrückung bestimmt, was wozu gehört. Hinter dem Doppelpunkt steht die Zahl; je grösser sie ist, desto grösser die Fläche.',
      text: 'treemap-beta\n"Wochenstunden"\n  "Spielen"\n    "Freispiel": 10\n    "Draussen": 6\n  "Essen und Ruhe"\n    "Mahlzeiten": 5\n    "Ruhezeit": 4\n  "Angebote": 5',
      icon: '<rect x="2" y="2" width="20" height="24"/><rect x="22" y="2" width="16" height="14"/><rect x="22" y="16" width="9" height="10"/><rect x="31" y="16" width="7" height="10"/>' }
  ];
  function vorlageVon(id) { for (var i = 0; i < VORLAGEN.length; i++) if (VORLAGEN[i].id === id) return VORLAGEN[i]; return null; }

  /* Erstes Wort des Diagrammtexts (ohne Kopf «---…---», Kommentare %% und Einstellungen %%{…}%%) */
  function typAus(text) {
    var z = String(text || '').replace(/\r/g, '').split('\n'), i = 0;
    while (i < z.length && !z[i].trim()) i++;
    if (i < z.length && z[i].trim() === '---') { i++; while (i < z.length && z[i].trim() !== '---') i++; i++; }
    for (; i < z.length; i++) { var t = z[i].trim(); if (t && t.slice(0, 2) !== '%%') return t.split(/\s+/)[0]; }
    return '';
  }
  function gleicherTyp(a, b) { var n = function (t) { t = String(t || '').toLowerCase(); return t === 'graph' ? 'flowchart' : t.replace(/-v2$/, ''); }; return n(a) === n(b); }
  /* Art fürs Dokument: die gewählte Vorlage, wenn der Text zu ihr passt, sonst die erste passende, sonst 'eigen' */
  function artAus(text, bevorzugt) {
    var typ = typAus(text), v = vorlageVon(bevorzugt);
    if (v && gleicherTyp(v.typ, typ)) return v.id;
    for (var i = 0; i < VORLAGEN.length; i++) if (gleicherTyp(VORLAGEN[i].typ, typ)) return VORLAGEN[i].id;
    return 'eigen';
  }

  /* ---------- Einstellungen für Mermaid (Farben f = { akzent, flaeche, text, linie }) ---------- */
  var SCHRIFT = 'Inter, system-ui, sans-serif';
  function einstellung(f) {
    var w = '#FFFFFF', hellAkz = mische(f.akzent, w, 0.55), sehrHell = mische(f.flaeche, w, 0.5), tx = f.text;
    var tv = {
      fontFamily: SCHRIFT, fontSize: '16px', background: w, darkMode: false,
      primaryColor: f.flaeche, primaryTextColor: textAuf(f.flaeche, tx), primaryBorderColor: f.akzent,
      secondaryColor: hellAkz, secondaryTextColor: textAuf(hellAkz, tx), secondaryBorderColor: f.akzent,
      tertiaryColor: w, tertiaryTextColor: tx, tertiaryBorderColor: f.linie,
      lineColor: f.akzent, textColor: tx, titleColor: tx, mainBkg: f.flaeche, nodeBorder: f.akzent, nodeTextColor: textAuf(f.flaeche, tx),
      clusterBkg: sehrHell, clusterBorder: f.linie, edgeLabelBackground: w, labelBackground: w,
      noteBkgColor: w, noteBorderColor: f.linie, noteTextColor: tx,
      actorBkg: f.flaeche, actorBorder: f.akzent, actorTextColor: textAuf(f.flaeche, tx), actorLineColor: f.linie, signalColor: tx, signalTextColor: tx,
      labelBoxBkgColor: f.flaeche, labelBoxBorderColor: f.akzent, labelTextColor: textAuf(f.flaeche, tx), loopTextColor: tx, activationBkgColor: hellAkz, activationBorderColor: f.akzent, sequenceNumberColor: textAuf(f.akzent),
      pieTitleTextColor: tx, pieSectionTextColor: '#FFFFFF', pieLegendTextColor: tx, pieStrokeColor: w, pieOuterStrokeColor: w, pieOpacity: '1', pieSectionTextSize: '15px',
      sectionBkgColor: sehrHell, altSectionBkgColor: w, sectionBkgColor2: f.flaeche, taskBkgColor: f.akzent, taskBorderColor: f.akzent, taskTextColor: textAuf(f.akzent),
      taskTextLightColor: textAuf(f.akzent), taskTextDarkColor: tx, taskTextOutsideColor: tx, taskTextClickableColor: tx, activeTaskBkgColor: hellAkz, activeTaskBorderColor: f.akzent,
      doneTaskBkgColor: f.linie, doneTaskBorderColor: f.linie, critBkgColor: mische(f.akzent, '#000000', 0.3), critBorderColor: mische(f.akzent, '#000000', 0.3),
      gridColor: mische(f.linie, w, 0.6), todayLineColor: f.akzent, excludeBkgColor: mische(f.linie, w, 0.8),
      quadrant1Fill: f.flaeche, quadrant2Fill: sehrHell, quadrant3Fill: w, quadrant4Fill: sehrHell,
      quadrant1TextFill: tx, quadrant2TextFill: tx, quadrant3TextFill: tx, quadrant4TextFill: tx, quadrantPointFill: f.akzent, quadrantPointTextFill: tx,
      quadrantXAxisTextFill: tx, quadrantYAxisTextFill: tx, quadrantTitleFill: tx, quadrantInternalBorderStrokeFill: f.linie, quadrantExternalBorderStrokeFill: f.linie,
      xyChart: { backgroundColor: w, titleColor: tx, xAxisLabelColor: tx, xAxisTitleColor: tx, xAxisTickColor: tx, xAxisLineColor: tx, yAxisLabelColor: tx, yAxisTitleColor: tx, yAxisTickColor: tx, yAxisLineColor: tx,
        plotColorPalette: [f.akzent].concat(STUECKE.slice(0, 5)).join(', ') },
      radar: { axisColor: f.linie, graticuleColor: mische(f.linie, w, 0.5), curveOpacity: 0.35, legendBoxSize: 12, legendFontSize: 13 }
    };
    /* Stücke (Kreis, Netz): Akzent zuerst, dann gut unterscheidbare Farben */
    var stuecke = [f.akzent].concat(STUECKE);
    for (var i = 0; i < 12; i++) tv['pie' + (i + 1)] = stuecke[i % stuecke.length];
    /* Abschnitte (Mindmap, Zeitstrahl, Aufgabenbrett, Reise, Mengen): Abstufungen des Akzents, Schrift nach Kontrast */
    var stufen = [f.akzent, mische(f.akzent, w, 0.35), f.flaeche, mische(f.akzent, w, 0.6), mische(f.linie, w, 0.3), mische(f.akzent, '#000000', 0.25)];
    for (i = 0; i < 12; i++) {
      var c = stufen[i % stufen.length];
      tv['cScale' + i] = c; tv['cScaleLabel' + i] = textAuf(c, tx); tv['cScalePeer' + i] = f.akzent; tv['cScaleInv' + i] = textAuf(c, tx);
      tv['fillType' + i] = c;
    }
    for (i = 1; i <= 8; i++) tv['venn' + i] = stuecke[(i - 1) % stuecke.length];
    var aus = { useMaxWidth: false };
    return {
      startOnLoad: false, securityLevel: 'strict', theme: 'base', themeVariables: tv, fontFamily: SCHRIFT, htmlLabels: false,
      suppressErrorRendering: true, deterministicIds: true, deterministicIDSeed: 'lw', maxTextSize: 20000, maxEdges: 400, arrowMarkerAbsolute: false,
      /* Was im Diagrammtext (%%{init}%% oder Kopf «config:») nicht überschrieben werden darf */
      secure: ['secure', 'securityLevel', 'startOnLoad', 'maxTextSize', 'maxEdges', 'suppressErrorRendering', 'htmlLabels', 'theme', 'themeVariables', 'themeCSS', 'fontFamily', 'altFontFamily', 'flowchart', 'class', 'state', 'dompurifyConfig'],
      flowchart: { htmlLabels: false, useMaxWidth: false, padding: 12, nodeSpacing: 40, rankSpacing: 48, wrappingWidth: 220 },
      sequence: { useMaxWidth: false, mirrorActors: false, wrap: true, actorFontFamily: SCHRIFT, noteFontFamily: SCHRIFT, messageFontFamily: SCHRIFT },
      gantt: { useMaxWidth: false, useWidth: 900, fontSize: 13, sectionFontSize: 14, barHeight: 24, barGap: 6, leftPadding: 140 },
      journey: { useMaxWidth: false, textPlacement: 'tspan' },
      timeline: { useMaxWidth: false }, mindmap: { useMaxWidth: false, padding: 12 }, pie: { useMaxWidth: false, textPosition: 0.7 },
      quadrantChart: { useMaxWidth: false, chartWidth: 560, chartHeight: 480 }, state: { useMaxWidth: false }, class: { useMaxWidth: false, htmlLabels: false },
      er: aus, xyChart: { useMaxWidth: false, width: 720, height: 420 }, kanban: aus, sankey: { useMaxWidth: false, showValues: true }, block: aus,
      radar: { useMaxWidth: false }, treemap: { useMaxWidth: false }, venn: aus, ishikawa: aus, requirement: aus, architecture: aus, packet: aus, gitGraph: aus, c4: aus
    };
  }

  /* ---------- Fehler in einfachen Sätzen (ohne Rohtext von Mermaid) -> { satz, zeile } ---------- */
  function fehlerSatz(e, text) {
    var m = String(e && e.message ? e.message : e || ''), name = e && e.name ? String(e.name) : '', zeilen = String(text || '').replace(/\r/g, '').split('\n');
    if (/UnknownDiagramError/.test(name) || /No diagram type detected/i.test(m))
      return { satz: 'Die erste Zeile nennt keine bekannte Art von Diagramm. Prüfe die erste Zeile: Sie heisst zum Beispiel «flowchart TD», «mindmap» oder «pie». Wähle sonst links eine Vorlage.', zeile: 0 };
    if (/maximum (text )?size|maxTextSize/i.test(m)) return { satz: 'Der Text ist zu lang für ein Diagramm. Kürze ihn, oder teile das Diagramm in zwei.', zeile: 0 };
    if (/edges|maxEdges/i.test(m)) return { satz: 'Das Diagramm hat zu viele Verbindungen. Teile es in zwei kleinere Diagramme.', zeile: 0 };
    var z = 0, t = /on line (\d+)/i.exec(m) || /line (\d+), column/i.exec(m) || /line:\s*(\d+)/i.exec(m);
    if (t) z = +t[1];
    else if (e && e.hash && e.hash.loc && e.hash.loc.first_line) z = +e.hash.loc.first_line;
    else { var o = /offset:?\s*(\d+)/i.exec(m); if (o) z = String(text || '').slice(0, +o[1]).split('\n').length; }
    var n = zeilen.length; while (n > 1 && !zeilen[n - 1].trim()) n--;
    if (z > n) z = n;   // «Fehler am Ende»: zeigt auf die letzte beschriebene Zeile
    return { satz: (z ? 'In Zeile ' + z + ' oder kurz davor stimmt die Schreibweise nicht.' : 'An einer Stelle stimmt die Schreibweise nicht.') + ' Prüfe Pfeile, Klammern, Anführungszeichen und Doppelpunkte und vergleiche mit der Vorlage.', zeile: z };
  }

  /* ---------- Alternativtext aus dem Diagrammtext ---------- */
  function kuerze(t) { t = t.replace(/\s+/g, ' ').trim(); return t.length <= 245 ? t : t.slice(0, 240).replace(/[,;:.]?\s*\S*$/, '') + ' …'; }
  function einmal(liste) { var s = {}, out = []; liste.forEach(function (x) { x = String(x).replace(/\s+/g, ' ').trim(); if (x && !s[x.toLowerCase()]) { s[x.toLowerCase()] = 1; out.push(x); } }); return out; }
  function ohneZeichen(s) { return String(s).replace(/^["'`]+|["'`]+$/g, '').replace(/<br\s*\/?>/gi, ' ').trim(); }
  function altText(art, text) {
    var v = vorlageVon(art), typ = typAus(text).toLowerCase(), zeilen = String(text || '').replace(/\r/g, '').split('\n');
    var wort = v ? v.wort : 'Diagramm', titel = '', teile = [];
    var nachKopf = false;
    var inhalt = zeilen.filter(function (z) {
      var t = z.trim(); if (!t || t.slice(0, 2) === '%%') return false;
      if (!nachKopf && t.split(/\s+/)[0] === typAus(text)) { nachKopf = true; var r = /^pie\s+(?:showData\s+)?title\s+(.+)$/i.exec(t); if (r) titel = r[1]; return false; }
      var ti = /^title\s+(.+)$/i.exec(t); if (ti) { titel = ohneZeichen(ti[1]); return false; }
      return nachKopf;
    }).map(function (z) { return z.trim(); });
    if (typ === 'flowchart' || typ === 'graph') {
      var re = /([A-Za-z0-9_]+)\s*(?:\(\(|\[\[|\[\(|\(\[|\{\{|\[|\(|\{|>)\s*"?([^\]\)\}"|]+?)"?\s*(?:\)\)|\]\]|\)\]|\]\)|\}\}|\]|\)|\})/g, x, kn = [];
      inhalt.forEach(function (z) { while ((x = re.exec(z))) kn.push(ohneZeichen(x[2])); });
      kn = einmal(kn);
      teile.push(kn.length + (kn.length === 1 ? ' Kasten: ' : ' Kästen: ') + kn.join(', ') + '.');
      var ent = einmal(inhalt.map(function (z) { var y = /\|([^|]+)\|/.exec(z); return y ? y[1] : ''; }));
      if (ent.length) teile.push('Pfeile mit ' + ent.join(', ') + '.');
    } else if (typ === 'sequencediagram') {
      var pers = [], msg = [];
      inhalt.forEach(function (z) {
        var p = /^(?:participant|actor)\s+\S+\s+as\s+(.+)$/i.exec(z) || /^(?:participant|actor)\s+(.+)$/i.exec(z);
        if (p) { pers.push(p[1]); return; }
        var n = /^([^-:>]+?)\s*-{1,2}>{1,2}[+-]?\s*([^:]+):\s*(.*)$/.exec(z);
        if (n) msg.push(n[3]);
      });
      teile.push('Personen: ' + einmal(pers).join(', ') + '. Nachrichten: ' + msg.join(' ') );
    } else if (typ === 'pie') {
      inhalt.forEach(function (z) { var p = /^"([^"]+)"\s*:\s*([\d.,]+)/.exec(z); if (p) teile.push(p[1] + ' ' + p[2]); });
      teile = [teile.join(', ') + '.'];
    } else if (typ === 'gantt') {
      inhalt.forEach(function (z) {
        if (/^(dateFormat|axisFormat|tickInterval|excludes|includes|todayMarker|weekday|displayMode)\b/i.test(z)) return;
        var s = /^section\s+(.+)$/i.exec(z); if (s) { teile.push(s[1] + ':'); return; }
        var a = /^([^:]+):/.exec(z); if (a) teile.push(a[1].trim() + ',');
      });
      teile = [teile.join(' ').replace(/,$/, '.').replace(/,(\s+\S+:)/g, '.$1')];
    } else if (typ === 'quadrantchart') {
      var felder = [], punkte = [];
      inhalt.forEach(function (z) {
        var q = /^quadrant-\d\s+(.+)$/i.exec(z); if (q) { felder.push(q[1]); return; }
        var ax = /^([xy])-axis\s+(.+)$/i.exec(z); if (ax) { teile.push((ax[1].toLowerCase() === 'x' ? 'Nach rechts: ' : 'Nach oben: ') + ax[2].replace(/\s*-->\s*/, ' bis ') + '.'); return; }
        var p = /^([^:]+):\s*\[/.exec(z); if (p) punkte.push(p[1].trim());
      });
      if (felder.length) teile.push('Felder: ' + felder.join(', ') + '.');
      if (punkte.length) teile.push('Punkte: ' + punkte.join(', ') + '.');
    } else {
      /* übrige Arten: den lesbaren Text der Zeilen sammeln, Zeichen der Schreibweise weg */
      var woerter = inhalt.map(function (z) {
        return z.replace(/^(section|participant|actor|state|set|union|axis|curve|class|note|x-axis|y-axis|bar|line|max|min)\b\s*/i, '')
.replace(/^[A-Za-z_][\w,-]*\s*(?=\(\(|\(|\{\{|\[|\))/, '').replace(/\[\*\]/g, '').replace(/(-->|->>|-->>|---|==>|->|<--|:::)/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\b[a-z][\w]*\[/gi, '[')
          .replace(/[\[\]\(\)"]/g, ' ').replace(/\s*:\s*/g, ': ').replace(/:\s*$/, '').replace(/^:\s*/, '').replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
      });
      teile.push(einmal(woerter).join(', ') + '.');
    }
    return kuerze(wort + (titel ? ' «' + ohneZeichen(titel) + '»' : '') + '. ' + teile.join(' ')).slice(0, 249);
  }

  /* ---------- SVG von Mermaid -> PNG (weisser Grund, Inter eingebettet) ---------- */
  var RAND = 10;   // Rand in CSS-Pixeln
  /* schriftUrl: 'data:font/woff2;base64,…' oder '' (dann Systemschrift im Bild). -> Promise<{ blob, bpx, hpx, bCss, hCss }> */
  function svgZuPng(svgText, schriftUrl) {
    var dom = new DOMParser().parseFromString(svgText, 'image/svg+xml'), svg = dom.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg' || dom.getElementsByTagName('parsererror').length) return Promise.reject(new Error('Das Diagramm liess sich nicht in ein Bild umrechnen.'));
    if (svg.getElementsByTagName('foreignObject').length) return Promise.reject(new Error('Dieses Diagramm enthält Text in einer Form, die sich nicht als Bild speichern lässt. Schreibe die Beschriftung ohne HTML.'));
    var vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(parseFloat);
    var b = vb.length === 4 && vb[2] > 0 ? vb[2] : parseFloat(svg.getAttribute('width')), h = vb.length === 4 && vb[3] > 0 ? vb[3] : parseFloat(svg.getAttribute('height'));
    if (!(b > 0) || !(h > 0)) return Promise.reject(new Error('Das Diagramm ist leer.'));
    var S = Math.max(2, Math.min(4, 2400 / Math.max(b, h)));
    S = Math.min(S, 8000 / (Math.max(b, h) + 2 * RAND));   // Leinwand nicht grösser als 8000 Bildpunkte
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', String(b * S)); svg.setAttribute('height', String(h * S));
    svg.removeAttribute('style');
    if (schriftUrl) {
      var st = dom.createElementNS('http://www.w3.org/2000/svg', 'style');
      st.textContent = '@font-face{font-family:"Inter";src:url(' + schriftUrl + ') format("woff2");font-weight:100 900;font-style:normal}';
      svg.insertBefore(st, svg.firstChild);
    }
    var xml = new XMLSerializer().serializeToString(svg);
    return new Promise(function (ok, nein) {
      var img = new Image();
      img.onload = function () {
        var fertig = function () {
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round((b + 2 * RAND) * S)); c.height = Math.max(1, Math.round((h + 2 * RAND) * S));
          var g = c.getContext('2d');
          g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);
          g.drawImage(img, RAND * S, RAND * S, b * S, h * S);
          c.toBlob(function (blob) { if (blob) ok({ blob: blob, bpx: c.width, hpx: c.height, bCss: b + 2 * RAND, hCss: h + 2 * RAND }); else nein(new Error('Das Bild liess sich nicht erzeugen.')); }, 'image/png');
        };
        if (img.decode) img.decode().then(fertig, fertig); else fertig();
      };
      img.onerror = function () { nein(new Error('Das Diagramm liess sich nicht in ein Bild umrechnen.')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    });
  }
  /* TESTBAR-ENDE */

  /* ---------- Mermaid laden und zeichnen ---------- */
  var FEHLT = 'Die Bibliothek für Diagramme aus Text (Datei lib/mermaid.min.js) ist in dieser Ausgabe des Lernwerkzeugs nicht dabei. Darum lassen sich hier keine Diagramme aus Text zeichnen. Diagramme, die schon im Dokument stehen, bleiben als Bild erhalten.';
  function fehltFehler() { var e = new Error(FEHLT); e.lwFehlt = true; return e; }
  /* Satz für die Oberfläche: fehlende Bibliothek wörtlich, sonst wie bisher über LW.fehlerText */
  function satzVon(e, was) { return e && e.lwFehlt ? FEHLT : e && e.lwSatz ? LW.fehlerText(new Error(e.lwSatz), 'Das Diagramm lässt sich so nicht zeichnen') : LW.fehlerText(e, was); }
  var bereit = null, zaehler = 0, kette = Promise.resolve();
  function lade() {
    if (bereit) return bereit;
    if (window.mermaid && typeof window.mermaid.render === 'function') return (bereit = Promise.resolve(window.mermaid));
    bereit = LW.ladeSkript('lib/mermaid.min.js').then(null, function (e) {
      /* BUG-03: Die Datei fehlt (weder eingebettet noch neben der Seite). Klarer Satz statt «keine Verbindung zum Internet» (LW.fehlerText). */
      try { console.warn('LW Mermaid: lib/mermaid.min.js fehlt', e && e.message); } catch (f) { /* keine Konsole */ }
      throw fehltFehler();
    }).then(function () {
      var M = window.mermaid;
      if (!M || typeof M.render !== 'function' || typeof M.initialize !== 'function') throw new Error('Die Bibliothek für Diagramme aus Text ist geladen, aber unbrauchbar.');
      return M;
    });
    bereit.catch(function (e) { if (!(e && e.lwFehlt)) bereit = null; });   // fehlt die Datei, nicht bei jedem Tastendruck neu anfragen
    return bereit;
  }
  function farbenVon(doc) {
    return { akzent: LW.farbe(doc, '@akzent', '#9A4A22'), flaeche: LW.farbe(doc, '@flaeche', '#F3E9E1'), text: LW.farbe(doc, '@text', '#2C100E'), linie: LW.farbe(doc, '@linie', '#8A6F63') };
  }
  /* Text -> Promise<svgText>. Mermaid zeichnet nicht gleichzeitig zweimal: eine Kette sorgt für die Reihenfolge.
     Fehler kommen als Error mit deutschem Satz (e.lwSatz, e.lwZeile); der Rohtext geht nur in die Konsole. */
  function zeichneSvg(text, doc) {
    text = String(text || '');
    if (!text.trim()) { var leer = new Error('Schreibe zuerst den Text des Diagramms.'); leer.lwSatz = leer.message; leer.lwZeile = 0; return Promise.reject(leer); }
    var lauf = kette.then(function () {
      return lade().then(function (M) {
        M.initialize(einstellung(farbenVon(doc)));
        return Promise.resolve(M.parse(text)).then(function () { return M.render('lwmm' + (++zaehler), text); }).then(function (r) {
          var weg = document.getElementById('dlwmm' + zaehler); if (weg) weg.remove();
          return r.svg;
        }, function (e) {
          var weg = document.getElementById('dlwmm' + zaehler); if (weg) weg.remove();
          try { console.warn('Mermaid', e); } catch (f) { /* keine Konsole */ }
          var s = fehlerSatz(e, text), x = new Error(s.satz); x.lwSatz = s.satz; x.lwZeile = s.zeile; throw x;
        });
      });
    });
    kette = lauf.then(null, function () {});
    return lauf;
  }
  /* Inter als data:-URL fürs PNG (einmal geholt, dann im Speicher) */
  var schrift = null;
  function schriftUrl() {
    if (schrift) return schrift;
    schrift = LW.holeDatei('schriften/InterVariable.woff2').then(function (buf) {
      var u8 = new Uint8Array(buf), teile = [], i;
      for (i = 0; i < u8.length; i += 0x8000) teile.push(String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)));
      return 'data:font/woff2;base64,' + btoa(teile.join(''));
    }).catch(function () { schrift = null; return ''; });   // ohne Schrift: Systemschrift im Bild
    return schrift;
  }
  function grundGroesse(doc) {
    var praes = doc && doc.art === 'praesentation', v = doc && doc.vorlagen ? doc.vorlagen[praes ? 'folientext' : 'standard'] : null;
    var g = Math.round(+(v && v.groesse) || (praes ? 24 : 11));
    return g >= 6 && g <= 96 ? g : (praes ? 24 : 11);
  }
  /* Text -> Promise<{ blob, bpx, hpx, bMm }>: bMm = natürliche Breite (Schrift 16 px im Diagramm = Grundschrift des Dokuments) */
  function png(text, doc) {
    doc = doc || LW.zustand.doc;
    return Promise.all([zeichneSvg(text, doc), schriftUrl(), document.fonts && document.fonts.load ? document.fonts.load('16px Inter').catch(function () {}) : null]).then(function (r) {
      return svgZuPng(r[0], r[1]).then(function (bild) { bild.bMm = bild.bCss * 25.4 / 96 * grundGroesse(doc) / 12; return bild; });
    });
  }
  function ordne(m) {
    m = m && typeof m === 'object' ? m : {};
    var text = String(m.text == null ? '' : m.text).slice(0, 20000);
    return { v: 1, art: typeof m.art === 'string' && (m.art === 'eigen' || vorlageVon(m.art)) ? m.art : artAus(text, null), text: text, altAuto: typeof m.altAuto === 'string' ? m.altAuto : null };
  }

  /* ---------- Vorschau im Dialog als Bild (S1, SEC-07) ----------
     Das SVG von Mermaid kommt nie lebendig ins DOM: gemeinsame Positivliste (LW.svgBereinige, 00-kern.js; <style> erlaubt, weil es nur im Bild wirkt),
     dann als <img src="data:image/svg+xml;…">. Darin läuft kein Code und nichts wird nachgeladen. Inter kommt wie im PNG als eingebettete Schrift dazu,
     sonst zeichnete das Bild die Beschriftung in einer Ersatzschrift (Schrift der Seite gilt im Bild nicht). */
  function vorschauBild(svgText, schrift) {
    var sauber = LW.svgBereinige(svgText, { stil: true });
    if (!sauber) return null;
    var d = new DOMParser().parseFromString(sauber, 'image/svg+xml'), svg = d.documentElement;
    var vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(parseFloat);
    var b = vb.length === 4 && vb[2] > 0 ? vb[2] : parseFloat(svg.getAttribute('width')), h = vb.length === 4 && vb[3] > 0 ? vb[3] : parseFloat(svg.getAttribute('height'));
    svg.removeAttribute('style');
    if (b > 0 && h > 0) { svg.setAttribute('width', String(b)); svg.setAttribute('height', String(h)); }
    if (schrift) {   // eigene, feste Regel nach dem Bereinigen (data:font ist in der Positivliste der Stilwerte nicht vorgesehen)
      var st = d.createElementNS('http://www.w3.org/2000/svg', 'style');
      st.textContent = '@font-face{font-family:"Inter";src:url(' + schrift + ') format("woff2");font-weight:100 900;font-style:normal}';
      svg.insertBefore(st, svg.firstChild);
    }
    var img = document.createElement('img');
    img.alt = ''; img.className = 'lw-mm-bild'; img.style.maxWidth = '100%'; img.style.height = 'auto';
    if (b > 0) img.width = Math.round(b);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    return img;
  }

  /* ---------- Kleine Vorschau-Zeichnung (für Vorlagenliste und Material-Fenster), ohne Bibliothek ---------- */
  function mini(v, px, titel) {
    var huelle = document.createElement('div');
    huelle.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + v.icon + '</svg>';   // feste Zeichenfolge aus diesem Modul
    var s = huelle.firstChild, n = Math.max(8, Math.round(+px || 40));
    s.setAttribute('width', String(n)); s.setAttribute('height', String(Math.round(n * 0.7)));
    if (titel) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', titel); } else s.setAttribute('aria-hidden', 'true');
    return s;
  }

  /* ---------- Dialog ---------- */
  function dialog(blockId, start) {
    if (!G.bearbeitenOk('Ein Diagramm aus Text')) return false;
    var doc = LW.zustand.doc, ort = G.merkeOrt(), vorhanden = blockId ? G.finde(blockId) : null;
    if (blockId && (!vorhanden || !vorhanden.block.mermaid)) { ui.toast('Dieses Diagramm gibt es nicht mehr.', 'hinweis'); return false; }
    var neu = !vorhanden, alt0 = vorhanden ? ordne(vorhanden.block.mermaid) : null;
    var vorlage = vorlageVon(alt0 ? alt0.art : start && start.art) || (alt0 ? null : VORLAGEN[0]);
    var gewaehlt = vorlage ? vorlage.id : null;
    var rahmen = vorhanden ? vorhanden.rahmen : G.zielRahmen(ort);
    var altVonHand = vorhanden && !G.altIstAuto(vorhanden.block, vorhanden.block.mermaid) ? vorhanden.block.alt : null;
    var altFolgt = !altVonHand, zu = false, timer = null, lauf = 0, laeuft = false;

    var fText = el('textarea', { class: 'lw-eingabe lw-mm-text', rows: '14', maxlength: '20000', spellcheck: 'false', autocapitalize: 'off', 'aria-label': 'Text des Diagramms', 'data-feld': 'text' });
    fText.value = alt0 ? alt0.text : start && typeof start.text === 'string' ? start.text : vorlage.text;
    var tipp = el('p', { class: 'lw-text-leise lw-mm-tipp', 'data-feld': 'tipp', 'aria-live': 'polite' });
    var fBreite = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '20', max: String(Math.floor(rahmen ? rahmen.b : 300)), step: '5',
      value: vorhanden && +vorhanden.block.b ? String(Math.round(+vorhanden.block.b)) : '', 'aria-label': 'Breite in Millimetern', 'data-feld': 'breite' });
    var fAlt = el('textarea', { class: 'lw-eingabe', rows: '2', maxlength: '400', 'aria-label': 'Alternativtext', 'data-feld': 'alt' });
    if (altVonHand) fAlt.value = altVonHand;
    fAlt.addEventListener('input', function () { altFolgt = !fAlt.value.trim(); });
    var buehne = el('div', { class: 'lw-mm-vorschau lw-hell', role: 'img', 'aria-label': 'Vorschau des Diagramms', 'data-feld': 'vorschau' });
    var stand = el('p', { class: 'lw-text-leise lw-mm-stand', 'aria-live': 'polite', text: 'Die Vorschau wird geladen …' });
    var stelle = el('pre', { class: 'lw-mm-stelle', hidden: '' });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });

    /* Vorlagen links: Auswahlkarten, Pfeiltasten bewegen */
    var karten = [];
    var liste = el('div', { class: 'lw-mm-vorlagen', role: 'group', 'aria-label': 'Vorlage', 'data-feld': 'vorlage' }, VORLAGEN.map(function (v) {
      var k = el('button', { type: 'button', class: 'lw-wahlkarte lw-mm-vorlage', 'aria-pressed': v.id === gewaehlt ? 'true' : 'false', tabindex: v.id === (gewaehlt || VORLAGEN[0].id) ? '0' : '-1', data: { vorlage: v.id } },
        [mini(v, 40), el('span', { text: v.name })]);
      k.addEventListener('click', function () { waehle(v.id); });
      karten.push(k); return k;
    }));
    liste.addEventListener('keydown', function (e) {
      var i = karten.indexOf(document.activeElement); if (i < 0) return;
      var z = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: karten.length - 1 }[e.key];
      if (z == null) return; e.preventDefault(); z = Math.max(0, Math.min(karten.length - 1, z));
      karten.forEach(function (k, j) { k.setAttribute('tabindex', j === z ? '0' : '-1'); });
      karten[z].focus();
    });
    function markiere() {
      karten.forEach(function (k) { var an = k.getAttribute('data-vorlage') === gewaehlt; k.setAttribute('aria-pressed', an ? 'true' : 'false'); });
      var v = vorlageVon(gewaehlt);
      tipp.textContent = v ? v.tipp : 'Eigener Text. Wähle links eine Vorlage, wenn du ein Beispiel sehen willst.';
    }
    function waehle(id) {
      var v = vorlageVon(id); if (!v) return;
      var bisher = vorlageVon(gewaehlt), t = fText.value.trim();
      function setze() {
        gewaehlt = id; fText.value = v.text; markiere(); zeigeVorschau();
        fText.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (!t || (bisher && t === bisher.text.trim()) || VORLAGEN.some(function (x) { return x.text.trim() === t; })) { setze(); return; }
      ui.frage('Text ersetzen?', 'Die Vorlage «' + v.name + '» ersetzt den Text im Feld. Was du geschrieben hast, geht verloren.', 'Ersetzen', 'sperre').then(function (ja) { if (ja && !zu) setze(); });
    }
    function zeigeVorschau() {
      timer = null; if (zu) return;
      var meiner = ++lauf, text = fText.value;
      fehler.hidden = true;
      var artJetzt = artAus(text, gewaehlt);
      if (altFolgt) fAlt.placeholder = text.trim() ? altText(artJetzt, text) : '';
      if (!text.trim()) { buehne.textContent = ''; stelle.hidden = true; stand.textContent = 'Wähle links eine Vorlage oder schreibe den Text des Diagramms ins Feld.'; return; }
      stand.textContent = 'Die Vorschau wird gezeichnet …';
      Promise.all([zeichneSvg(text, doc), schriftUrl()]).then(function (r) {
        if (zu || meiner !== lauf) return;
        buehne.textContent = '';
        var bild = vorschauBild(r[0], r[1]);
        if (bild) buehne.appendChild(bild);
        stand.textContent = bild ? '' : 'Die Vorschau lässt sich nicht zeigen.'; stelle.hidden = true;
      }, function (e) {
        if (zu || meiner !== lauf) return;
        buehne.textContent = '';
        stand.textContent = satzVon(e, 'Die Vorschau lässt sich nicht zeigen');
        var z = e && e.lwZeile ? e.lwZeile : 0, zeile = z ? (text.replace(/\r/g, '').split('\n')[z - 1] || '').trim() : '';
        stelle.textContent = zeile ? 'Zeile ' + z + ':  ' + zeile.slice(0, 160) : '';
        stelle.hidden = !zeile;
      });
    }
    function plane() { clearTimeout(timer); timer = setTimeout(zeigeVorschau, 300); }
    fText.addEventListener('input', plane);

    var inhalt = el('div', { class: 'lw-gf lw-mm' }, [
      el('div', { class: 'lw-mm-links' }, [el('h3', { text: 'Vorlage' }), liste]),
      el('div', { class: 'lw-mm-mitte lw-feldgruppe' }, [
        el('h3', { text: 'Text des Diagramms' }), tipp, fText,
        G.zeile('Breite auf der Seite in mm (leer: automatisch)', fBreite, 'lw-gf-zeile--schmal'),
        G.zeile('Alternativtext für Vorleseprogramme (leer lassen: wird aus dem Text gebildet)', fAlt),
        fehler
      ]),
      el('div', { class: 'lw-mm-rechts' }, [el('h3', { text: 'Vorschau' }), buehne, stand, stelle])
    ]);
    function meldeFehler(t) { fehler.textContent = t; fehler.hidden = false; return false; }
    var knoepfe = [];
    if (!neu) knoepfe.push({ text: 'Diagramm löschen', art: 'ghost', id: 'loeschen', aktion: function () { G.loeschen('Diagramm löschen', blockId); return true; } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    knoepfe.push({ text: neu ? 'Einfügen' : 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
      if (laeuft) return false;
      var text = fText.value;
      if (!text.trim()) return meldeFehler('Schreibe zuerst den Text des Diagramms, oder wähle links eine Vorlage.');
      var wunsch = parseFloat(String(fBreite.value).replace(',', '.'));
      if (fBreite.value.trim() && !(wunsch >= 20)) return meldeFehler('Die Breite muss mindestens 20 mm sein. Lass das Feld leer für die automatische Breite.');
      var art = artAus(text, gewaehlt), alt = altText(art, text), hand = altFolgt ? null : fAlt.value, verkleinert = false;
      laeuft = true;
      return png(text, doc).then(function (bild) {
        function trage(block, r) {
          var v = bild.hpx / bild.bpx, ziel = wunsch >= 20 ? wunsch : bild.bMm, b = G.passeBreite(rahmen || r, ziel, v);
          verkleinert = !(wunsch >= 20) && b < ziel - 0.5;
          block.b = b; block.v = v;
          var daten = ordne({ art: art, text: text });
          G.setzeAlt(block, daten, alt, hand);
          block.mermaid = daten;
        }
        return neu ? G.einfuegen('Diagramm aus Text einfügen', bild.blob, 'diagramm.png', ort, trage) : G.ersetzen('Diagramm aus Text ändern', blockId, bild.blob, 'diagramm.png', trage);
      }).then(function (id) {
        laeuft = false;
        var f = G.finde(id); if (f) E.zeige(f.seite.id, id);
        ui.toast(verkleinert ? 'Das Diagramm ist breiter als der Platz und wurde verkleinert.' : neu ? 'Diagramm eingefügt. Doppelklick darauf: Text ändern.' : 'Diagramm geändert.', verkleinert ? 'hinweis' : 'ok');
        return true;
      }, function (e) {
        laeuft = false;
        meldeFehler(satzVon(e, 'Das Diagramm liess sich nicht ' + (neu ? 'einfügen' : 'ändern')));
        return false;
      });
    } });
    var dlg = ui.dialog({ titel: neu ? 'Diagramm aus Text einfügen' : 'Diagramm aus Text bearbeiten', breite: 1180, klasse: 'lw-dialog--mermaid', eingabe: true, inhalt: inhalt, knoepfe: knoepfe, ohneEnter: true,
      beimSchliessen: function () { zu = true; clearTimeout(timer); } });
    markiere();
    fText.focus();
    lade().then(function () { if (!zu) zeigeVorschau(); }, function (e) {
      if (zu) return;
      stand.textContent = satzVon(e, 'Die Bibliothek für Diagramme aus Text liess sich nicht laden');
      if (e && e.lwFehlt) { buehne.textContent = ''; inhalt.classList.add('ist-ohne-bibliothek'); }
    });
    return dlg;
  }

  /* ---------- Befehle ---------- */
  G.art('mermaid', { name: 'Diagramm aus Text', befehl: 'mermaid.bearbeiten' });
  function vorlageAusArg(a) { return typeof a === 'string' ? vorlageVon(a.replace(/^mermaid-/, '')) : null; }
  LW.befehl('mermaid.einfuegen', { titel: 'Diagramm aus Text einfügen (Flussdiagramm, Mindmap, Zeitplan …)', aktiv: G.aktiv, ausfuehren: function (arg) {
    // arg: Vorlagen-Id ('fluss' oder 'mermaid-fluss'), Block-Id (bearbeiten), { art, text } oder nichts (gewähltes Diagramm bearbeiten, sonst neu)
    var v = vorlageAusArg(arg);
    if (v) return dialog(null, { art: v.id });
    if (arg && typeof arg === 'object') return dialog(null, arg);
    var id = typeof arg === 'string' ? arg : E.festGewaehlt(), f = id ? G.finde(id) : null;
    if (f && f.block.mermaid) return dialog(id);
    return dialog(null, null);
  } });
  LW.befehl('mermaid.bearbeiten', { titel: 'Diagramm aus Text bearbeiten', versteckt: true, aktiv: G.aktiv, ausfuehren: function (arg) {
    var id = typeof arg === 'string' ? arg : E.festGewaehlt(), f = id ? G.finde(id) : null;
    if (!f || !f.block.mermaid) { ui.toast('Wähle zuerst ein Diagramm aus Text: Klicke darauf.', 'hinweis'); return false; }
    return dialog(id);
  } });

  /* Einträge für den Reiter «Diagramme» im Material-Fenster (angemeldet in 84-diagramme.js) */
  var MATERIAL = {
    liste: function () { return VORLAGEN.map(function (v) { return { id: 'mermaid-' + v.id, name: v.name, gruppe: 'Aus Text', woerter: (v.wort + ' ' + v.woerter + ' text mermaid').toLowerCase() }; }); },
    hat: function (id) { return typeof id === 'string' && id.indexOf('mermaid-') === 0 && !!vorlageVon(id.slice(8)); },
    vorschau: function (id, px) { var v = vorlageVon(String(id).replace(/^mermaid-/, '')) || VORLAGEN[0]; return mini(v, px, v.name); },
    einfuegen: function (id) { return !!LW.fuehreAus('mermaid.einfuegen', String(id)); }
  };

  LW.mermaid = {
    VORLAGEN: VORLAGEN, lade: lade, einstellung: einstellung, zeichneSvg: zeichneSvg, png: png, svgZuPng: svgZuPng, altText: altText, artAus: artAus, fehlerSatz: fehlerSatz,
    ordne: ordne, dialog: dialog, material: MATERIAL,
    alle: function (doc) { return G.alle('mermaid', doc); }
  };
})();
