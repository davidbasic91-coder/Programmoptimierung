/* test-bogen.js: Test des Druckbogens (Doppelseiten, NF-04 / M1-5), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-bogen.js   (aus dem Ordner Lernwerkzeug-Ueberarbeitung)
   Geprüft: LW.bogenAktiv, LW.bogenLage (erste rechts/links, Abschnitte ändern die Lage nicht), LW.boegen (Paarliste für den PDF-Export),
   LW.bogenBreiteMm, Kopf-/Fusszeile «gerade Seiten anders» nach der Lage (D.kopfFuss), Dokument ohne Bogen wie bisher, LW.bogenSetzen mit Rückgängig.
   Das Anordnen im Browser (Raster, data-lage, Dialog) ist hier NICHT geprüft, nur im Browser. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }

var toasts = [];
var kontext = { console: { log: console.log, warn: function () {}, error: console.log }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { getElementById: function () { return null; }, createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {},
  setTimeout: function () { return 0; }, clearTimeout: function () {} };
kontext.window = kontext;
vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '07-dossier.js', '07b-abschnitte.js', '11b-bogen.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW, D = LW.dossier;
LW.ui = { toast: function (t) { toasts.push(t); } };

function abs(id, ab) { var b = { id: id, typ: 'absatz', vorlage: 'standard', html: id }; if (ab) b.abschnitt = ab; return b; }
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
function z(l, m, r, mehr) { var o = { links: l, mitte: m, rechts: r, ersteAnders: false }; Object.keys(mehr || {}).forEach(function (k) { o[k] = mehr[k]; }); return o; }
function kf(d, si) { D.vergiss(); var r = D.kopfFuss(d, si); return [r.kopf, r.fuss]; }
function lagen(d) { return d.seiten.map(function (s, i) { return LW.bogenLage(d, i); }); }
function paare(d) { return LW.boegen(d).map(function (p) { return p.map(function (e) { return e.seite + ':' + e.lage; }).join('|'); }); }

/* --- ohne Bogen: wie bisher --- */
var d0 = dok(4);
pruefe('ohne Bogen: LW.bogenAktiv null', LW.bogenAktiv(d0) === null);
gleich('ohne Bogen: keine Lage', lagen(d0), [null, null, null, null]);
gleich('ohne Bogen: Breite eine Seite', LW.bogenBreiteMm(d0), 210);
gleich('ohne Bogen: je Seite ein Eintrag', paare(d0), ['s0:null', 's1:null', 's2:null', 's3:null']);
var K = z('UNG', '', '', { geradeAnders: true, gerade: { links: 'GERADE', mitte: '', rechts: '' } });
gleich('ohne Bogen: gerade Seiten wie bisher', [0, 1, 2, 3].map(function (i) { return kf(dok(4, null, { kopfzeile: K }), i)[0].links; }), ['UNG', 'GERADE', 'UNG', 'GERADE']);

/* --- erste rechts --- */
var bR = { an: true, erste: 'rechts', bundsteg: 8 };
var d1 = dok(6, null, { bogen: bR, kopfzeile: K });
gleich('rechts: Lagen', lagen(d1), ['rechts', 'links', 'rechts', 'links', 'rechts', 'links']);
gleich('rechts: Bögen', paare(d1), ['s0:rechts', 's1:links|s2:rechts', 's3:links|s4:rechts', 's5:links']);
gleich('rechts: Breite zwei Seiten und Bundsteg', LW.bogenBreiteMm(d1), 428);
gleich('rechts: Kopf nach Lage (links = gerade Zeile)', [0, 1, 2, 3, 4, 5].map(function (i) { return kf(d1, i)[0].links; }), ['UNG', 'GERADE', 'UNG', 'GERADE', 'UNG', 'GERADE']);
var e1 = LW.boegen(d1)[1][0];
gleich('rechts: Eintrag mit id und Index', [e1.seite, e1.index, e1.lage], ['s1', 1, 'links']);

/* --- erste links: Lage und Kopfzeile kehren sich um --- */
var d2 = dok(5, null, { bogen: { an: true, erste: 'links', bundsteg: 0 }, kopfzeile: K });
gleich('links: Lagen', lagen(d2), ['links', 'rechts', 'links', 'rechts', 'links']);
gleich('links: Bögen', paare(d2), ['s0:links|s1:rechts', 's2:links|s3:rechts', 's4:links']);
gleich('links: Kopf nach Lage', [0, 1, 2, 3, 4].map(function (i) { return kf(d2, i)[0].links; }), ['GERADE', 'UNG', 'GERADE', 'UNG', 'GERADE']);
gleich('links: Fuss ohne Zeile bleibt leer', kf(d2, 0)[1], null);

