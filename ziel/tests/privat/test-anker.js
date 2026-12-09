/* test-anker.js: Runde 7, M1-3 – verankerte Objekte (13i-anker.js), reine Logik ohne Browser: Index, Platzbedarf im Text, Zielort je Ankerart,
   Wahl des Absatzes beim Ziehen und beim Befehl, Sperren mit Grund, Anker setzen/lösen, Anker nach dem Kopieren einer Seite, Platz im Absatz-Element.
   Das Verhalten im Browser (Fluss über die Seitengrenze, Rückgängig, Ziehen, Laden) steht im Bericht; hier nur die Rechnung.
   Aufruf: node material-bau/werkzeug/test-anker.js */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var kontext = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: function () { return 0; }, clearTimeout: function () {} };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '13i-anker.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW, V = LW.verankerung;
function klon(x) { return JSON.parse(JSON.stringify(x)); }
function abs(id) { return { id: id, typ: 'absatz', vorlage: 'standard', html: id }; }
function neuDok() {
  return { v: 2, id: 'd', titel: 'T', art: 'dokument', sprache: 'de-CH', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: LW.standardVorlagen(),
    seiten: [{ id: 's1', notizen: '', rahmen: [
      { id: 'r1', typ: 'text', rolle: 'haupt', platzhalter: null, x: 25, y: 20, b: 165, h: 257, bloecke: [abs('b1'), abs('b2'), abs('b3')] },
      { id: 'o1', typ: 'form', rolle: 'frei', platzhalter: null, x: 140, y: 40, b: 30, h: 20, bloecke: [] },
      { id: 'o2', typ: 'form', rolle: 'frei', platzhalter: null, x: 140, y: 80, b: 10, h: 8, bloecke: [] }] },
    { id: 's2', notizen: '', rahmen: [{ id: 'r2', typ: 'text', rolle: 'haupt', platzhalter: null, x: 25, y: 20, b: 165, h: 257, bloecke: [abs('b4')] }] }] };
}

pruefe('LW.verankerung vorhanden', !!(V && V.index && V.platz && V.ziel && V.waehleBlock && V.grundObjekt && V.setze && V.loese && V.kopieNachfuehren && V.blockAnwenden));
['inline', 'ueber', 'eigen', 'loesen'].forEach(function (a) { pruefe('Befehl objekt.anker-' + a, !!LW.befehle['objekt.anker-' + a]); });
gleich('Titel (ENTWURF)', V.TITEL, { inline: 'Mit Text in Zeile', ueber: 'Über dem Text', eigen: 'An Absatz verankert', loesen: 'Anker lösen' });

/* Index und Platz */
var d = LW.migriere(neuDok());
gleich('Index ohne Anker', V.index(d).n, 0);
V.setze(d.seiten[0].rahmen[1], 'b2', 'ueber'); V.setze(d.seiten[0].rahmen[2], 'b2', 'inline');
var ix = V.index(d);
gleich('Index: zwei Objekte an b2', [ix.n, Object.keys(ix.proBlock), ix.proBlock.b2.map(function (e) { return e.r.id; })], [2, ['b2'], ['o1', 'o2']]);
gleich('Platz b2: ueber 20 + 2, inline 10 x 8', V.platz(ix.proBlock.b2), { ueber: 22, inlineB: 10, inlineH: 8 });
gleich('Platz ohne Objekte', V.platz(ix.proBlock.b1), null);
gleich('Anker normalisiert, kein dx/dy bei ueber', d.seiten[0].rahmen[1].anker, { block: 'b2', art: 'ueber' });
V.setze(d.seiten[0].rahmen[1], 'b3', 'eigen', 12.34, -5);
gleich('eigen mit dx/dy auf 0,1 mm', d.seiten[0].rahmen[1].anker, { block: 'b3', art: 'eigen', dx: 12.3, dy: -5 });
pruefe('LW.migriere lässt gültige Anker', (function () { var k = klon(d); LW.migriere(k); return JSON.stringify(k.seiten[0].rahmen[1].anker) === JSON.stringify(d.seiten[0].rahmen[1].anker); })());
pruefe('V.loese', V.loese(d.seiten[0].rahmen[1]) === true && !('anker' in d.seiten[0].rahmen[1]) && V.loese(d.seiten[0].rahmen[1]) === false);

