/* test-verlauf.js (A1): Wiederholen nach Rückgängig mit noch nicht übernommenem Tippen.
   Aufruf: node material-bau/werkzeug/test-verlauf.js   Lädt 00-kern.js, 06-modell.js, 06b-story.js ohne Browser (Attrappen wie test-story.js). */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
var kontext = { console: { log: console.log, warn: function () {}, error: function () {} }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW; LW.ui.toast = function () {}; LW.textAus = function (h) { return String(h || '').replace(/<[^>]*>/g, ''); };
function abs(id, t) { return { id: id, typ: 'absatz', vorlage: 'standard', html: t }; }

/* ---- A1: Rückgängig, während noch Tippen auf die Übernahme wartet ---- */
var doc = { v: 2, id: 'd1', titel: 'T', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {},
  seiten: [{ id: 's1', notizen: '', rahmen: [{ id: 'r1', typ: 'text', x: 0, y: 0, b: 50, h: 50, bloecke: [abs('b1', 'Eins')] }] }] };
LW.zustand.doc = doc; LW.zustand.modus = 'bearbeiten';
var wartet = null;   // Attrappe des Editors: getippter Text, der erst bei syncAusDom ins Modell kommt
LW.editor.syncAusDom = function () { if (!wartet) return false; var t = wartet; wartet = null; return LW.aendern('Tippen', function (d) { d.seiten[0].rahmen[0].bloecke[0].html = t; }, { ausSync: true, tippen: true }); };
LW.aendern('Fett', function (d) { d.seiten[0].rahmen[0].bloecke[0].html = '<b>Eins</b>'; });
wartet = '<b>Eins</b> zwei';                       // getippt, noch nicht übernommen (400 ms nicht abgelaufen)
LW.rueckgaengig();                                 // nimmt das Tippen zurück
pruefe('A1 Rückgängig nimmt das wartende Tippen zurück', doc.seiten[0].rahmen[0].bloecke[0].html === '<b>Eins</b>');
var w = LW.wiederholen();
pruefe('A1 Wiederholen bringt das Tippen zurück (vorher: «Nichts zu wiederholen»)', w !== false && doc.seiten[0].rahmen[0].bloecke[0].html === '<b>Eins</b> zwei');
LW.rueckgaengig(); LW.rueckgaengig();
pruefe('A1 zweimal Rückgängig bis vor «Fett»', doc.seiten[0].rahmen[0].bloecke[0].html === 'Eins');
pruefe('A1 zwei Schritte zum Wiederholen', LW.verlaufListe().schritte.length === 2 && LW.verlaufListe().stand === 0);
LW.editor.syncAusDom = null;


console.log(ok + ' Prüfungen bestanden' + (fehler ? ', ' + fehler + ' FEHLER' : ''));
process.exit(fehler ? 1 : 0);
