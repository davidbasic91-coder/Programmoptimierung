/* test-block.js (A3): LW.block mit Merkzettel, richtig nach Änderungen und Rückgängig, schnell bei 150 Seiten.
   Aufruf: node material-bau/werkzeug/test-block.js   Lädt 00-kern.js, 06-modell.js, 06b-story.js ohne Browser (Attrappen wie test-story.js). */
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

LW.zustand.modus = 'bearbeiten'; LW.editor.syncAusDom = null;
var doc = { v: 2, id: 'd1', titel: 'T', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {}, seiten: [{ id: 's1', notizen: '', rahmen: [{ id: 'r1', typ: 'text', x: 0, y: 0, b: 50, h: 50, bloecke: [abs('b1', 'Eins')] }] }] };
/* ---- A3: LW.block ---- */
function gross(n) {
  var bl = [], seiten = [], rahmen = [];
  for (var i = 0; i < n; i++) { rahmen.push('rf' + i); seiten.push({ id: 'sf' + i, notizen: '', rahmen: [{ id: 'rf' + i, typ: 'text', story: 'st_h', x: 0, y: 0, b: 160, h: 250 }, { id: 'rx' + i, typ: 'text', x: 0, y: 0, b: 10, h: 10, bloecke: [abs('x' + i, 'frei ' + i)] }] }); }
  for (var k = 0; k < n * 8; k++) bl.push(abs('h' + k, 'Absatz ' + k));
  return { v: 3, id: 'd2', titel: 'G', art: 'dokument', fluss: 'an', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {}, stories: { st_h: { id: 'st_h', art: 'haupt', rahmen: rahmen, bloecke: bl } }, seiten: seiten };
}
var g = gross(150); LW.story.ansichtAnbringen(g); LW.zustand.doc = g;
if (LW.fluss) { /* ohne Browser: alles im ersten Rahmen */ }
var f = LW.block('h5');
pruefe('A3 findet Block der Hauptstory', f && f.block.id === 'h5' && f.rahmen.id === 'rf0' && f.index === 5);
f = LW.block('x77');
pruefe('A3 findet Block eines freien Rahmens', f && f.seite.id === 'sf77' && f.index === 0);
pruefe('A3 unbekannte Id -> null', LW.block('gibtsnicht') === null);
var t0 = Date.now(); for (var i = 0; i < 1000; i++) LW.block('x' + (i % 150)); var ms = Date.now() - t0;
pruefe('A3 1000 Aufrufe bei 150 Seiten unter 200 ms (gemessen ' + ms + ' ms)', ms < 200);
/* Änderung innerhalb von LW.aendern: Seite vorn einfügen, Block verschieben, Rahmen löschen */
LW.aendern('Seite davor', function (d) { d.seiten.unshift({ id: 'sneu', notizen: '', rahmen: [{ id: 'rn', typ: 'text', x: 0, y: 0, b: 10, h: 10, bloecke: [abs('n1', 'neu')] }] }); });
f = LW.block('x77'); pruefe('A3 nach Seite davor: neue Lage', f && f.seite.id === 'sf77' && g.seiten.indexOf(f.seite) === 78);
f = LW.block('n1'); pruefe('A3 neuer Block gefunden', f && f.seite.id === 'sneu');
LW.aendern('Rahmen weg', function (d) { d.seiten[78].rahmen.splice(1, 1); });
pruefe('A3 gelöschter Rahmen -> null', LW.block('x77') === null);
LW.rueckgaengig();
f = LW.block('x77'); pruefe('A3 nach Rückgängig wieder da (neues Objekt aus JSON)', f && f.rahmen === g.seiten[78].rahmen[1]);
LW.zustand.doc = doc; f = LW.block('b1'); pruefe('A3 anderes Dokument', f && f.seite.id === 's1');


console.log(ok + ' Prüfungen bestanden' + (fehler ? ', ' + fehler + ' FEHLER' : ''));
process.exit(fehler ? 1 : 0);