/* --- Abschnitte: eigene Seitenzählung ändert die Lage nicht (Position zählt), Seitenzahl im Text zählt wie bisher --- */
var Kz = z('S {seite}', '', '', { geradeAnders: true, gerade: { links: 'L {seite}', mitte: '', rechts: '' } });
var d3 = dok(5, { 3: {} }, { bogen: bR, kopfzeile: Kz });   // Abschnitt 2 beginnt auf Seite 4 (Index 3), zählt dort wieder ab 1
gleich('Abschnitte: Lage folgt der Position', lagen(d3), ['rechts', 'links', 'rechts', 'links', 'rechts']);
gleich('Abschnitte: Index 3 links, Seitenzahl 1 (zählt neu)', kf(d3, 3)[0].links, 'L 1');
gleich('Abschnitte: Index 4 rechts, Seitenzahl 2', kf(d3, 4)[0].links, 'S 2');
/* ohne Bogen entscheidet die Seitenzahl im Abschnitt (wie bisher) */
var d3o = dok(5, { 3: {} }, { kopfzeile: Kz });
gleich('Abschnitte ohne Bogen: Seitenzahl 1 ist ungerade', kf(d3o, 3)[0].links, 'S 1');
/* erste Seite anders bleibt die erste Seite des Abschnitts, auch links */
var Ke = z('K', '', '', { ersteAnders: true, erste: { links: 'ERSTE', mitte: '', rechts: '' }, geradeAnders: true, gerade: { links: 'LI', mitte: '', rechts: '' } });
var d4 = dok(4, { 1: {} }, { bogen: bR, kopfzeile: Ke });
/* Abschnitt 2 (ab Index 1, links) erbt die Zeile, «erste Seite anders» wird nicht vererbt (wie bisher): links = gerade Zeile */
gleich('erste Seite anders gilt nur im Abschnitt 1; Abschnittsbeginn links nimmt die Zeile links', [0, 1, 2, 3].map(function (i) { return kf(d4, i)[0].links; }), ['ERSTE', 'LI', 'K', 'LI']);

/* --- kein Bogen für Präsentation, Lernpfad, Musteransicht --- */
pruefe('Präsentation: null', LW.bogenAktiv({ art: 'praesentation', format: { b: 254, h: 143 }, seiten: [], bogen: bR }) === null);
pruefe('Lernpfad: null', LW.bogenAktiv(dok(2, null, { bogen: bR, lernpfad: { studio: {} } })) === null);
var dm = dok(2, null, { bogen: bR }); dm.seiten[1].musterSeite = 'm1';
pruefe('Musteransicht: null', LW.bogenAktiv(dm) === null);
pruefe('Feld ungültig (an false): null', LW.bogenAktiv(dok(2, null, { bogen: { an: false } })) === null);
gleich('Bundsteg wird begrenzt', LW.bogenAktiv(dok(1, null, { bogen: { an: true, erste: 'x', bundsteg: 99 } })), { an: true, erste: 'rechts', bundsteg: 50 });
gleich('leeres Dokument: keine Bögen', LW.boegen(dok(0, null, { bogen: bR })), []);

/* --- Setzen mit Rückgängig: ein Schritt, Feld wird gelöscht und wieder da --- */
var d5 = dok(3); LW.zustand.doc = d5; LW.zustand.modus = 'bearbeiten';
pruefe('setzen: an', LW.bogenSetzen({ an: true, erste: 'links', bundsteg: '6.5' }) === true);
gleich('setzen: Feld', LW.zustand.doc.bogen, { an: true, erste: 'links', bundsteg: 6.5 });
pruefe('setzen: gleicher Wert ist kein neuer Schritt', LW.verlaufStand().rueck === 1 && LW.bogenSetzen({ an: true, erste: 'links', bundsteg: 6.5 }) === true && LW.verlaufStand().rueck === 1);
gleich('setzen: Titel des Schritts', LW.verlaufStand().letzter, 'Doppelseiten');
LW.bogenSetzen({ an: false });
pruefe('setzen: aus löscht das Feld', !('bogen' in LW.zustand.doc));
LW.rueckgaengig();
gleich('Strg+Z holt den Bogen zurück', LW.zustand.doc.bogen, { an: true, erste: 'links', bundsteg: 6.5 });
LW.rueckgaengig();
pruefe('Strg+Z nochmal: ganz ohne Bogen', !('bogen' in LW.zustand.doc));
/* Sperren */
LW.zustand.doc = { art: 'praesentation', seiten: [], format: { b: 254, h: 143 } };
toasts = [];
pruefe('Präsentation gesperrt', LW.bogenSetzen({ an: true }) === false && /Präsentationen/.test(toasts[0] || ''));
pruefe('Befehl meldet Grund (Präsentation)', typeof LW.befehlAktiv('seite.doppelseiten') === 'string');
LW.zustand.doc = dok(2, null, { lernpfad: { studio: {} } });
pruefe('Befehl meldet Grund (Lernpfad)', /Lernpfad/.test(LW.befehlAktiv('seite.doppelseiten')));
LW.zustand.doc = dok(2);
pruefe('Befehl frei im Dokument', LW.befehlAktiv('seite.doppelseiten') === true);
LW.zustand.modus = 'lernende';
pruefe('Befehl gesperrt im Modus Lernende', typeof LW.befehlAktiv('seite.doppelseiten') === 'string');