/* Zielort: m = gemessener Absatz (mm auf der Seite) */
var m = { x: 25, y: 50, ix: 25, iy: 50, zeile: 5 }, seite = { b: 210, h: 297 };
gleich('ueber: Inhaltsbereich, erstes Objekt', V.ziel({ art: 'ueber' }, m, { b: 30, h: 20 }, { ueber: 0, inlineB: 0 }, { ueber: 22, inlineB: 0, inlineH: 0 }, seite), { x: 25, y: 50 });
gleich('ueber: zweites Objekt darunter', V.ziel({ art: 'ueber' }, m, { b: 30, h: 10 }, { ueber: 22, inlineB: 0 }, { ueber: 34, inlineB: 0, inlineH: 0 }, seite), { x: 25, y: 72 });
gleich('inline: Unterkante = Unterkante der ersten Zeile (Objekt höher als die Zeile)', V.ziel({ art: 'inline' }, m, { b: 30, h: 20 }, { ueber: 0, inlineB: 0 }, { ueber: 0, inlineB: 30, inlineH: 20 }, seite), { x: 25, y: 50 });
gleich('inline: niedriges Objekt sitzt unten in der Zeile', V.ziel({ art: 'inline' }, m, { b: 3, h: 3 }, { ueber: 0, inlineB: 0 }, { ueber: 0, inlineB: 3, inlineH: 3 }, seite), { x: 25, y: 52 });
gleich('inline: zweites Objekt rechts daneben', V.ziel({ art: 'inline' }, m, { b: 10, h: 8 }, { ueber: 0, inlineB: 30 }, { ueber: 0, inlineB: 40, inlineH: 20 }, seite), { x: 55, y: 62 });
gleich('inline unter ueber: erst die Zeile über dem Absatz', V.ziel({ art: 'inline' }, m, { b: 10, h: 8 }, { ueber: 0, inlineB: 0 }, { ueber: 22, inlineB: 10, inlineH: 8 }, seite), { x: 25, y: 72 });
gleich('eigen: Versatz zum Absatzanfang', V.ziel({ art: 'eigen', dx: 115, dy: -10 }, m, { b: 30, h: 20 }, null, null, seite), { x: 140, y: 40 });
gleich('eigen: bleibt auf der Seite (unten)', V.ziel({ art: 'eigen', dx: 115, dy: 400 }, m, { b: 30, h: 20 }, null, null, seite), { x: 140, y: 277 });
gleich('eigen: bleibt auf der Seite (rechts)', V.ziel({ art: 'eigen', dx: 500, dy: 0 }, m, { b: 30, h: 20 }, null, null, seite), { x: 180, y: 50 });

/* Absatz wählen: Absätze auf einer Seite untereinander */
var kand = [{ id: 'a', x: 25, y: 20, b: 165, h: 7 }, { id: 'b', x: 25, y: 28, b: 165, h: 14 }, { id: 'c', x: 25, y: 43, b: 165, h: 7 }, { id: 'd', x: 25, y: 51, b: 165, h: 7 }];
gleich('inline: Absatz unter der Mitte des Objekts', V.waehleBlock(kand, 'inline', { x: 100, y: 30, b: 20, h: 10 }), 'b');
gleich('eigen: Absatz an der Oberkante', V.waehleBlock(kand, 'eigen', { x: 100, y: 44, b: 20, h: 30 }), 'c');
gleich('ueber: Objekt direkt über Absatz d (Unterkante + Lücke = Oberkante)', V.waehleBlock(kand, 'ueber', { x: 40, y: 51 - V.LUECKE - 10, b: 30, h: 10 }), 'd');
gleich('ueber: zwischen c und d zählt die Unterkante', V.waehleBlock(kand, 'ueber', { x: 40, y: 32, b: 30, h: 17 }), 'd');
gleich('weit weg vom Text: kein Absatz (Ziehen löst den Anker)', V.waehleBlock(kand, 'inline', { x: 100, y: 200, b: 20, h: 10 }), null);
gleich('rechts neben dem Text: kein Absatz', V.waehleBlock(kand, 'eigen', { x: 260, y: 30, b: 20, h: 10 }), null);
gleich('Befehl: immer der nächste (weit = unendlich)', V.waehleBlock(kand, 'inline', { x: 100, y: 200, b: 20, h: 10 }, Infinity), 'd');
gleich('ohne Absätze', V.waehleBlock([], 'inline', { x: 0, y: 0, b: 1, h: 1 }, Infinity), null);

