/* test-paket-kaskade.js: Vorlagenpakete mit Zeichenvorlagen und eigener Basis (NX-02, Vertrag 3 Fassung 2; Paket M1-1), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-paket-kaskade.js   (aus dem Projektordner)
   Geprüft: VP.aufDoc (Zeichenvorlage anlegen/überschreiben, abgeleitete Formate erben von der Basis, unmögliche Basis, alte Pakete wie bisher), VP.pruefe, VP.plan,
   das Paket «frei-arbeitsblatt» der erzeugten Daten, Rückgängig-Tauglichkeit (aufDoc ändert nur doc). Die Anzeige im Editor ist hier NICHT geprüft, nur im Browser. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }

var warnungen = [];
var kontext = { console: { log: console.log, warn: function (t) { warnungen.push(String(t)); }, error: function () {} }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, Promise: Promise,
  document: { createElement: function () { return { content: { textContent: '' }, style: {} }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: function () { return 0; }, clearTimeout: function () {} };
kontext.window = kontext;
vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06c-kaskade.js', '68c-vorlagenpakete-daten.js', '68b-vorlagenpakete.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f });
});
var LW = kontext.LW, VP = LW.vorlagenpakete;
LW.SCHRIFTEN = ['Inter', 'Century Gothic', 'Source Serif 4', 'TeX Gyre Adventor', 'Zilla Slab', 'Atkinson Hyperlegible', 'Poppins', 'Barlow Condensed', 'IBM Plex Mono'];
LW.saeubern = function (h) { return String(h); };   // Attrappe: die echte braucht ein DOM

var FARBEN = { hintergrund: '#FFFFFF', text: '#111111', ueberschrift: '#123A63', akzent: '#2F80C1', flaeche: '#EEF4FA', linie: '#D4DEE9' };
function paket(vorlagen, extra) {
  var p = { id: 'test-k', name: 'Test Kaskade', stamm: 'frei', herkunft: 'kontrast', zusatz: 'eigenes Design', fuer: 'dokument', beschreibung: 'x', farben: FARBEN, schrift: 'Source Serif 4', schriftTitel: null,
    raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: vorlagen, stil: {} };
  Object.keys(extra || {}).forEach(function (k) { p[k] = extra[k]; });
  return p;
}
function doc() { return LW.neuesDokument('T', 'dokument'); }

/* ---------- Alt: Paket ohne die neuen Felder ---------- */
var alt = paket({ standard: { name: 'Standard', groesse: 11 }, aufgabe: { name: 'Aufgabe', groesse: 12, fett: true, farbe: '@ueberschrift' } });
var d0 = doc(); VP.aufDoc(d0, alt, {});
pruefe('alt: Basis von «standard» ist null', d0.vorlagen.standard.basis === null);
pruefe('alt: neue Vorlage «aufgabe» hat alle Kernfelder und Basis null', d0.vorlagen.aufgabe.basis === null && d0.vorlagen.aufgabe.schrift === 'Source Serif 4' && d0.vorlagen.aufgabe.groesse === 12 && d0.vorlagen.aufgabe.zeilenhoehe !== undefined);
pruefe('alt: keine Zeichenvorlage dazugekommen', Object.keys(d0.vorlagen).every(function (k) { return d0.vorlagen[k].art !== 'zeichen'; }));
pruefe('alt: VP.pruefe ohne Meldung', VP.pruefe(alt).length === 0);

/* ---------- Neu: Zeichenvorlage und abgeleitetes Format ---------- */
var neu = paket({
  standard: { name: 'Standard', groesse: 11 },
  aufgabe: { name: 'Aufgabe', groesse: 12, fett: true, farbe: '@ueberschrift', zeilenhoehe: 1.4, davor: 10, danach: 4 },
  'aufgabe-tipp': { name: 'Aufgabe mit Tipp', basis: 'aufgabe', kursiv: true, davor: 2 },
  'z-betont': { name: 'Betont', art: 'zeichen', fett: true, farbe: '@akzent' },
  'z-marker': { name: 'Marker', art: 'zeichen', basis: 'z-betont', kursiv: true }
}, { vertrag: 2 });
pruefe('neu: VP.pruefe ohne Meldung', VP.pruefe(neu).length === 0);
var pl = VP.plan(doc(), neu, {});
gleich('plan: Zeichenvorlagen genannt (neu)', pl.zeichenNeu, ['Betont', 'Marker']);
pruefe('plan: eine abgeleitete Zeichen-/Absatzvorlage je Basis gezählt (2)', pl.abgeleitet === 2);
pruefe('plan: Zeichenvorlagen stehen nicht unter «neu»', pl.neu.indexOf('Betont') < 0 && pl.neu.indexOf('Aufgabe mit Tipp') >= 0);

