/* test-papierformat.js: Test A9 «Papierformat» (Dokument A4/A3/A2, hoch/quer), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-papierformat.js
   Geprüft: LW.PAPIERE, LW.papierAktuell, LW.papierGrund (Sperrgründe), LW.papierSetzen (Format, Haupttextrahmen, Abschnitt quer, freie Bilder, ein Rückgängig-Schritt),
   Befehl 'seite.format', Präsentation unverändert. Der Dialog ist hier NICHT geprüft (nur im Browser). */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }

var kontext = { console: { log: console.log, warn: function () {}, error: function () {} }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {},
  setTimeout: function () { return 0; }, clearTimeout: function () {} };
kontext.window = kontext;
vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '07-dossier.js', '07b-abschnitte.js', '66-folien.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW;
LW.ui.toast = function () {};
LW.zustand.modus = 'bearbeiten';
LW.editor = LW.editor || {};
LW.editor.syncAusDom = function () {};

function dok(extra) {
  var d = { v: 2, id: 'd', titel: 'T', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 25, r: 20, u: 25, l: 20 }, vorlagen: {}, seiten: [
    { id: 's0', rahmen: [{ id: 'h0', typ: 'text', rolle: 'haupt', x: 20, y: 25, b: 170, h: 247, bloecke: [{ id: 'b0', typ: 'absatz', vorlage: 'standard', html: 'x' }] },
      { id: 'bi', typ: 'bild', x: 20, y: 30, b: 50, h: 25 }] }] };
  Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
  return d;
}
function setze(d, p, a) { LW.zustand.doc = d; return LW.papierSetzen(p, a); }

pruefe('LW.PAPIERE da', Array.isArray(LW.PAPIERE) && LW.PAPIERE.length === 3);
pruefe('Befehl seite.format da', !!LW.befehle['seite.format']);
pruefe('Befehl heisst Papierformat', !!LW.befehle['seite.format'] && LW.befehle['seite.format'].titel === 'Papierformat');
pruefe('papierSetzen da', typeof LW.papierSetzen === 'function');
if (typeof LW.papierSetzen !== 'function' || !LW.PAPIERE || !LW.papierGrund) { console.log(ok + ' Prüfungen bestanden, ' + fehler + ' Fehler (Rest übersprungen)'); process.exit(1); }

/* Sperrgründe */
gleich('Dokument frei', LW.papierGrund(dok()), true);
gleich('Lernpfad', LW.papierGrund(dok({ lernpfad: {} })), 'Im Lernpfad-Dossier bleibt das Format A4.');
pruefe('HTML-Dossier gesperrt mit Text', typeof LW.papierGrund({ art: 'htmldossier' }) === 'string' && /HTML-Dossier/.test(LW.papierGrund({ art: 'htmldossier' })));
pruefe('Präsentation gesperrt mit Text', /Folienformat/.test(LW.papierGrund({ art: 'praesentation' })));
gleich('aktuell A4 hoch', LW.papierAktuell(dok()), { papier: 'A4', ausrichtung: 'hoch' });
gleich('aktuell A3 quer', LW.papierAktuell(dok({ format: { b: 420, h: 297 } })), { papier: 'A3', ausrichtung: 'quer' });
gleich('aktuell eigenes', LW.papierAktuell(dok({ format: { b: 200, h: 300 } })).papier, null);

/* A3 hoch */
var d = dok();
var r = setze(d, 'A3', 'hoch');
pruefe('A3 hoch: gemeldet', r === true);
gleich('A3 hoch: Format', d.format, { b: 297, h: 420 });
var h = d.seiten[0].rahmen[0];
gleich('A3 hoch: Haupttext', [h.x, h.y, h.b, h.h], [20, 25, 297 - 40, 420 - 50]);
var bi = d.seiten[0].rahmen[1];
pruefe('A3: Bild behält Seitenverhältnis', Math.abs(bi.b / bi.h - 2) < 0.01);
gleich('A3: Seitenformat je Seite', LW.formatJeSeite(d), [{ b: 297, h: 420 }]);

/* A2 quer */
setze(d, 'A2', 'quer');
gleich('A2 quer: Format', d.format, { b: 594, h: 420 });
h = d.seiten[0].rahmen[0];
gleich('A2 quer: Haupttext', [h.b, h.h], [594 - 40, 420 - 50]);
pruefe('A2 quer: Bild behält Seitenverhältnis', Math.abs(d.seiten[0].rahmen[1].b / d.seiten[0].rahmen[1].h - 2) < 0.01);

/* Abschnitt quer bei A3 hoch */
var d2 = dok({ format: { b: 297, h: 420 }, stories: { st: { id: 'st', art: 'text', rahmen: [], bloecke: [] } }, seiten: [] });
for (var n = 0; n < 2; n++) {
  var bl = { id: 'q' + n, typ: 'absatz', vorlage: 'standard', html: 'q' }; if (n === 1) bl.abschnitt = { ausrichtung: 'quer' };
  d2.seiten.push({ id: 'q' + n, rahmen: [{ id: 'qr' + n, typ: 'text', rolle: 'haupt', story: 'st', bloecke: [bl] }] });
  d2.stories.st.rahmen.push('qr' + n); d2.stories.st.bloecke.push(bl);
}
d2.fluss = 'an';
gleich('A3: Seite 2 im Abschnitt quer', LW.formatJeSeite(d2), [{ b: 297, h: 420 }, { b: 420, h: 297 }]);

/* Rückgängig: ein Schritt */
var dz = dok(); LW.zustand.doc = dz;
setze(dz, 'A2', 'quer');
gleich('A2 quer gesetzt', LW.zustand.doc.format, { b: 594, h: 420 });
LW.rueckgaengig();
gleich('Rückgängig: ein Schritt stellt A4 her', LW.zustand.doc.format, { b: 210, h: 297 });
h = LW.zustand.doc.seiten[0].rahmen[0];
gleich('Rückgängig: Haupttext wie vorher', [h.b, h.h], [170, 247]);

/* Gleiches Format: nichts */
var dg = dok();
pruefe('A4 hoch auf A4 hoch: false', setze(dg, 'A4', 'hoch') === false);
pruefe('Unbekanntes Papier: false', setze(dg, 'A5', 'hoch') === false && dg.format.b === 210);

/* Gesperrte Dokumente bleiben unberührt */
var dl = dok({ lernpfad: {} });
pruefe('Lernpfad: nichts geändert', setze(dl, 'A3', 'hoch') === false && dl.format.b === 210);

/* Präsentation: unverändert (Folienformat) */
var dp = { v: 2, id: 'p', titel: 'P', art: 'praesentation', format: { b: 338.67, h: 190.5 }, vorlagen: {}, seiten: [] };
pruefe('Präsentation: papierSetzen verweigert', setze(dp, 'A3', 'quer') === false && dp.format.b === 338.67);
pruefe('Befehl folien.format bleibt', !!LW.befehle['folien.format']);
LW.zustand.doc = dp;
pruefe('seite.format bei Präsentation gesperrt (Text)', typeof LW.befehle['seite.format'].aktiv() === 'string');
LW.zustand.doc = dok();
pruefe('seite.format bei Dokument aktiv', LW.befehle['seite.format'].aktiv() === true);

console.log(ok + ' Prüfungen bestanden, ' + fehler + ' Fehler');
process.exit(fehler ? 1 : 0);
