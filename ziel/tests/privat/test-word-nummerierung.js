/* test-word-nummerierung.js: Runde 7, M2-E Teil 1 (EX-NF01) – Word-Export: Listen mit Definition (doc.nummerierungen) als numbering.xml.
   Geprüft (reine Funktionen in LW.docxExport.intern, ohne Browser und ohne echte docx-Datei): Format -> numFmt/lvlText, mm -> Twips,
   Zeichen -> Zahl, Ebenen einer Definition (start, Einzug, Punktzeichen), Planung der Instanzen (fortlaufend über Zwischentext, Ebenen-Reset,
   Neubeginn = neue Instanz, Ebenen-Variante bei abweichender Zahl), Zusammenspiel mit der Zählung des Werkzeugs (LW.listenZeichen),
   und: ohne doc.nummerierungen entstehen dieselben numbering-Einträge wie vorher (festgehaltene Werte aus Stand f421c48).
   Aufruf: node material-bau/werkzeug/test-word-nummerierung.js   (aus dem Ordner des Lernwerkzeugs) */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..'), fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }

var k = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, Promise: Promise, Map: Map,
  Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer, DataView: DataView, TextEncoder: TextEncoder, TextDecoder: TextDecoder, Buffer: Buffer, String: String, setTimeout: setTimeout,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {} };
