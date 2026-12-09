/* Test des Modellwegs beim Ziehen von Bausteinen im Lernpfad (F477): H.verschiebeZu aus 59-lp-einfuegen.js.
   Aufruf: node test-lpziehen.js
   Geprüft: vor/nach einem Baustein, in beide Richtungen, gleiche Stelle (kein Schritt), anderer Rahmen (abgelehnt), unbekannte Ids, ein Schritt mit Titel
   «Baustein verschieben», Sperre (nicht bearbeitbar). Der DOM-Teil (Griff, Einfügelinie, Maus) läuft nur im Browser und wird hier nicht geprüft. */
var fs = require('fs'), path = require('path'), vm = require('vm');
var P = path.resolve(__dirname, '..', '..');
var datei = path.join(P, 'src/js/59-lp-einfuegen.js');

var doc, schritte = [], sperre = false;
function rahmenMit(id, ids) { return { id: id, rolle: 'haupt', typ: 'text', bloecke: ids.map(function (i) { return { id: i, typ: 'lp', art: 'paragraph', props: {} }; }) }; }
function neu() {
  doc = { lernpfad: {}, seiten: [
    { id: 's1', rahmen: [rahmenMit('r1', ['a', 'b', 'c', 'd'])] },
    { id: 's2', rahmen: [rahmenMit('r2', ['x'])] }] };
  schritte = [];
}
var LW = {
  zustand: { get doc() { return doc; }, seitenId: 's1', modus: 'bearbeiten', ansicht: 'editor' },
  ui: { el: function () { return {}; }, toast: function () {} },
  editor: { zeige: function () {}, festGewaehlt: function () { return null; }, auswahl: function () { return null; } },
  gesperrt: function () { return sperre ? 'gesperrt' : false; },
  befehle: {}, befehl: function () {}, an: function () {}, melde: function () {},
  block: function (id) {
    for (var i = 0; i < doc.seiten.length; i++) for (var j = 0; j < doc.seiten[i].rahmen.length; j++) {
      var r = doc.seiten[i].rahmen[j];
      for (var k = 0; k < r.bloecke.length; k++) if (r.bloecke[k].id === id) return { block: r.bloecke[k], rahmen: r, seite: doc.seiten[i], index: k };
    }
    return null;
  },
  aendern: function (titel, fn) { schritte.push(titel); fn(doc); return true; },
  seite: function (id) { return doc.seiten.filter(function (s) { return s.id === id; })[0]; }
};
var noop = function () {};
var fenster = { LW: LW, addEventListener: noop, getSelection: function () { return { rangeCount: 0, removeAllRanges: noop, addRange: noop }; } };
var dok = { addEventListener: noop, querySelector: function () { return null; }, querySelectorAll: function () { return []; }, body: { appendChild: noop, classList: { add: noop, remove: noop } }, createRange: function () { return {}; } };
var ctx = vm.createContext({ window: fenster, document: dok, console: console, Math: Math, JSON: JSON, String: String, Array: Array, Object: Object, Error: Error, setTimeout: noop, clearTimeout: noop, Uint8Array: Uint8Array });
vm.runInContext(fs.readFileSync(datei, 'utf8'), ctx, { filename: datei });
var H = LW.lpEinfuegen;

var ok = 0, schlecht = 0;
function gleich(a, b, was) { var x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) { ok++; return; } schlecht++; console.log('FEHLER ' + was + '\n  ist:   ' + x + '\n  soll:  ' + y); }
function ordnung() { return doc.seiten[0].rahmen[0].bloecke.map(function (b) { return b.id; }).join(''); }

neu(); gleich(typeof H.verschiebeZu, 'function', 'verschiebeZu vorhanden');
neu(); gleich([H.verschiebeZu('d', 'a', true), ordnung()], [true, 'dabc'], 'd vor a');
neu(); gleich([H.verschiebeZu('a', 'd', false), ordnung()], [true, 'bcda'], 'a hinter d');
neu(); gleich([H.verschiebeZu('a', 'c', true), ordnung()], [true, 'bacd'], 'a vor c');
neu(); gleich([H.verschiebeZu('d', 'b', false), ordnung()], [true, 'abdc'], 'd hinter b');
neu(); gleich([H.verschiebeZu('b', 'c', true), ordnung(), schritte.length], [false, 'abcd', 0], 'b vor c: gleiche Stelle, kein Schritt');
neu(); gleich([H.verschiebeZu('b', 'a', false), ordnung(), schritte.length], [false, 'abcd', 0], 'b hinter a: gleiche Stelle, kein Schritt');
neu(); gleich([H.verschiebeZu('b', 'b', true), schritte.length], [false, 0], 'auf sich selbst');
neu(); gleich([H.verschiebeZu('a', 'x', true), ordnung(), schritte.length], [false, 'abcd', 0], 'andere Seite: nicht gebaut, abgelehnt');
neu(); gleich([H.verschiebeZu('zz', 'a', true), H.verschiebeZu('a', 'zz', true)], [false, false], 'unbekannte Ids');
neu(); H.verschiebeZu('d', 'a', true); gleich(schritte, ['Baustein verschieben'], 'ein Schritt mit Titel');
neu(); sperre = true; gleich([H.verschiebeZu('d', 'a', true), ordnung(), schritte.length], [false, 'abcd', 0], 'gesperrt: nichts geändert'); sperre = false;
neu(); doc.lernpfad = null; gleich([H.verschiebeZu('d', 'a', true), ordnung()], [false, 'abcd'], 'kein Lernpfad-Dokument');

console.log(ok + ' Prüfungen bestanden, ' + schlecht + ' Fehler');
process.exit(schlecht ? 1 : 0);
