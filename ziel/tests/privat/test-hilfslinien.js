/* test-hilfslinien.js: Test der Hilfslinien und des Rasters (K-10a/c): Daten, Ziele fürs Einrasten, Rückgängig, v2 bleibt, Haken rastQuellen.
   Aufruf: node material-bau/werkzeug/test-hilfslinien.js   (aus dem Ordner Lernwerkzeug-Ueberarbeitung)
   Lädt 00-kern.js, 06-modell.js, 06b-story.js, 13g-hilfslinien.js ohne Browser. Anzeige, Ziehen aus dem Lineal und Einrasten beim Ziehen sind hier NICHT geprüft. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var kontext = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} }, addEventListener: function () {}, getElementById: function () { return null; } },
  navigator: {}, setTimeout: setTimeout, requestAnimationFrame: function () {} };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW;
LW.ui.toast = function () {};
var quellen = [];
var mem = {}; LW.ablage = { gemerkt: function (k, v) { return k in mem ? mem[k] : v; }, merke: function (k, v) { mem[k] = v; } };
LW.objekte = { rastQuellen: quellen };   // Haken aus 13-objekte.js
vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', '13g-hilfslinien.js'), 'utf8'), kontext, { filename: '13g-hilfslinien.js' });
var H = LW.hilfslinien;
function neu() { return LW.migriere({ v: 2, id: 'd', titel: 'T', art: 'praesentation', format: { b: 200, h: 100 }, vorlagen: {},
  seiten: [{ id: 's1', notizen: '', rahmen: [] }, { id: 's2', notizen: '', rahmen: [] }] }); }

var d = neu(); LW.zustand.doc = d; LW.zustand.modus = 'bearbeiten'; LW.zustand.ansicht = 'editor';
var vorher = JSON.stringify(d);
pruefe('Haken: eine Quelle eingetragen', quellen.length === 1);
gleich('ohne Linien: keine Ziele', H.ziele(d.seiten[0], d), { x: [], y: [] });
pruefe('ohne Linien: nichts geschrieben', JSON.stringify(d) === vorher);
pruefe('ohne Linien: v2', !LW.braucheV3(d));

var id1 = H.neu('s1', 'x', 50), id2 = H.neu('s1', 'y', 20.04);
pruefe('neu liefert Id', !!id1 && !!id2);
gleich('Daten', d.seiten[0].hilfslinien.map(function (l) { return [l.achse, l.pos]; }), [['x', 50], ['y', 20]]);
pruefe('andere Seite unberührt', d.seiten[1].hilfslinien === undefined);
pruefe('mit Linien bleibt v2 (braucheV3 unberührt)', !LW.braucheV3(d));
gleich('Ziele', quellen[0](d.seiten[0], d), { x: [50], y: [20] });
pruefe('ausserhalb der Seite abgelehnt', H.neu('s1', 'x', 250) === false && H.neu('s1', 'y', -1) === false && H.neu('s1', 'z', 5) === false);
pruefe('unbekannte Seite abgelehnt', H.neu('nix', 'x', 5) === false);

pruefe('setze', H.setze('s1', id1, 60.26) === true);
gleich('verschoben', H.ziele(d.seiten[0], d).x, [60.3]);
pruefe('setze auf gleichen Wert tut nichts', H.setze('s1', id1, 60.3) === false);
LW.rueckgaengig();
gleich('⌘Z: zurück auf 50', H.ziele(d.seiten[0], d).x, [50]);

pruefe('löschen', H.loesche('s1', id2) === true);
gleich('nach Löschen', H.ziele(d.seiten[0], d).y, []);
LW.rueckgaengig();
gleich('⌘Z holt die Linie zurück', H.ziele(d.seiten[0], d).y, [20]);

/* Raster */
gleich('Rasterabstand Vorgabe', H.rasterAbstand(d), 10);
/* K-10 Entscheid: «Raster anzeigen» und «Am Raster ausrichten» sind getrennt (wie PowerPoint) */
H.setzeRaster(true); H.setzeRasterFang(false);
gleich('Raster nur angezeigt: keine Rasterziele (rastet nicht ein)', H.ziele(d.seiten[0], d).x.filter(function (v) { return v === 10 || v === 200; }), []);
H.setzeRaster(false); H.setzeRasterFang(true);
pruefe('Ausrichten ohne Anzeige: Rasterziele da', H.ziele(d.seiten[0], d).x.indexOf(10) >= 0);
H.setzeRaster(true);
var z = H.ziele(d.seiten[0], d);
pruefe('Raster: x-Ziele enthalten 0, 10, 200', z.x.indexOf(0) >= 0 && z.x.indexOf(10) >= 0 && z.x.indexOf(200) >= 0);
pruefe('Raster: y-Ziele bis Höhe', z.y.indexOf(100) >= 0 && z.y.indexOf(110) < 0);
pruefe('Raster: Hilfslinie 50 ist ohnehin dabei (nur Ziele, keine Duplikat-Pflicht)', z.x.indexOf(50) >= 0);
pruefe('Abstand 5', H.setzeRasterAbstand(5) === true && H.rasterAbstand(LW.zustand.doc) === 5);
pruefe('Abstand 5: mehr Ziele', H.ziele(d.seiten[0], d).x.length > z.x.length);
pruefe('Abstand 0 abgelehnt', H.setzeRasterAbstand(0) === false);
pruefe('Raster-Abstand: Dokument bleibt v2', !LW.braucheV3(LW.zustand.doc));
H.setzeRasterAbstand(10);
pruefe('Vorgabe wieder: Feld entfernt', LW.zustand.doc.raster === undefined);
H.setzeRaster(false); H.setzeRasterFang(false);
H.setzeZeigen(false);
gleich('ausgeblendet: keine Ziele (rastet nichts)', H.ziele(d.seiten[0], d), { x: [], y: [] });
H.setzeZeigen(true);

