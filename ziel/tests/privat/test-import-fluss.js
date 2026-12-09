/* test-import-fluss.js: HTML-Import mit Textfluss (X-04a, Paket M1-1): H.verteilen meldet, welche Seiten die Vorseite fortsetzen; H.fertigstellen bildet die Hauptstory
   und setzt Seitenumbrüche nur vor jedem Abschnitt (nicht vor Folgeseiten eines langen Abschnitts); MIT_FLUSS = false lässt alles wie früher.
   Aufruf: node material-bau/werkzeug/test-import-fluss.js   (aus dem Projektordner)
   Ohne Browser: Das Messen im DOM wird durch eine Attrappe ersetzt (eine Seite fasst 3 Blöcke). Echtes Messen, Fluss und Rückgängig sind hier NICHT geprüft, nur im Browser. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }

function elAttrappe() {
  var e = { style: {}, children: [], setAttribute: function () {}, appendChild: function (c) { e.children.push(c); return c; }, removeChild: function () {}, remove: function () {}, textContent: '' };
  return e;
}
var kontext = { console: { log: console.log, warn: function () {}, error: function () {} }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, Promise: Promise,
  document: { createElement: elAttrappe, head: { appendChild: function () {} }, body: elAttrappe() }, navigator: {}, setTimeout: function () { return 0; }, clearTimeout: function () {} };
kontext.window = kontext;
vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '06c-kaskade.js', '10d-fluss.js', '48-import-html.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f });
});
var LW = kontext.LW, H = LW.importHtml;
LW.vorlagenCss = function () { return ''; };
LW.dossier = { vergiss: function () {} };
/* Attrappe: Eine Seite fasst 3 Blöcke; darüber «läuft sie über» */
LW.editor = { rendereSeite: function (seite) {
  var n = seite.rahmen[0].bloecke.length, r = { scrollHeight: n * 10, clientHeight: 30 };
  return { querySelector: function () { return r; } };
} };

function abs(id) { return { id: id, typ: 'absatz', vorlage: 'standard', html: id }; }
function dok() {
  function seite(id, bl) { return { id: id, notizen: '', layout: 'text', rahmen: [{ id: 'r' + id, typ: 'text', rolle: 'haupt', platzhalter: null, x: 25, y: 20, b: 160, h: 250, bloecke: bl.map(abs) }] }; }
  return LW.migriere({ v: 2, id: 'dI', titel: 'T', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {},
    seiten: [seite('a', ['a1', 'a2']), seite('b', ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7']), seite('c', ['c1'])] });
}

pruefe('Schalter MIT_FLUSS ist an', H.MIT_FLUSS === true);
pruefe('verteilen, fertigstellen vorhanden', typeof H.verteilen === 'function' && typeof H.fertigstellen === 'function');

var d = dok(); LW.zustand.doc = d;
H.verteilen(d).then(function (v) {
  gleich('verteilen: 5 Seiten (2 | 3+3+1 | 1)', d.seiten.map(function (s) { return s.rahmen[0].bloecke.length; }), [2, 3, 3, 1, 1]);
  gleich('verteilen: voll = Seiten, deren Rest auf der nächsten steht', Object.keys(v.voll).sort(), [d.seiten[1].id, d.seiten[2].id].sort());
  pruefe('verteilen: zuVoll leer', v.zuVoll.length === 0);

  /* mit Fluss */
  var d1 = JSON.parse(JSON.stringify(d)); d1 = LW.migriere(d1); LW.zustand.doc = d1;
  var vv = {}; Object.keys(v.voll).forEach(function (k) { vv[k] = true; });
  pruefe('fertigstellen: true', H.fertigstellen(d1, v) === true);
  var hs = LW.story.hauptstory(d1);
  pruefe('fertigstellen: Hauptstory mit 5 Rahmen, 10 Blöcken', !!hs && hs.rahmen.length === 5 && hs.bloecke.length === 10);
  pruefe('fertigstellen: doc.fluss an', d1.fluss === 'an');
  function bruch(id) { var b = hs.bloecke.filter(function (x) { return x.id === id; })[0]; return !!(b.umbruch && b.umbruch.seiteVorher); }
  pruefe('Abschnittsanfang (B) hat Seitenumbruch', bruch('b1'));
  pruefe('Abschnittsanfang (C) hat Seitenumbruch', bruch('c1'));
  pruefe('Folgeseiten eines langen Abschnitts: kein Seitenumbruch', !bruch('b4') && !bruch('b7'));
  pruefe('erster Block des Dokuments: kein Umbruch', !bruch('a1'));

  /* ohne die Fortsetzungs-Angabe (alter Aufruf): jede Seite bricht */
  var d2 = LW.migriere(JSON.parse(JSON.stringify(d))); LW.zustand.doc = d2;
  H.fertigstellen(d2);
  var hs2 = LW.story.hauptstory(d2);
  pruefe('ohne voll: Seitenumbruch vor jeder Seite (altes Verhalten von hauptstoryBilden)', hs2.bloecke.filter(function (b) { return b.umbruch && b.umbruch.seiteVorher; }).length === 4);

  /* Schalter aus: wie früher, keine Story */
  var d3 = LW.migriere(JSON.parse(JSON.stringify(d))); LW.zustand.doc = d3;
  H.MIT_FLUSS = false;
  pruefe('MIT_FLUSS aus: fertigstellen false', H.fertigstellen(d3, v) === false);
  pruefe('MIT_FLUSS aus: keine Story, Blöcke bleiben auf den Seiten', !d3.stories && d3.seiten[1].rahmen[0].bloecke.length === 3);
  H.MIT_FLUSS = true;

  /* Fehler im Fluss: kein Absturz, Text bleibt */
  var d4 = LW.migriere(JSON.parse(JSON.stringify(d))); d4.art = 'praesentation';
  pruefe('Fehler in hauptstoryBilden: false, kein Wurf', H.fertigstellen(d4, v) === false && !d4.stories);

  console.log(ok + ' Prüfungen bestanden' + (fehler ? ', ' + fehler + ' FEHLER' : ''));
  process.exit(fehler ? 1 : 0);
}).catch(function (e) { console.log('FEHLER: ' + (e && e.stack || e)); process.exit(1); });
