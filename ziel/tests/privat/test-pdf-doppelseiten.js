/* test-pdf-doppelseiten.js: NF-04 / M2-F – Aufteilung der Seiten auf PDF-Blätter für «Als Doppelseiten speichern» (PDF.doppelPlan),
   Befehl export.pdf-doppelseiten (gesperrt ohne Bogen). LW.boegen/LW.bogenAktiv kommen aus 11b-bogen.js (Mitarbeiter 1, M1-5); hier als
   Ersatz mit derselben Regel (Kommentar in 11b). Aufruf: node material-bau/werkzeug/test-pdf-doppelseiten.js
   NICHT geprüft: das fertige PDF (nur im Browser, siehe STAND.md). */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var befehle = {};
var LW = { ui: { el: function () { return {}; } }, editor: {}, befehl: function (id, def) { befehle[id] = def; }, funktionEcht: function () {}, dateiname: function (n) { return n; }, zustand: {} };
var ctx = { window: null, console: console, LW: LW, Promise: Promise, Map: Map, Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer, DataView: DataView,
  TextEncoder: TextEncoder, TextDecoder: TextDecoder, setTimeout: setTimeout, clearTimeout: clearTimeout, Buffer: Buffer, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, String: String };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(P, 'src/js/40-export-pdf.js'), 'utf8'), ctx, { filename: '40-export-pdf.js' });
var PDF = LW.pdf, MM = 72 / 25.4;

/* Ersatz für 11b-bogen.js (gleiche Regel) */
LW.bogenAktiv = function (doc) { return doc && doc.art === 'dokument' && doc.bogen && doc.bogen.an ? { an: true, erste: doc.bogen.erste || 'rechts', bundsteg: doc.bogen.bundsteg || 0 } : null; };
LW.boegen = function (doc) {
  var s = doc.seiten, b = LW.bogenAktiv(doc), aus = [], i = 0;
  function e(k, l) { return { seite: s[k].id, index: k, lage: l }; }
  if (!b) return s.map(function (x, k) { return [e(k, null)]; });
  if (b.erste === 'rechts' && s.length) { aus.push([e(0, 'rechts')]); i = 1; }
  for (; i < s.length; i += 2) { var p = [e(i, 'links')]; if (i + 1 < s.length) p.push(e(i + 1, 'rechts')); aus.push(p); }
  return aus;
};
function dok(n, bogen) { var d = { art: 'dokument', seiten: [] }; for (var i = 0; i < n; i++) d.seiten.push({ id: 's' + i }); if (bogen) d.bogen = bogen; return d; }
function runde(plan) { return plan.map(function (b) { return { teile: b.teile.map(function (t) { return [t.index, t.lage, Math.round(t.x * 100) / 100]; }), breite: Math.round(b.breite * 100) / 100 }; }); }
var A4 = 210 * MM, steg = 0,   // Entscheid David: im PDF kein Bundsteg, auch wenn er gesetzt ist
    r2 = function (v) { return Math.round(v * 100) / 100; };

// 1. Erste rechts, 5 Seiten, Bundsteg 5 mm
gleich('erste rechts: Blätter', runde(PDF.doppelPlan(dok(5, { an: true, erste: 'rechts', bundsteg: 5 }), [A4, A4, A4, A4, A4])), [
  { teile: [[0, 'rechts', 0]], breite: r2(A4) },
  { teile: [[1, 'links', 0], [2, 'rechts', r2(A4 + steg)]], breite: r2(2 * A4 + steg) },
  { teile: [[3, 'links', 0], [4, 'rechts', r2(A4 + steg)]], breite: r2(2 * A4 + steg) }]);
// 2. Erste links, 3 Seiten: letzte linke allein, ohne Bundsteg
gleich('erste links: letzte Seite allein', runde(PDF.doppelPlan(dok(3, { an: true, erste: 'links', bundsteg: 0 }), [A4, A4, A4])), [
  { teile: [[0, 'links', 0], [1, 'rechts', r2(A4)]], breite: r2(2 * A4) },
  { teile: [[2, 'links', 0]], breite: r2(A4) }]);
// 3. Verschiedene Breiten (Abschnitt quer): rechte Seite beginnt nach der linken Breite + Bundsteg
var Q = 297 * MM;
gleich('quer links', runde(PDF.doppelPlan(dok(2, { an: true, erste: 'links', bundsteg: 5 }), [Q, A4])), [{ teile: [[0, 'links', 0], [1, 'rechts', r2(Q + steg)]], breite: r2(Q + steg + A4) }]);
// 4. Ohne Bogen: je Seite ein Blatt
gleich('ohne Bogen je Seite ein Blatt', runde(PDF.doppelPlan(dok(2), [A4, A4])).map(function (b) { return b.teile.length; }), [1, 1]);
// 5. Befehl
pruefe('Befehl registriert', !!befehle['export.pdf-doppelseiten']);
LW.zustand.doc = dok(2);
pruefe('ohne Bogen gesperrt mit Grund', typeof befehle['export.pdf-doppelseiten'].aktiv() === 'string');
LW.zustand.doc = dok(2, { an: true, erste: 'rechts', bundsteg: 0 });
pruefe('mit Bogen aktiv', befehle['export.pdf-doppelseiten'].aktiv() === true);
LW.zustand.doc = null;
pruefe('ohne Dokument gesperrt', typeof befehle['export.pdf-doppelseiten'].aktiv() === 'string');
var rej = PDF.doppelseiten(dok(2));
rej.then(function () { pruefe('ohne Bogen: Fehler', false); fertig(); }, function (e) { pruefe('ohne Bogen: deutscher Fehler', /keine Doppelseiten/.test(e.message)); fertig(); });
function fertig() { console.log(fehler ? 'FEHLER: ' + fehler + ' von ' + (ok + fehler) : 'test-pdf-doppelseiten: alle ' + ok + ' Prüfungen ok'); process.exit(fehler ? 1 : 0); }
