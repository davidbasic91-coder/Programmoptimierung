/* test-abschnitte.js: Test von Abschnitten und Kopf-/Fusszeile je Abschnitt (K-13a, K-13b), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-abschnitte.js   (aus dem Ordner Lernwerkzeug-Ueberarbeitung)
   Geprüft (auch K-13c Ränder, K-13d Format hoch/quer): LW.abschnitte, LW.abschnittAngaben, D.kopfFuss (Vererbung, erste Seite, gerade Seiten, Platzhalter), D.zeileLeer, D.stand.
   Der Dialog (51-kopffuss.js) und das Zeichnen sind hier NICHT geprüft, nur im Browser. */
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
['00-kern.js', '06-modell.js', '06b-story.js', '07-dossier.js', '07b-abschnitte.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW, D = LW.dossier;

function abs(id, ab) { var b = { id: id, typ: 'absatz', vorlage: 'standard', html: id }; if (ab) b.abschnitt = ab; return b; }
/* Flussdokument: n Seiten, die Hauptstory 'st'; jede Seite hat einen Haupt-Rahmen, dessen erster Block die Marke trägt, wenn marken[si] gesetzt ist */
function dok(n, marken, extra) {
  var d = { v: 3, id: 'd', titel: 'Titel', art: 'dokument', fluss: 'an', format: { b: 210, h: 297 }, raender: { o: 25, r: 20, u: 25, l: 20 }, vorlagen: {}, stories: { st: { id: 'st', art: 'text', rahmen: [], bloecke: [] } }, seiten: [] };
  for (var i = 0; i < n; i++) {
    var b = abs('b' + i, marken && marken[i]);
    d.seiten.push({ id: 's' + i, rahmen: [{ id: 'r' + i, typ: 'text', rolle: 'haupt', story: 'st', bloecke: [b] }] });
    d.stories.st.rahmen.push('r' + i); d.stories.st.bloecke.push(b);
  }
  Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
  return d;
}
function kf(d, si) { D.vergiss(); var r = D.kopfFuss(d, si); return [r.kopf, r.fuss]; }
function z(l, m, r, mehr) { var o = { links: l, mitte: m, rechts: r, ersteAnders: false }; Object.keys(mehr || {}).forEach(function (k) { o[k] = mehr[k]; }); return o; }

/* --- Dokument ohne Abschnitte und ohne neue Felder: wie bisher --- */
var d0 = dok(3, null, { kopfzeile: z('{titel}', '', 'S. {seite}'), fusszeile: z('', 'Seite {seite} von {seiten}', '') });
gleich('ein Abschnitt', LW.abschnitte(d0).map(function (a) { return a.nr + ':' + a.vonSeite + '-' + a.bisSeite; }), ['0:0-2']);
gleich('S1 Kopf', kf(d0, 0)[0], { links: 'Titel', mitte: '', rechts: 'S. 1' });
gleich('S3 Fuss', kf(d0, 2)[1], { links: '', mitte: 'Seite 3 von 3', rechts: '' });
var d1 = dok(2, null, { kopfzeile: z('K', '', '', { ersteAnders: true }) });
gleich('ersteAnders ohne eigene Zeile: Seite 1 leer', kf(d1, 0)[0], null);
gleich('ersteAnders: Seite 2 normal', kf(d1, 1)[0], { links: 'K', mitte: '', rechts: '' });
gleich('keine Zeile gesetzt', kf(dok(2), 0), [null, null]);
gleich('Praesentation: nichts', D.kopfFuss({ art: 'praesentation', seiten: [] }, 0), { kopf: null, fuss: null });
pruefe('zeileLeer: leer', D.zeileLeer(z('', ' ', '')) && D.zeileLeer(null));
pruefe('zeileLeer: Text', !D.zeileLeer(z('a', '', '')));
pruefe('zeileLeer: nur erste Seite hat Text', !D.zeileLeer(z('', '', '', { ersteAnders: true, erste: { links: 'x' } })));
pruefe('zeileLeer: erste ohne Schalter zählt nicht', D.zeileLeer(z('', '', '', { erste: { links: 'x' } })));

/* --- Abschnitte: Seiten 0-1 Abschnitt 1, 2-3 Abschnitt 2 (erbt), 4-5 Abschnitt 3 (eigene Zeile) --- */
var K = z('Kopf A', '', '{seite}'), F = z('', 'Fuss A', '');
var d2 = dok(6, { 2: {}, 4: { kopf: z('Kopf C', 'mitte', ''), fuss: z('', '', '') } }, { kopfzeile: K, fusszeile: F });
gleich('drei Abschnitte', LW.abschnitte(d2).map(function (a) { return a.nr + ':' + a.vonSeite + '-' + a.bisSeite + (a.imText ? 't' : ''); }), ['0:0-1', '1:2-3t', '2:4-5t']);
gleich('Abschnitt 1 liest das Dokument', kf(d2, 1)[0], { links: 'Kopf A', mitte: '', rechts: '2' });
gleich('Abschnitt 2 erbt Kopf, Seitenzahl zählt neu', kf(d2, 2)[0], { links: 'Kopf A', mitte: '', rechts: '1' });
gleich('Abschnitt 2 erbt Fuss', kf(d2, 3)[1], { links: '', mitte: 'Fuss A', rechts: '' });
gleich('Abschnitt 3 eigener Kopf', kf(d2, 4)[0], { links: 'Kopf C', mitte: 'mitte', rechts: '' });
gleich('Abschnitt 3 leerer eigener Fuss: keine Zeile', kf(d2, 5)[1], null);
gleich('Abschnitt 3 erbt nichts vom Fuss davor', kf(d2, 4)[1], null);
/* Vererbung über einen Abschnitt hinweg */
var d3 = dok(6, { 2: { kopf: z('Mitte B', '', '') }, 4: {} }, { kopfzeile: K });
gleich('Abschnitt 3 erbt vom Abschnitt 2, nicht vom Dokument', kf(d3, 5)[0], { links: 'Mitte B', mitte: '', rechts: '' });
gleich('Abschnitt 1 bleibt unberührt', kf(d3, 0)[0], { links: 'Kopf A', mitte: '', rechts: '1' });

/* --- erste Seite anders (mit eigenem Inhalt), je Abschnitt --- */
var d4 = dok(4, { 2: { kopf: z('B', '', '', { ersteAnders: true, erste: { mitte: 'Kapitelanfang' } }) } }, { kopfzeile: K });
gleich('Abschnitt 2, erste Seite: eigener Inhalt', kf(d4, 2)[0], { links: '', mitte: 'Kapitelanfang', rechts: '' });
gleich('Abschnitt 2, zweite Seite: normal', kf(d4, 3)[0], { links: 'B', mitte: '', rechts: '' });
gleich('Abschnitt 1, erste Seite: normal', kf(d4, 0)[0], { links: 'Kopf A', mitte: '', rechts: '1' });
/* Abschnitt 1 mit erste Seite anders, Abschnitt 2 erbt: «Erste Seite anders» wird NICHT vererbt (wie Word), die Inhalte schon */
var d5 = dok(4, { 2: {} }, { kopfzeile: z('K', '', '', { ersteAnders: true, erste: { rechts: 'Titel' } }) });
gleich('erste Seite anders erbt nicht', [kf(d5, 0)[0].rechts, kf(d5, 1)[0].links, kf(d5, 2)[0].links, kf(d5, 2)[0].rechts, kf(d5, 3)[0].links], ['Titel', 'K', 'K', '', 'K']);
/* Abschnitt 2 erbt, setzt aber selbst «erste Seite anders» (kopfErste): gilt nur dort */
var d5b = dok(5, { 2: { kopfErste: { ersteAnders: true, erste: { mitte: 'Kap 2' } } } }, { kopfzeile: z('K', '', '') });
gleich('erbender Abschnitt mit eigener erster Seite', [0, 1, 2, 3, 4].map(function (i) { var k = kf(d5b, i)[0]; return k.links + '|' + k.mitte; }), ['K|', 'K|', '|Kap 2', 'K|', 'K|']);
gleich('Abschnitt 1 ohne ersteAnders bleibt unberührt', kf(d5b, 0)[0], { links: 'K', mitte: '', rechts: '' });
/* ersteAnders ohne Text im erbenden Abschnitt: erste Seite leer */
var d5c = dok(4, { 2: { kopfErste: { ersteAnders: true } } }, { kopfzeile: z('K', '', '') });
gleich('erbend, erste anders ohne Text: leer', [kf(d5c, 2)[0], kf(d5c, 3)[0].links], [null, 'K']);
/* gerade Seiten werden vererbt */
var d5d = dok(5, { 2: {} }, { kopfzeile: z('n', '', '', { geradeAnders: true, gerade: { links: 'g' } }) });
gleich('gerade Seiten erben', [2, 3, 4].map(function (i) { return kf(d5d, i)[0].links; }), ['n', 'g', 'n']);
/* eigenes Objekt im Abschnitt 3 erbt nichts weiter; Abschnitt 4 erbt vom Abschnitt 3, nicht dessen erste Seite */
var d5e = dok(8, { 2: { kopf: z('B', '', '', { ersteAnders: true, erste: { links: 'B-erste' } }) }, 4: {}, 6: { kopfErste: { ersteAnders: true, erste: { links: 'C-erste' } } } }, { kopfzeile: z('A', '', '') });
gleich('Kette: B erste, C erbt B (keine erste), D mit eigener erster', [0, 2, 3, 4, 5, 6, 7].map(function (i) { return kf(d5e, i)[0].links; }), ['A', 'B-erste', 'B', 'B', 'B', 'C-erste', 'B']);
pruefe('Stand ändert sich bei kopfErste', D.stand(d5b) !== D.stand(dok(5, { 2: {} }, { kopfzeile: z('K', '', '') })));
/* Kopf/Fuss an den Rändern des Abschnitts (K-13b/c) */
var dk2 = dok(4, { 2: { raender: { o: 40, r: 10, u: 30, l: 40 } } });
gleich('seitenRaender S1 = doc.raender', D.seitenRaender(dk2, 1), { o: 25, r: 20, u: 25, l: 20 });
gleich('seitenRaender S3 = Abschnitt 2', D.seitenRaender(dk2, 3), { o: 40, r: 10, u: 30, l: 40 });
gleich('kopfOben ohne Ränder wie bisher', [D.kopfOben(dk2), D.fussOben(dk2)], [16, 276]);
gleich('kopfOben mit Rändern des Abschnitts', [D.kopfOben(dk2, D.seitenRaender(dk2, 3)), D.fussOben(dk2, D.seitenRaender(dk2, 3))], [31, 271]);

/* --- gerade und ungerade --- */
var d6 = dok(5, null, { fusszeile: z('', '', 'ungerade {seite}', { geradeAnders: true, gerade: { links: 'gerade {seite}' } }) });
gleich('ungerade Seite', kf(d6, 0)[1], { links: '', mitte: '', rechts: 'ungerade 1' });
gleich('gerade Seite', kf(d6, 1)[1], { links: 'gerade 2', mitte: '', rechts: '' });
gleich('gerade, aber ohne Zeile für gerade: leer', kf(dok(3, null, { kopfzeile: z('x', '', '', { geradeAnders: true }) }), 1)[0], null);
/* Zählung je Abschnitt: Abschnitt 2 beginnt auf Seite 3 des Dokuments und ist dort ungerade (Nr. 1) */
var d7 = dok(5, { 3: {} }, { kopfzeile: z('u', '', '', { geradeAnders: true, gerade: { links: 'g' } }) });
gleich('je Abschnitt gezählt', [0, 1, 2, 3, 4].map(function (i) { return kf(d7, i)[0].links; }), ['u', 'g', 'u', 'u', 'g']);
/* erste Seite und gerade zusammen */
var d8 = dok(3, null, { kopfzeile: z('n', '', '', { ersteAnders: true, erste: { links: 'e' }, geradeAnders: true, gerade: { links: 'g' } }) });
gleich('erste, gerade, ungerade', [0, 1, 2].map(function (i) { return kf(d8, i)[0].links; }), ['e', 'g', 'n']);
/* roh für Kasten: gewählte Zeile mit Platzhaltern */
D.vergiss(); gleich('rohKopf', D.kopfFuss(d6 && d8, 0).rohKopf.links, 'e');

/* --- Hilfen und Stand --- */
pruefe('abschnittAngaben Abschnitt 1: nicht änderbar', LW.abschnittAngaben(d2, 0) === null);
pruefe('abschnittAngaben Abschnitt 2: das Objekt der Marke', LW.abschnittAngaben(d2, 1) === d2.stories.st.bloecke[2].abschnitt);
pruefe('abschnittAngaben ausserhalb: null', LW.abschnittAngaben(d2, 9) === null);
var ser = dok(3, null, { kopfzeile: K }); ser.seiten[2].abschnitt = true;
pruefe('Seriendruck-Abschnitt (seite.abschnitt): nicht änderbar', LW.abschnitte(ser).length === 2 && LW.abschnittAngaben(ser, 1) === null);
gleich('Seriendruck-Abschnitt erbt das Dokument', kf(ser, 2)[0], { links: 'Kopf A', mitte: '', rechts: '1' });
var s1 = D.stand(d3); d3.stories.st.bloecke[2].abschnitt.kopf = z('anders', '', ''); D.vergiss();
pruefe('Stand ändert sich, wenn die Angaben eines Abschnitts ändern', D.stand(d3) !== s1);

/* --- K-13c: Seitenränder je Abschnitt --- */
var R0 = { o: 25, r: 20, u: 25, l: 20 };
function hr(d, si) { var h = d.seiten[si].rahmen[0]; return [h.x, h.y, h.b, h.h]; }
var dr = dok(6, { 2: { raender: { o: 30, r: 10, u: 30, l: 40 } }, 4: {} });
gleich('Ränder: Abschnitt 1 = doc.raender', LW.abschnittRaender(dr, 0), R0);
gleich('Ränder: Abschnitt 2 eigene', LW.abschnittRaender(dr, 1), { o: 30, r: 10, u: 30, l: 40 });
gleich('Ränder: Abschnitt 3 erbt vom vorigen', LW.abschnittRaender(dr, 2), { o: 30, r: 10, u: 30, l: 40 });
pruefe('Ränder: hatRaender', !LW.abschnittHatRaender(dr, 0) && LW.abschnittHatRaender(dr, 1) && !LW.abschnittHatRaender(dr, 2));
gleich('Ränder je Seite', LW.raenderJeSeite(dr).map(function (r) { return r.l; }), [20, 20, 40, 40, 40, 40]);
LW.raenderAnwenden(dr);
gleich('raenderAnwenden S1', hr(dr, 0), [20, 25, 170, 247]);
gleich('raenderAnwenden S3 (Abschnitt 2)', hr(dr, 2), [40, 30, 160, 237]);
gleich('raenderAnwenden S5 (Abschnitt 3 erbt)', hr(dr, 5), [40, 30, 160, 237]);
pruefe('unstimmig = false nach Anwenden', hr(dr, 3)[0] === 40);
/* neue Seite im Abschnitt 2 */
var ns = { id: 'sn', rahmen: [{ id: 'rn', typ: 'text', rolle: 'haupt', x: 20, y: 25, b: 170, h: 247 }] };
dr.seiten.splice(4, 0, ns);
pruefe('raenderFuerSeite meldet Änderung', LW.raenderFuerSeite(dr, ns) === true);
gleich('neue Seite hat Ränder des Abschnitts', [ns.rahmen[0].x, ns.rahmen[0].b], [40, 160]);
pruefe('raenderFuerSeite zweites Mal: nichts', LW.raenderFuerSeite(dr, ns) === false);
/* ohne eigene Ränder: wie bisher */
var dn = dok(4, { 2: {} }); LW.raenderAnwenden(dn);
gleich('ohne eigene Ränder: überall doc.raender', [0, 1, 2, 3].map(function (i) { return hr(dn, i); }), [0, 1, 2, 3].map(function () { return [20, 25, 170, 247]; }));
var dk = dok(2); dk.fluss = 'aus'; dk.stories = undefined; dk.seiten.forEach(function (s) { s.rahmen[0].story = undefined; });
LW.raenderAnwenden(dk); gleich('ohne Story: doc.raender', hr(dk, 1), [20, 25, 170, 247]);

/* --- K-13d: Seitenformat hoch/quer je Abschnitt --- */
var df = dok(6, { 2: { ausrichtung: 'quer' }, 4: {} });
gleich('Format: Abschnitt 1 = doc.format', LW.abschnittFormat(df, 0), { b: 210, h: 297 });
gleich('Format: Abschnitt 2 quer', LW.abschnittFormat(df, 1), { b: 297, h: 210 });
gleich('Format: Abschnitt 3 erbt quer', LW.abschnittFormat(df, 2), { b: 297, h: 210 });
pruefe('Format: hatAusrichtung', !LW.abschnittHatAusrichtung(df, 0) && LW.abschnittHatAusrichtung(df, 1) && !LW.abschnittHatAusrichtung(df, 2));
gleich('Ausrichtung je Abschnitt', [0, 1, 2].map(function (n) { return LW.abschnittAusrichtung(df, n); }), ['hoch', 'quer', 'quer']);
gleich('Format je Seite', LW.formatJeSeite(df).map(function (f) { return f.b + 'x' + f.h; }), ['210x297', '210x297', '297x210', '297x210', '297x210', '297x210']);
gleich('seitenFormat per Seitenobjekt und Index', [LW.seitenFormat(df, df.seiten[3]), LW.seitenFormat(df, 0)], [{ b: 297, h: 210 }, { b: 210, h: 297 }]);
gleich('D.seitenFormat', [D.seitenFormat(df, 1), D.seitenFormat(df, 2)], [{ b: 210, h: 297 }, { b: 297, h: 210 }]);
/* zurück auf hoch im Abschnitt 3 */
var dh = dok(6, { 2: { ausrichtung: 'quer' }, 4: { ausrichtung: 'hoch' } });
gleich('hoch nach quer', LW.formatJeSeite(dh).map(function (f) { return f.b; }), [210, 210, 297, 297, 210, 210]);
/* Dokument selbst ist quer: ohne Angabe bleibt es, hoch dreht */
var dq = dok(4, { 2: { ausrichtung: 'hoch' } }, { format: { b: 297, h: 210 } });
gleich('Dokumentformat quer bleibt ohne Angabe', [LW.seitenFormat(dq, 0), LW.seitenFormat(dq, 3)], [{ b: 297, h: 210 }, { b: 210, h: 297 }]);
gleich('formatAusrichtung', [LW.formatAusrichtung({ b: 297, h: 210 }), LW.formatAusrichtung({ b: 210, h: 297 }), LW.abschnittAusrichtung(dq, 0)], ['quer', 'hoch', 'quer']);
/* ungültige Angabe zählt nicht */
gleich('ungültige Ausrichtung wird ignoriert', LW.abschnittFormat(dok(4, { 2: { ausrichtung: 'schräg' } }), 1), { b: 210, h: 297 });
/* Haupttextrahmen: Ränder und Format zusammen */
var dfr = dok(6, { 2: { ausrichtung: 'quer' }, 4: { raender: { o: 30, r: 10, u: 30, l: 40 } } });
LW.raenderAnwenden(dfr);
gleich('raenderAnwenden S1 hoch', hr(dfr, 0), [20, 25, 170, 247]);
gleich('raenderAnwenden S3 quer (Breite und Höhe vertauscht)', hr(dfr, 2), [20, 25, 257, 160]);
gleich('raenderAnwenden S5 quer mit eigenen Rändern', hr(dfr, 4), [40, 30, 247, 150]);
/* neue Fluss-Seite im quer-Abschnitt */
var nq = { id: 'sq', rahmen: [{ id: 'rq', typ: 'text', rolle: 'haupt', x: 20, y: 25, b: 170, h: 247 }] };
dfr.seiten.splice(4, 0, nq);
pruefe('raenderFuerSeite meldet Änderung (Format)', LW.raenderFuerSeite(dfr, nq) === true);
gleich('neue Seite im quer-Abschnitt', [nq.rahmen[0].x, nq.rahmen[0].y, nq.rahmen[0].b, nq.rahmen[0].h], [20, 25, 257, 160]);
pruefe('raenderFuerSeite zweites Mal: nichts', LW.raenderFuerSeite(dfr, nq) === false);
/* Kopf/Fuss: Fusszeile sitzt an der Höhe der Seite */
gleich('fussOben mit Seitenformat', [D.fussOben(df, R0), D.fussOben(df, R0, { b: 297, h: 210 })], [276, 189]);
/* Stand ändert sich mit der Ausrichtung */
var st0 = D.stand(dok(4, { 2: {} })), st1 = D.stand(dok(4, { 2: { ausrichtung: 'quer' } }));
pruefe('Stand ändert sich mit der Ausrichtung', st0 !== st1);
/* Dokumente ohne Angabe: Format überall doc.format, Rahmen wie bisher */
var dz = dok(4, { 2: {} }); LW.raenderAnwenden(dz);
gleich('ohne Ausrichtung: alles doc.format', LW.formatJeSeite(dz).map(function (f) { return f.b + 'x' + f.h; }), ['210x297', '210x297', '210x297', '210x297']);
gleich('ohne Ausrichtung: Rahmen wie bisher', [0, 1, 2, 3].map(function (i) { return hr(dz, i); }), [0, 1, 2, 3].map(function () { return [20, 25, 170, 247]; }));
/* Migration erhält das Feld */
var dm = JSON.parse(JSON.stringify(df)); LW.migriere(dm);
gleich('migriere erhält ausrichtung', dm.stories.st.bloecke[2].abschnitt.ausrichtung, 'quer');
/* Seriendruck-Abschnitt ohne Angabe: Format bleibt */
gleich('Seriendruck-Abschnitt: Format bleibt', LW.seitenFormat(ser, 2), { b: 210, h: 297 });

console.log(fehler ? fehler + ' Fehler, ' + ok + ' ok' : 'alle ' + ok + ' Prüfungen ok');
process.exit(fehler ? 1 : 0);