k.window = k; k.self = k; k.globalThis = k; vm.createContext(k);
['00-kern.js', '06-modell.js', '06b-story.js', '12c-nummerierung.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), k, { filename: f }); });
var LW = k.LW;
LW.ui = LW.ui || { el: function () { return {}; } }; LW.editor = LW.editor || {};
['befehl', 'funktionEcht'].forEach(function (n) { if (!LW[n]) LW[n] = function () {}; });
if (!LW.dateiname) LW.dateiname = function (n) { return n; };
vm.runInContext(fs.readFileSync(path.join(P, 'src/js/45-export-word.js'), 'utf8'), k, { filename: '45-export-word.js' });
var I = LW.docxExport.intern;
['listenZuordnung', 'defFormat', 'defWert', 'defEbenen', 'defSchritt'].forEach(function (n) { pruefe(n + ' ist in intern', typeof I[n] === 'function'); });
if (typeof I.defSchritt !== 'function') { console.log(ok + ' bestanden, ' + fehler + ' Fehler'); process.exit(1); }

/* Stand-in für die docx-Bibliothek: nur die Namen, die die Planung braucht */
var D = { AlignmentType: { LEFT: 'left' }, LevelFormat: { BULLET: 'bullet', DECIMAL: 'decimal', LOWER_LETTER: 'lowerLetter', UPPER_LETTER: 'upperLetter', LOWER_ROMAN: 'lowerRoman', UPPER_ROMAN: 'upperRoman' } };
function klon(x) { return JSON.parse(JSON.stringify(x)); }

/* ---------- 1. Format -> numFmt / lvlText ---------- */
gleich('Formate', ['1.', '1)', 'a)', 'a.', 'A.', 'i.', 'I.'].map(function (f) { return I.defFormat(f); }),
  [{ fmt: 'DECIMAL', schluss: '.' }, { fmt: 'DECIMAL', schluss: ')' }, { fmt: 'LOWER_LETTER', schluss: ')' }, { fmt: 'LOWER_LETTER', schluss: '.' }, { fmt: 'UPPER_LETTER', schluss: '.' }, { fmt: 'LOWER_ROMAN', schluss: '.' }, { fmt: 'UPPER_ROMAN', schluss: '.' }]);
gleich('unbekanntes Format -> 1.', I.defFormat('x'), { fmt: 'DECIMAL', schluss: '.' });

/* ---------- 2. Zeichen -> Zahl (Umkehr von LW.nummerierungFormat) ---------- */
var alle = ['1.', '1)', 'a)', 'a.', 'A.', 'i.', 'I.'], umkehr = true;
alle.forEach(function (f) { [1, 2, 3, 4, 9, 14, 26, 27, 52, 99, 1994].forEach(function (n) {
  var z = LW.nummerierungFormat(n, f);
  if (/^[iI]/.test(f) && n > 1000 && n !== 1994) return;
  if (I.defWert(z, f) !== n) { umkehr = false; console.log('   Umkehr ' + f + ' ' + n + ' -> ' + z + ' -> ' + I.defWert(z, f)); }
}); });
pruefe('defWert kehrt LW.nummerierungFormat um (' + alle.length + ' Formate)', umkehr);
gleich('defWert unlesbar', [I.defWert('', '1.'), I.defWert('x)', '1)'), I.defWert('1.', 'a.'), I.defWert('b.', 'i.')], [null, null, null, null]);

/* ---------- 3. Ebenen einer Definition: Einzug mm -> Twips, Zeichen, start ---------- */
var DEF = { id: 'g', name: 'Gliederung', ebenen: [
  { art: 'nummer', format: '1.', start: 1, einzug: 0, haengend: 6 },
  { art: 'nummer', format: 'a)', start: 3, einzug: 6, haengend: 6 },
  { art: 'punkt', zeichen: '–', start: 1, einzug: 12, haengend: 5 },
  { art: 'nummer', format: 'I.', start: 1, einzug: 17.5, haengend: 8 }] };
var eb = I.defEbenen(D, DEF, null, null, null);
gleich('4 Ebenen, level 0..3', eb.map(function (l) { return l.level; }), [0, 1, 2, 3]);
gleich('Formate je Ebene', eb.map(function (l) { return l.format; }), ['decimal', 'lowerLetter', 'bullet', 'upperRoman']);
gleich('lvlText je Ebene (%n + Schluss, Punkt = Zeichen)', eb.map(function (l) { return l.text; }), ['%1.', '%2)', '–', '%4.']);
gleich('start (nur Nummern)', eb.map(function (l) { return l.start; }), [1, 3, undefined, 1]);
gleich('left = (einzug+haengend) mm in Twips', eb.map(function (l) { return l.style.paragraph.indent.left; }), [340, 680, 964, 1446]);
gleich('hanging = haengend mm in Twips', eb.map(function (l) { return l.style.paragraph.indent.hanging; }), [340, 340, 283, 454]);
gleich('starts überschreibt start', I.defEbenen(D, DEF, null, null, [5, 7, 1, 2]).map(function (l) { return l.start; }), [5, 7, undefined, 2]);
gleich('Stil: Fett nur bei Nummern', I.defEbenen(D, DEF, { nummerFett: true }, null, null).map(function (l) { return !!(l.style.run && l.style.run.bold); }), [true, true, false, true]);

/* ---------- 4. Planung der Instanzen (reine Schritte) ---------- */
function plan(schritte) {   // schritte: [ebene, neu, soll]
  var st = {}, aus = [], neue = [];
  schritte.forEach(function (s) { var r = I.defSchritt(st, DEF, s[0], s[1], s[2]); aus.push(r.ref.replace('lw-def-g', 'G') + '/' + r.instance + '/' + r.level); if (r.neueRef) neue.push(r.neueRef.ref.replace('lw-def-g', 'G') + ':' + r.neueRef.starts.join(',')); });
  return { aus: aus, neue: neue };
}
var p1 = plan([[0, false, 1], [0, false, 2], [1, false, 3], [1, false, 4], [0, false, 3], [1, false, 3]]);
gleich('fortlaufend, Ebenen-Reset: eine Instanz, eine Konfiguration', [p1.aus, p1.neue], [['G/0/0', 'G/0/0', 'G/0/1', 'G/0/1', 'G/0/0', 'G/0/1'], ['G:1,3,1,1']]);
var p2 = plan([[0, false, 1], [0, false, 2], [0, true, 1], [0, false, 2]]);
gleich('Neubeginn -> neue Instanz derselben Definition', [p2.aus, p2.neue], [['G/0/0', 'G/0/0', 'G/1/0', 'G/1/0'], ['G:1,3,1,1']]);
var p3 = plan([[0, true, 1], [0, false, 2]]);
gleich('Neubeginn ganz am Anfang braucht keine zweite Instanz', p3.aus, ['G/0/0', 'G/0/0']);
var p4 = plan([[0, false, 1], [1, false, 3], [1, true, 3], [1, false, 4], [0, false, 2]]);
gleich('Neubeginn auf Ebene 1; danach läuft Ebene 0 im Werkzeug weiter (2) -> Variante mit start 2', [p4.aus, p4.neue], [['G/0/0', 'G/0/1', 'G/1/1', 'G/1/1', 'G-s2_3_1_1/0/0'], ['G:1,3,1,1', 'G-s2_3_1_1:2,3,1,1']]);
var p5 = plan([[0, false, 1], [0, false, 5]]);
gleich('Zahl weicht ab (Werkzeug zählt anders) -> Variante, nicht falsche Zahl', [p5.aus, p5.neue], [['G/0/0', 'G-s5_3_1_1/0/0'], ['G:1,3,1,1', 'G-s5_3_1_1:5,3,1,1']]);
var p6 = plan([[0, false, 1], [2, false, null], [0, false, 2]]);
gleich('Punkt-Ebene dazwischen: Zählung geht weiter, kein Neubeginn', p6.aus, ['G/0/0', 'G/0/2', 'G/0/0']);
var p7 = plan([[0, false, 1], [0, false, 5], [0, false, 6], [0, true, 1], [0, false, 5]]);
gleich('zweite Instanz der Variante wird durchnummeriert', p7.aus, ['G/0/0', 'G-s5_3_1_1/0/0', 'G-s5_3_1_1/0/0', 'G/1/0', 'G-s5_3_1_1/1/0']);

/* ---------- 5. Mit dem Werkzeug: Zeichen in Word = Zeichen im Werkzeug (listenZuordnung, mehrere Rahmen, Zwischentext) ---------- */
var n = 0;
function ab(ebene, extra) { n++; var l = { art: 'nummer', ebene: ebene, def: 'g' }; if (extra) Object.keys(extra).forEach(function (x) { l[x] = extra[x]; }); return { id: 'b' + n, typ: 'absatz', vorlage: 'standard', html: 'x', liste: l }; }
function tx() { n++; return { id: 'b' + n, typ: 'absatz', vorlage: 'standard', html: 'x', liste: null }; }
var doc = { nummerierungen: { g: klon(DEF) }, seiten: [] };
doc.nummerierungen.g.ebenen[1].start = 1;   // Ebene 1: a)
var r1 = [ab(0), ab(1), ab(1), tx(), ab(0), ab(2), ab(1)];
var r2 = [ab(0), ab(1, { neu: true }), ab(1), ab(0, { neu: true }), ab(1), ab(3)];
doc.seiten = [{ id: 's1', rahmen: [{ id: 'r1', bloecke: r1 }] }, { id: 's2', rahmen: [{ id: 'r2', bloecke: r2 }] }];
function wordZeichen(DOC, rahmenListe) {   // Word-Zeichen aus den Plan-Ergebnissen nachrechnen: (ref, instance) -> Zähler je Ebene
  var numbering = { n: 0, konfig: [], liste: null, doc: DOC }, aus = [], zaehl = {}, cfg = {};
  rahmenListe.forEach(function (bl) {
    var z = I.listenZuordnung(D, bl, numbering);
    numbering.konfig.forEach(function (c) { cfg[c.reference] = c.levels; });
    z.forEach(function (e, i) {
      if (!e) { aus.push(''); return; }
      var key = e.ref + '#' + e.instance, lv = cfg[e.ref][e.level], c = zaehl[key] || (zaehl[key] = []);
      if (lv.format === 'bullet') { aus.push(lv.text); for (var j = e.level + 1; j < 9; j++) c[j] = undefined; return; }
      c[e.level] = c[e.level] === undefined ? lv.start : c[e.level] + 1;
      for (var m = e.level + 1; m < 9; m++) c[m] = undefined;
      var fm = { decimal: '1', lowerLetter: 'a', upperLetter: 'A', lowerRoman: 'i', upperRoman: 'I' }[lv.format];
      aus.push(LW.nummerierungFormat(c[e.level], fm + lv.text.slice(-1)));
    });
  });
  return { zeichen: aus, numbering: numbering };
}
var soll = [];
LW.nummerierungLeeren();
doc.seiten.forEach(function (s) { s.rahmen.forEach(function (r) { var e = r.bloecke.map(function (b) { return { liste: b.liste, id: b.id }; }); r.bloecke.forEach(function (b, i) { soll.push(b.liste ? LW.listenZeichen(e, i, doc) : ''); }); }); });
var w = wordZeichen(doc, [r1, r2]);
gleich('Zeichen in Word = Zeichen im Werkzeug (13 Absätze, 2 Rahmen, Zwischentext, Neubeginn, Punkt-Ebene)', w.zeichen, soll);
console.log('   Werkzeug: ' + soll.join(' '));
console.log('   Konfigurationen: ' + w.numbering.konfig.map(function (c) { return c.reference; }).join(', '));
pruefe('nur Absätze mit def landen in lw-def-*', w.numbering.konfig.every(function (c) { return /^lw-def-g/.test(c.reference); }) && w.numbering.n === 0);
(function () { var num = { n: 0, konfig: [], doc: doc }, inst = {}; I.listenZuordnung(D, r2, num).forEach(function (e) { inst[e.ref + '#' + e.instance] = 1; });
  pruefe('Rahmen 2 (zwei Neubeginne): 2 Instanzen (Neubeginn ohne vorherigen Zähler braucht keine)', Object.keys(inst).length === 2); })();

/* Kopie: Blöcke mit anderen Objekten (Ids bleiben) -> Zeichen werden über b.id gefunden */
LW.nummerierungLeeren();
var kopie = klon(doc);
var wk = wordZeichen(kopie, [kopie.seiten[0].rahmen[0].bloecke, kopie.seiten[1].rahmen[0].bloecke]);
gleich('auf einer Kopie des Dokuments dieselben Zeichen', wk.zeichen, soll);

/* ---------- 6. Regression: ohne doc.nummerierungen dieselben numbering-Einträge wie vorher (Stand f421c48) ---------- */
function li(art, e) { return { id: 'x' + (++n), typ: 'absatz', vorlage: 'standard', html: 'x', liste: { art: art, ebene: e } }; }
var alt = [li('nummer', 0), li('nummer', 0), li('nummer', 1), li('punkt', 0), li('nummer', 0), tx(), li('nummer', 0), li('nummer', 0), li('nummer', 2), li('nummer', 0)];
var nb = { n: 0, konfig: [], liste: null, doc: { seiten: [] } };
var za = I.listenZuordnung(D, alt, nb);
gleich('ohne def: Zuordnung (ref, level), kein instance', za, [
  { ref: 'lw-nr-1', level: 0 }, { ref: 'lw-nr-1', level: 0 }, { ref: 'lw-nr-1', level: 1 }, { ref: 'lw-punkt', level: 0 }, { ref: 'lw-nr-2', level: 0 },
  null, { ref: 'lw-nr-3', level: 0 }, { ref: 'lw-nr-3', level: 0 }, { ref: 'lw-nr-3', level: 2 }, { ref: 'lw-nr-3', level: 0 }]);
gleich('ohne def: Konfigurationen in Reihenfolge', nb.konfig.map(function (c) { return c.reference; }), ['lw-nr-1', 'lw-punkt', 'lw-nr-2', 'lw-nr-3']);
gleich('ohne def: Ebenen wie vorher (decimal/lowerLetter, %1. %2) %3. %4., Einzug 567*(e+1)/360)', nb.konfig[0].levels.map(function (l) { return [l.format, l.text, l.style.paragraph.indent.left, l.style.paragraph.indent.hanging]; }),
  [['decimal', '%1.', 567, 360], ['lowerLetter', '%2)', 1134, 360], ['decimal', '%3.', 1701, 360], ['decimal', '%4.', 2268, 360]]);
pruefe('ohne def: kein defs-Zustand', !nb.defs);
/* Definition fehlt im Dokument (def verweist ins Leere) -> bisherige Liste */
var nb2 = { n: 0, konfig: [], liste: null, doc: { nummerierungen: {}, seiten: [] } };
var z2 = I.listenZuordnung(D, [{ id: 'q1', typ: 'absatz', html: 'x', liste: { art: 'nummer', ebene: 0, def: 'weg' } }], nb2);
gleich('def ohne Definition: bisheriges Verhalten', [z2, nb2.konfig.map(function (c) { return c.reference; })], [[{ ref: 'lw-nr-1', level: 0 }], ['lw-nr-1']]);

console.log(ok + ' Prüfungen bestanden, ' + fehler + ' Fehler');
process.exit(fehler ? 1 : 0);
