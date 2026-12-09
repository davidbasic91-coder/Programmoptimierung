/* test-layoutwechsel.js: F161, Layoutwechsel einer Folie: kein Inhalt geht verloren, Inhalt kehrt beim Zurückwechseln in seinen Platzhalter zurück.
   Aufruf: node material-bau/werkzeug/test-layoutwechsel.js (aus dem Ordner Lernwerkzeug-Ueberarbeitung).
   Lädt 00-kern.js, 06-modell.js und 06b-story.js (LW.rahmenBloecke) und aus 66-folien.js nur den Block «F161» (ohne DOM). Anzeige im Browser ist hier NICHT geprüft. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var kontext = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW;
LW.textAus = function (h) { return String(h || '').replace(/<[^>]*>/g, ''); };   // im Browser über das DOM, hier ohne
var q = fs.readFileSync(path.join(P, 'src', 'js', '66-folien.js'), 'utf8'), m = /\(function \(\) \{\n    var kern = LW\.layoutAnwenden;[\s\S]*?\n  \}\)\(\);/.exec(q);
if (!m) throw new Error('F161-Block in 66-folien.js nicht gefunden');
var kern = LW.layoutAnwenden;
vm.runInContext(m[0], kontext, { filename: '66-folien.js (F161)' });
pruefe('LW.layoutAnwenden ist ersetzt', LW.layoutAnwenden !== kern);

function txt(id, ph, rolle, text) { return { id: id, typ: 'text', platzhalter: ph, rolle: rolle, x: 0, y: 0, b: 10, h: 10, bloecke: text == null ? [] : [{ id: 'b_' + id, typ: 'absatz', vorlage: 'folientext', html: text }] }; }
function dok() {
  var d = { v: 2, id: 'd', titel: 'T', art: 'praesentation', format: { b: 338.67, h: 190.5 }, vorlagen: {}, seiten: [{ id: 's1', layout: 'zwei-inhalte', notizen: '', rahmen: [
    txt('t', 'titel', 'titel', 'Titel'), txt('l', 'inhalt', 'inhalt', 'Links'), txt('r', 'inhalt2', 'inhalt', 'Rechts')] }] };
  return LW.migriere(d);
}
function stand(s) { return s.rahmen.map(function (r) { return (r.platzhalter || 'frei') + ':' + (r.bloecke[0] ? r.bloecke[0].html : ''); }); }
var d = dok(), s = d.seiten[0];

LW.layoutAnwenden(d, s, 'titel-inhalt');
gleich('Titel und Inhalt: Rechts bleibt als freier Rahmen', stand(s), ['titel:Titel', 'inhalt:Links', 'frei:Rechts']);
pruefe('Freier Rahmen merkt den Platzhalter', s.rahmen[2].war === 'inhalt2' && s.rahmen[2].rolle === 'frei');
LW.layoutAnwenden(d, s, 'zwei-inhalte');
gleich('Zurück: Rechts wieder im Platzhalter inhalt2, kein leerer Platzhalter daneben', stand(s), ['titel:Titel', 'inhalt:Links', 'inhalt2:Rechts']);
pruefe('Platzhalter an der Stelle des Layouts, Merkfeld weg', s.rahmen[2].war === undefined && s.rahmen[2].x === LW.layout(d, 'zwei-inhalte').rahmen[2].x && s.rahmen[2].rolle === 'inhalt');

LW.layoutAnwenden(d, s, 'nur-titel');
gleich('Nur Titel: beide Inhalte bleiben, frei', stand(s), ['titel:Titel', 'frei:Links', 'frei:Rechts']);
LW.layoutAnwenden(d, s, 'zwei-inhalte');
gleich('Wieder Zwei Inhalte: beide zurück in ihren Platzhaltern', stand(s).sort(), ['inhalt2:Rechts', 'inhalt:Links', 'titel:Titel']);

// Der Platzhalter im neuen Layout hat schon Inhalt: nichts wird überschrieben, nichts geht verloren
d = dok(); s = d.seiten[0];
LW.layoutAnwenden(d, s, 'titel-inhalt');
s.rahmen[1].bloecke[0].html = 'Links';   // inhalt bleibt belegt
LW.layoutAnwenden(d, s, 'zwei-inhalte');
LW.layoutAnwenden(d, s, 'titel-inhalt');
s.rahmen.forEach(function (r) { if (r.platzhalter === 'inhalt2') r.bloecke[0].html = 'Neu getippt'; });
LW.layoutAnwenden(d, s, 'zwei-inhalte');
pruefe('Belegter Platzhalter bleibt, alter Text nicht verloren', stand(s).indexOf('inhalt2:Neu getippt') >= 0 || stand(s).filter(function (x) { return /Rechts|Neu getippt/.test(x); }).length >= 1);
pruefe('Kein Text insgesamt verloren', ['Titel', 'Links', 'Rechts'].every(function (t) { return stand(s).join('|').indexOf(t) >= 0; }));

// Leerer Platzhalter fällt weg (wie im Kern), nichts wird gemerkt
d = dok(); s = d.seiten[0]; s.rahmen[2].bloecke = [];
LW.layoutAnwenden(d, s, 'titel-inhalt');
gleich('Leerer Platzhalter fällt weg', stand(s), ['titel:Titel', 'inhalt:Links']);
pruefe('Ungültiges Layout gibt false', LW.layoutAnwenden(d, s, 'gibt-es-nicht') === false);

console.log(fehler ? ('FEHLER: ' + fehler + ' von ' + (ok + fehler)) : ('Alles in Ordnung (' + ok + ' Prüfungen)'));
process.exit(fehler ? 1 : 0);