/* K-10d Grundlinienraster: Anzeige im Gerät, Abstand im Dokument, v2 bleibt */
pruefe('Grundlinie: Vorgabe aus, 12 pt', H.grundlinieAn() === false && H.grundAbstand(LW.zustand.doc) === 12);
H.setzeGrundlinie(true); pruefe('Grundlinie: Anzeige im Gerät, nicht im Dokument', H.grundlinieAn() === true && LW.zustand.doc.grundlinie === undefined);
pruefe('Grundlinie: Abstand 15', H.setzeGrundAbstand(15) === true && LW.zustand.doc.grundlinie.abstand === 15 && H.grundAbstand(LW.zustand.doc) === 15);
pruefe('Grundlinie: Dokument bleibt v2', !LW.braucheV3(LW.zustand.doc));
LW.rueckgaengig(); pruefe('Grundlinie: ⌘Z', LW.zustand.doc.grundlinie === undefined);
pruefe('Grundlinie: Abstand 2 abgelehnt', H.setzeGrundAbstand(2) === false);
pruefe('Grundlinie: Vorgabe wieder: Feld weg', H.setzeGrundAbstand(15) && H.setzeGrundAbstand(12) && LW.zustand.doc.grundlinie === undefined);
H.setzeGrundlinie(false);

/* alle löschen */
pruefe('alle löschen', H.alleLoeschen('s1') === true && LW.zustand.doc.seiten[0].hilfslinien === undefined);
LW.rueckgaengig();
pruefe('⌘Z: beide wieder da', LW.zustand.doc.seiten[0].hilfslinien.length === 2);

/* Überleben von migriere */
var kopie = LW.migriere(JSON.parse(JSON.stringify(LW.zustand.doc)));
pruefe('migriere erhält hilfslinien', kopie.seiten[0].hilfslinien && kopie.seiten[0].hilfslinien.length === 2);

/* Modus */
LW.zustand.modus = 'lernende';
pruefe('nur im Bearbeiten: neu über Befehl nicht aktiv', LW.befehlAktiv ? LW.befehlAktiv('hilfslinie.neu') !== true : true);
console.log('hilfslinien: ' + ok + ' ok, ' + fehler + ' Fehler');
process.exit(fehler ? 1 : 0);