/* Sperren mit Grund */
var o = { id: 'x', typ: 'form', rolle: 'frei' };
pruefe('frei: erlaubt', V.grundObjekt(d, o) === true);
pruefe('Präsentation gesperrt', /Präsentationen/.test(V.grundObjekt({ art: 'praesentation' }, o)));
pruefe('Lernpfad gesperrt', /Lernpfad/.test(V.grundObjekt({ art: 'dokument', lernpfad: {} }, o)));
pruefe('Gruppe gesperrt', /Gruppier/.test(V.grundObjekt(d, { id: 'x', typ: 'form', rolle: 'frei', gruppe: 'g_1' })));
pruefe('gesperrtes Objekt', /Gesperrt/.test(V.grundObjekt(d, { id: 'x', typ: 'form', rolle: 'frei', gesperrt: true })));
pruefe('Platzhalter der Vorlage', /Seitenvorlage/.test(V.grundObjekt(d, { id: 'x', typ: 'text', rolle: 'titel' })));
pruefe('verketteter Textrahmen', /verketteter/.test(V.grundObjekt(d, { id: 'x', typ: 'text', rolle: 'frei', story: 'st_1' })));
pruefe('Seite mit Text', V.seiteHatText(d.seiten[0], d.seiten[0].rahmen[1]) === true);
pruefe('Seite ohne Text', V.seiteHatText({ rahmen: [d.seiten[0].rahmen[1]] }, d.seiten[0].rahmen[1]) === false);
pruefe('Absätze in verankerten Rahmen zählen nicht', V.seiteHatText({ rahmen: [{ id: 't', typ: 'text', rolle: 'frei', anker: { block: 'b1', art: 'eigen' }, bloecke: [abs('x')] }, d.seiten[0].rahmen[1]] }, d.seiten[0].rahmen[1]) === false);

/* Vorhandene Absätze (auch in einer Story) */
var ds = LW.migriere(neuDok());
ds.stories = { st_1: { id: 'st_1', art: 'haupt', rahmen: ['r1'], bloecke: [abs('s1'), abs('s2')] } };
delete ds.seiten[0].rahmen[0].bloecke; ds.seiten[0].rahmen[0].story = 'st_1';
LW.story.ansichtAnbringen(ds);
gleich('Story-Absätze und Absätze ohne Story', V.vorhandeneBloecke(ds, { s1: 1, s2: 1, b4: 1, b1: 1, zz: 1 }), { s1: true, s2: true, b4: true });

/* Seite kopieren: Anker auf die kopierten Absätze, ohne Partner gelöst */
var kopie = { id: 'sk', rahmen: [
  { id: 'k1', typ: 'form', rolle: 'frei', x: 1, y: 1, b: 1, h: 1, anker: { block: 'b2', art: 'ueber' } },
  { id: 'k2', typ: 'form', rolle: 'frei', x: 1, y: 1, b: 1, h: 1, anker: { block: 'fremd', art: 'inline' } },
  { id: 'k3', typ: 'form', rolle: 'frei', x: 1, y: 1, b: 1, h: 1 }] };
V.kopieNachfuehren(kopie, { b2: 'b2neu' });
gleich('Kopie: Anker auf neuen Absatz', kopie.rahmen[0].anker, { block: 'b2neu', art: 'ueber' });
pruefe('Kopie: Anker ohne Partner gelöst', !('anker' in kopie.rahmen[1]));
pruefe('Kopie: Objekt ohne Anker bleibt', !('anker' in kopie.rahmen[2]));

/* Platz im Absatz-Element (ein Absatz ist hier ein einfaches Objekt mit style) */
function fakeP() { var a = {}; return { attrs: a, style: { paddingTop: '', textIndent: '' }, setAttribute: function (k, v) { a[k] = v; }, getAttribute: function (k) { return k in a ? a[k] : null; }, removeAttribute: function (k) { delete a[k]; } }; }
var dd = LW.migriere(neuDok()); V.setze(dd.seiten[0].rahmen[1], 'b2', 'ueber'); V.setze(dd.seiten[0].rahmen[2], 'b3', 'inline');
var kt = { doc: dd, bearbeitbar: true }, p2 = fakeP(), p3 = fakeP(), p1 = fakeP();
V.blockAnwenden(p1, { id: 'b1' }, kt); V.blockAnwenden(p2, { id: 'b2' }, kt); V.blockAnwenden(p3, { id: 'b3' }, kt);
pruefe('b1: unverändert', p1.style.paddingTop === '' && p1.style.textIndent === '' && p1.getAttribute('data-anker') === null);
gleich('b2 (ueber 20 mm + Lücke): padding-top 22 mm', [p2.style.paddingTop, p2.style.textIndent], ['22mm', '']);
gleich('b3 (inline 10 x 8): Einzug 10 mm und Platz für die Höhe über der Zeile', [p3.style.textIndent, p3.style.paddingTop], ['10mm', 'max(0mm, 8mm - 1lh)']);
pruefe('Index wird im Zeichenkontext gemerkt', !!kt.ankerIndex && kt.ankerIndex.n === 2);

console.log('test-anker: ' + ok + ' Prüfungen bestanden, ' + fehler + ' Fehler');
process.exit(fehler ? 1 : 0);
