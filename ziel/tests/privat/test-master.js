/* test-master.js: Test der Muster (K-09a, K-09b): Kette, Basis, Zyklus, Überschreiben, Lösen, Zurücksetzen, Nachführen, braucheV3.
   Aufruf: node material-bau/werkzeug/test-master.js (aus dem Ordner Lernwerkzeug-Ueberarbeitung). Anzeige im Browser ist hier NICHT geprüft. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var kontext = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '67b-muster.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
// K-09-Rest: LW.seitenZaehlung steht in 11-seiten.js (braucht sonst das DOM): nur diese Funktion aus der Datei holen
(function () { var q = fs.readFileSync(path.join(P, 'src', 'js', '11-seiten.js'), 'utf8'), m = /  LW\.seitenZaehlung = function[\s\S]*?\n  \};\n/.exec(q); if (!m) throw new Error('LW.seitenZaehlung in 11-seiten.js nicht gefunden'); vm.runInContext('(function(){var LW=window.LW;' + m[0] + '})();', kontext, { filename: '11-seiten.js (Auszug)' }); })();
var LW = kontext.LW, M = LW.muster;
LW.ui.toast = function () {};
function el(id, x) { return { id: id, typ: 'form', rolle: 'frei', x: x || 0, y: 0, b: 10, h: 10, farbe: '#111111' }; }
function ids(l) { return l.map(function (r) { return r.id; }); }
function neuDok() {
  return { v: 2, id: 'd', titel: 'T', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {},
    master: { hintergrund: null, elemente: [el('m1', 1)] },
    seiten: [{ id: 's1', notizen: '', rahmen: [] }, { id: 's2', notizen: '', rahmen: [] }, { id: 's3', notizen: '', rahmen: [] }] };
}
var d = LW.migriere(neuDok());
pruefe('ohne Muster: v2', LW.braucheV3(d) === false);
gleich('Kette Standard', M.musterVon(d, d.seiten[0]), ['standard']);
var b = M.neu(d, 'B'), c = M.neu(d, 'C', b);
d.muster[b].elemente.push(el('b1', 2)); d.muster[c].elemente.push(el('c1', 3)); d.muster[b].hintergrund = '#EEEEEE';
pruefe('mit Muster: v3', LW.braucheV3(d) === true);
gleich('Kette C', M.kette(d, c), ['standard', b, c]);
d.seiten[1].muster = c;
gleich('Elemente Seite 2 (Basis zuerst)', ids(M.musterElemente(d, d.seiten[1])), ['m1', 'b1', 'c1']);
gleich('Elemente Seite 1 unverändert', ids(M.musterElemente(d, d.seiten[0])), ['m1']);
gleich('Hintergrund aus Basis', M.hintergrundWert(d, d.seiten[1]), '#EEEEEE');
pruefe('LW.hintergrund über Muster', LW.hintergrund(d, d.seiten[1]) === '#EEEEEE');
pruefe('LW.hintergrund ohne Muster weiss', LW.hintergrund(d, d.seiten[0]) === '#FFFFFF');
d.seiten[2].ohneMaster = true;
gleich('ohneMaster leer', M.musterElemente(d, d.seiten[2]), []);
var thrown = false; try { M.basisSetzen(d, b, c); } catch (e) { thrown = true; } pruefe('Zyklus abgelehnt', thrown);
d.muster[b].basis = c; pruefe('Zyklus in Daten: Kette endlich', M.kette(d, c).length <= 3); d.muster[b].basis = 'standard';
var k = M.ueberschreiben(d, d.seiten[1], 'b1');
pruefe('Kopie vorn', d.seiten[1].rahmen[0] === k && k.vonMuster === 'b1' && Array.isArray(k.eigen) && !k.eigen.length);
gleich('Original entfällt auf der Seite', ids(M.musterElemente(d, d.seiten[1])), ['m1', 'c1']);
k.x = 50; gleich('verfolge findet x', M.verfolge(d, ['s2'], { trocken: true }), ['s2']); M.verfolge(d, ['s2']);
gleich('eigen = x', k.eigen, ['x']);
d.muster[b].elemente[0].farbe = '#FF0000';
M.nachfuehren(d);
pruefe('Farbe folgt', k.farbe === '#FF0000'); pruefe('Lage bleibt', k.x === 50);
M.loesen(d, d.seiten[1], k.id); d.muster[b].elemente[0].farbe = '#00FF00'; M.nachfuehren(d);
pruefe('gelöst folgt nicht', k.farbe === '#FF0000');
gleich('gelöst: Original bleibt weg', ids(M.musterElemente(d, d.seiten[1])), ['m1', 'c1']);
M.zuruecksetzen(d, d.seiten[1], k.id);
pruefe('zurückgesetzt: Lage und Farbe wie Muster', k.x === 2 && k.farbe === '#00FF00' && !k.geloest && !k.eigen.length);
d.muster[b].elemente.push({ id: 't1', typ: 'text', rolle: 'frei', x: 0, y: 0, b: 10, h: 10, bloecke: [{ id: 'bl1', typ: 'absatz', vorlage: 'standard', html: 'Hallo' }] });
var kt = M.ueberschreiben(d, d.seiten[1], 't1');
pruefe('Blockid neu', kt.bloecke[0].id !== 'bl1');
gleich('keine Abweichung durch Ids', M.verfolge(d, ['s2'], { trocken: true }), []);
kt.bloecke[0].html = 'Anders'; M.verfolge(d, ['s2']); gleich('Text eigen', kt.eigen, ['bloecke']);
d.muster[b].elemente = d.muster[b].elemente.filter(function (r) { return r.id !== 't1'; }); M.nachfuehren(d);
pruefe('Kopie ohne Original gewöhnlich', !kt.vonMuster);
M.loeschen(d, c); pruefe('Seite fällt auf Basis zurück', d.seiten[1].muster === b);
M.loeschen(d, b); pruefe('Seite ohne Muster', d.seiten[1].muster === undefined && d.muster === undefined);
pruefe('Kopie von gelöschtem Muster gewöhnlich', !k.vonMuster);
var d2 = LW.migriere(neuDok()); d2.seiten[0].rahmen.push({ id: 'x', typ: 'form', vonMuster: 'm1', x: 0, y: 0, b: 1, h: 1 }); pruefe('vonMuster: v3', LW.braucheV3(d2) === true);
var d3 = LW.migriere(neuDok()); var m3 = M.neu(d3, 'X'); d3.muster[m3].elemente.push({ id: 'i', typ: 'bild', x: 10, y: 10, b: 20, h: 20, medienId: 'med_1' });
pruefe('medienIds zählt Muster', LW.medienIds(d3).indexOf('med_1') >= 0);
LW.formatSetzen(d3, 420, 594); pruefe('Format skaliert Muster', d3.muster[m3].elemente[0].x === 20 && d3.muster[m3].elemente[0].b === 40);
var d4 = LW.migriere(neuDok()); d4.seiten.push({ id: 'ms1', notizen: '', rahmen: [], musterSeite: 'standard' }, { id: 'ms2', notizen: '', rahmen: [], musterSeite: 'x' });
var z1 = LW.seitenZaehlung(d4, 's2'), z2 = LW.seitenZaehlung(d4, 'ms2');
gleich('Zählung echte Seite (Musterseiten nicht mitgezählt)', [z1.n, z1.nr, z1.muster, z1.mn], [3, 2, false, 2]);
gleich('Zählung Musterseite', [z2.n, z2.nr, z2.muster, z2.mnr], [3, 0, true, 2]);
console.log((fehler ? 'FEHLER ' + fehler + ', ' : '') + ok + ' Prüfungen ok' + (fehler ? '' : ', 0 Fehler'));
process.exit(fehler ? 1 : 0);