/* --- gespiegelte Ränder (doc.bogen.gespiegelt; normBogen behält das Feld ab M2-F, ma-export 243b561) --- */
LW.zustand.modus = 'bearbeiten';
if (!(LW.normBogen({ an: true, gespiegelt: true }) || {}).gespiegelt) {   // Stand ohne M2-F: Fassung aus ma-export nur für diesen Test
  var normAlt = LW.normBogen;
  LW.normBogen = function (b) { var n = normAlt(b); if (n && b.gespiegelt === true) n.gespiegelt = true; return n; };
}
function hauptX(d) { return d.seiten.map(function (s) { return s.rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0].x; }); }
var g = dok(4, null, { bogen: { an: true, erste: 'rechts', bundsteg: 8, gespiegelt: true }, raender: { o: 25, r: 15, u: 25, l: 30 } });
gleich('gespiegelt: Lagen', lagen(g), ['rechts', 'links', 'rechts', 'links']);
gleich('gespiegelt: Ränder je Seite (links: l/r vertauscht)', LW.raenderJeSeite(g).map(function (r) { return r.l + '/' + r.r; }), ['30/15', '15/30', '30/15', '15/30']);
LW.raenderAnwenden(g);
gleich('gespiegelt: Hauptrahmen x je Seite', hauptX(g), [30, 15, 30, 15]);
gleich('gespiegelt: Breite bleibt', g.seiten.map(function (s) { return s.rahmen[0].b; }), [165, 165, 165, 165]);
pruefe('gespiegelt: Rahmen stimmen danach', !LW.raenderUnstimmig(g));
gleich('gespiegelt: D.seitenRaender bleibt ungespiegelt (Exporte)', D.seitenRaender(g, 1).l, 30);
var ng = JSON.parse(JSON.stringify(g)); ng.seiten.splice(1, 0, JSON.parse(JSON.stringify(ng.seiten[3]))); ng.seiten[1].id = 'sneu';
pruefe('nach Einfügen: Lage gewechselt, Rahmen unstimmig', LW.raenderUnstimmig(ng));
LW.raenderAnwenden(ng);
gleich('nach Nachführen: x je Seite', hauptX(ng), [30, 15, 30, 15, 30]);
var ug = dok(4, null, { bogen: { an: true, erste: 'rechts', bundsteg: 8 }, raender: { o: 25, r: 15, u: 25, l: 30 } });
LW.raenderAnwenden(ug);
gleich('ohne gespiegelt: alle x = l', hauptX(ug), [30, 30, 30, 30]);
LW.zustand.doc = dok(4, null, { raender: { o: 25, r: 15, u: 25, l: 30 } }); LW.raenderAnwenden(LW.zustand.doc);
pruefe('Setzen mit gespiegelt: ein Schritt', LW.bogenSetzen({ an: true, erste: 'rechts', bundsteg: 8, gespiegelt: true }) !== false);
gleich('Setzen mit gespiegelt: x je Seite', hauptX(LW.zustand.doc), [30, 15, 30, 15]);
LW.rueckgaengig();
gleich('Rückgängig: kein Bogen, alle x = l', [!!LW.zustand.doc.bogen].concat(hauptX(LW.zustand.doc)), [false, 30, 30, 30, 30]);

console.log((fehler ? 'FEHLER: ' : '') + ok + ' Prüfungen bestanden' + (fehler ? ', ' + fehler + ' fehlgeschlagen' : ''));
process.exit(fehler ? 1 : 0);