var d1 = doc();
var vorher = JSON.stringify(d1.vorlagen.standard);
VP.aufDoc(d1, neu, {});
var vs = d1.vorlagen;
pruefe('neu: Zeichenvorlage «z-betont» angelegt, art zeichen', vs['z-betont'] && vs['z-betont'].art === 'zeichen' && vs['z-betont'].name === 'Betont' && vs['z-betont'].fest === false);
pruefe('neu: Zeichenvorlage trägt nur ihre Felder (fett, farbe als Hex)', vs['z-betont'].fett === true && vs['z-betont'].farbe === '#2F80C1' && vs['z-betont'].groesse === undefined && vs['z-betont'].zeilenhoehe === undefined);
pruefe('neu: «z-marker» hat Basis «z-betont»', vs['z-marker'].basis === 'z-betont' && vs['z-marker'].art === 'zeichen');
var wm = LW.vorlageWerte(d1, 'z-marker');
pruefe('neu: «z-marker» erbt fett und Farbe, setzt kursiv', wm.fett === true && wm.farbe === '#2F80C1' && wm.kursiv === true);
pruefe('neu: «aufgabe-tipp» hat Basis «aufgabe»', vs['aufgabe-tipp'].basis === 'aufgabe' && vs['aufgabe-tipp'].art === 'absatz');
pruefe('neu: «aufgabe-tipp» trägt nur die genannten Felder', vs['aufgabe-tipp'].kursiv === true && vs['aufgabe-tipp'].davor === 2 && vs['aufgabe-tipp'].schrift === undefined && vs['aufgabe-tipp'].groesse === undefined && vs['aufgabe-tipp'].farbe === undefined && vs['aufgabe-tipp'].fett === undefined && vs['aufgabe-tipp'].ebene === undefined);
var wt = LW.vorlageWerte(d1, 'aufgabe-tipp');
pruefe('neu: «aufgabe-tipp» erbt Schrift, Grösse, fett, Farbe von «aufgabe»', wt.schrift === 'Source Serif 4' && wt.groesse === 12 && wt.fett === true && wt.farbe === '#123A63' && wt.kursiv === true && wt.davor === 2 && wt.danach === 4);
pruefe('neu: Basis von «aufgabe» (ohne basis im Paket) bleibt null', vs.aufgabe.basis === null);
pruefe('neu: Zeichenvorlagen sind in LW.zeichenvorlagen(doc)', LW.zeichenvorlagen(d1)['z-betont'].farbe === '#2F80C1' && !!LW.zeichenvorlagen(d1)['z-hervorgehoben']);
var css = LW.vorlagenCss(d1, '.w');
pruefe('neu: CSS enthält die Zeichenvorlage', /\[data-zv="z-betont"\]\{[^}]*color:#2F80C1/i.test(css) || /data-zv="z-betont"/.test(css));
pruefe('neu: CSS «aufgabe-tipp» erbt Schriftgrösse 12pt von der Basis', /data-vorlage="aufgabe-tipp"\][^{]*\{[^}]*font-size:calc\(12pt/.test(css) && /data-vorlage="aufgabe-tipp"\][^{]*\{[^}]*font-weight:700[^}]*font-style:italic/.test(css));
pruefe('neu: designFarben nennt keine Farbe für «aufgabe-tipp»', d1.designFarben && d1.designFarben['aufgabe-tipp'] === undefined && d1.designFarben.aufgabe === '#123A63');
pruefe('neu: Folge von «aufgabe-tipp» ist es selbst', vs['aufgabe-tipp'].folge === 'aufgabe-tipp');
pruefe('neu: doc.vorlagenpaket gesetzt', d1.vorlagenpaket && d1.vorlagenpaket.id === 'test-k');
pruefe('neu: «standard» weiter ohne Basis', vs.standard.basis === null && vorher !== JSON.stringify(vs.standard));

/* Zweimal anwenden: gleiches Ergebnis (idempotent), nichts verdoppelt */
var d1b = JSON.parse(JSON.stringify(d1)); VP.aufDoc(d1b, neu, {});
gleich('zweimal anwenden: Vorlagen gleich', d1b.vorlagen, d1.vorlagen);

/* Gleichnamige Zeichenvorlage im Dokument wird überschrieben (eingebaute Id), eine Absatzvorlage gleicher Id nie umgebaut */
var d2 = doc(); d2.vorlagen['z-betont'] = { id: 'z-betont', name: 'Alt', art: 'zeichen', fett: true, kursiv: true, schrift: 'Inter', fest: false };
d2.vorlagen['aufgabe-tipp'] = { id: 'aufgabe-tipp', name: 'Meine', art: 'absatz', schrift: 'Inter', groesse: 9, fett: false, kursiv: false, farbe: '#000000', zeilenhoehe: 1.2, davor: 0, danach: 0, ebene: 0, fest: false, basis: 'standard' };
var plD2 = VP.plan(d2, neu, {});
gleich('plan: überschriebene Zeichenvorlage', plD2.zeichenUeberschrieben, ['Alt']);
VP.aufDoc(d2, neu, {});
pruefe('überschreiben: Felder des Pakets gelten, fremde Zeichenfelder fallen weg', d2.vorlagen['z-betont'].name === 'Betont' && d2.vorlagen['z-betont'].kursiv === undefined && d2.vorlagen['z-betont'].schrift === undefined && d2.vorlagen['z-betont'].farbe === '#2F80C1');
var d3 = doc(); d3.vorlagen['z-marker'] = { id: 'z-marker', name: 'Ich bin ein Absatz', art: 'absatz', schrift: 'Inter', groesse: 9, fett: false, kursiv: false, farbe: '#000000', zeilenhoehe: 1.2, davor: 0, danach: 0, ebene: 0, fest: false, basis: null };
var plD3 = VP.plan(d3, neu, {});
VP.aufDoc(d3, neu, {});
pruefe('Absatzvorlage gleicher Id wird nicht zur Zeichenvorlage', d3.vorlagen['z-marker'].art === 'absatz' && d3.vorlagen['z-marker'].name === 'Ich bin ein Absatz');
pruefe('plan: gleiche Id einer Absatzvorlage wird nicht als überschrieben gemeldet', plD3.zeichenUeberschrieben.length === 0 && plD3.zeichenNeu.length === 1 && plD3.zeichenNeu.indexOf('Marker') < 0);

/* Basis auf eine Vorlage, die schon im Dokument steht (nicht im Paket) */
var imDoc = paket({ 'hinweis-gross': { name: 'Hinweis gross', basis: 'hinweis', groesse: 14 } }, { vertrag: 2 });
var d4 = doc(); VP.aufDoc(d4, imDoc, {});
pruefe('Basis aus dem Dokument: gesetzt und erbt Farbe/Schrift', d4.vorlagen['hinweis-gross'].basis === 'hinweis' && LW.vorlageWerte(d4, 'hinweis-gross').groesse === 14 && LW.vorlageWerte(d4, 'hinweis-gross').schrift === LW.vorlageWerte(d4, 'hinweis').schrift);
pruefe('Basis aus dem Dokument: Schrift des Pakets kommt über die Basis «hinweis» (Schritt 2)', LW.vorlageWerte(d4, 'hinweis-gross').schrift === 'Source Serif 4');

/* Unmögliche Basis: fehlt, Zyklus, andere Art */
warnungen.length = 0;
var kaputt = paket({ a: { name: 'A', basis: 'gibt-es-nicht', groesse: 9 }, b: { name: 'B', basis: 'c' }, c: { name: 'C', basis: 'b' }, 'z-x': { name: 'ZX', art: 'zeichen', basis: 'standard', fett: true } }, { vertrag: 2 });
var meld = VP.pruefe(kaputt);
pruefe('pruefe: fehlende Basis gemeldet', meld.some(function (s) { return /«a».*Basis «gibt-es-nicht»/.test(s); }));
pruefe('pruefe: Zyklus gemeldet', meld.some(function (s) { return /Kreis/.test(s); }));
pruefe('pruefe: andere Art gemeldet', meld.some(function (s) { return /«z-x».*andere Art/.test(s); }));
var d5 = doc(); VP.aufDoc(d5, kaputt, {});
pruefe('unmögliche Basis: Basis null, Felder aus dem Standard aufgefüllt (a)', d5.vorlagen.a.basis === null && d5.vorlagen.a.groesse === 9 && d5.vorlagen.a.schrift === 'Source Serif 4' && d5.vorlagen.a.zeilenhoehe !== undefined && d5.vorlagen.a.farbe);
pruefe('unmögliche Basis: Zyklus bricht, eine der beiden hat keine Basis', (d5.vorlagen.b.basis === null) !== (d5.vorlagen.c.basis === null) || (d5.vorlagen.b.basis === null && d5.vorlagen.c.basis === null));
pruefe('unmögliche Basis: kein Zyklus im Ergebnis (vorlageWerte endet)', !!LW.vorlageWerte(d5, 'b') && !!LW.vorlageWerte(d5, 'c'));
pruefe('unmögliche Basis (andere Art): Zeichenvorlage ohne Basis', d5.vorlagen['z-x'].basis === null && d5.vorlagen['z-x'].fett === true);
pruefe('unmögliche Basis: Warnung geschrieben (nicht still)', warnungen.length >= 2);
pruefe('pruefe: art ungültig', VP.pruefe(paket({ q: { name: 'Q', art: 'tabelle' } }, { vertrag: 2 })).some(function (s) { return /art ist/.test(s); }));
pruefe('pruefe: unbekanntes Zeichenfeld', VP.pruefe(paket({ 'z-y': { name: 'Y', art: 'zeichen', groesse: 12, zeilenhoehe: 1.5 } }, { vertrag: 2 })).some(function (s) { return /zeilenhoehe/.test(s); }));
pruefe('pruefe: ohne «vertrag: 2» bei neuen Feldern', VP.pruefe(paket({ 'z-y': { name: 'Y', art: 'zeichen', fett: true } })).some(function (s) { return /vertrag: 2/.test(s); }));
pruefe('pruefe: eingebaute Zeichenvorlage als Basis erlaubt', VP.pruefe(paket({ 'z-y': { name: 'Y', art: 'zeichen', basis: 'z-betont', kursiv: true } }, { vertrag: 2 })).length === 0);
var d6 = doc(); VP.aufDoc(d6, paket({ 'z-y': { name: 'Y', art: 'zeichen', basis: 'z-betont', kursiv: true } }, { vertrag: 2 }), {});
pruefe('eingebaute Zeichenvorlage als Basis: wird ins Dokument gelegt, Basis gesetzt', d6.vorlagen['z-betont'] && d6.vorlagen['z-y'].basis === 'z-betont' && LW.vorlageWerte(d6, 'z-y').fett === true);

/* ---------- Erzeugte Daten ---------- */
var alle = VP.liste();
pruefe('Daten: Pakete vorhanden', alle.length >= 50);
var ohneMeldung = alle.every(function (p) { var f = VP.pruefe(p).filter(function (s) { return !/Schrift «/.test(s); }); if (f.length) console.log(p.id, f); return f.length === 0; });
pruefe('Daten: kein Paket hat Meldungen von VP.pruefe (ausser Schriftliste der Attrappe)', ohneMeldung);
var mit = alle.filter(function (p) { return +p.vertrag >= 2; });
pruefe('Daten: mindestens ein Paket mit vertrag 2', mit.length >= 1);
var ab = VP.finde('frei-arbeitsblatt');
pruefe('Daten: «frei-arbeitsblatt» hat Zeichenvorlage «Betont» und eine abgeleitete Vorlage', !!ab && ab.vorlagen['z-betont'] && ab.vorlagen['z-betont'].art === 'zeichen' && ab.vorlagen['z-betont'].name === 'Betont' && Object.keys(ab.vorlagen).some(function (k) { return ab.vorlagen[k].basis; }));
var oh = alle.filter(function (p) { return !(+p.vertrag >= 2); });
pruefe('Daten: Pakete ohne vertrag 2 haben weder art noch basis', oh.every(function (p) { return Object.keys(p.vorlagen).every(function (k) { return p.vorlagen[k].art === undefined && p.vorlagen[k].basis === undefined; }); }));
var dA = LW.neuesDokument('A', 'dokument'); VP.aufDoc(dA, ab, { raender: true });
var abgel = Object.keys(ab.vorlagen).filter(function (k) { return ab.vorlagen[k].basis && ab.vorlagen[k].art !== 'zeichen'; })[0];
pruefe('Daten: Anwenden von «frei-arbeitsblatt»: Zeichenvorlage da, abgeleitete Vorlage erbt', dA.vorlagen['z-betont'].art === 'zeichen' && dA.vorlagen[abgel].basis === ab.vorlagen[abgel].basis && LW.vorlageWerte(dA, abgel).groesse === LW.vorlageWerte(dA, ab.vorlagen[abgel].basis).groesse);
/* Alle Pakete anwenden: wirft nie, kein Zyklus, vorlageWerte liefert für jede Vorlage einen Wert */
var allesGut = true;
alle.forEach(function (p) {
  var dd = LW.neuesDokument('X', p.fuer);
  try { VP.aufDoc(dd, p, { raender: true }); Object.keys(dd.vorlagen).forEach(function (k) { if (!LW.vorlageWerte(dd, k)) allesGut = false; }); } catch (e) { allesGut = false; console.log(p.id, e.stack.split('\n').slice(0, 4).join(' | ')); }
});
pruefe('Alle Pakete lassen sich anwenden', allesGut);

console.log(ok + ' Prüfungen bestanden' + (fehler ? ', ' + fehler + ' FEHLER' : ''));
process.exit(fehler ? 1 : 0);
