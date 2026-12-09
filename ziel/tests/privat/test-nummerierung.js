/* test-nummerierung.js: Runde 7, M2-B (NF-01) – Nummerierung als Definition mit Ebenen und Instanz (src/js/12c-nummerierung.js, Haken in 06-modell.js).
   Prüft: Formate (1. 1) a) a. A. i. I.), Zählung über Seiten und Rahmen, Ebenen, Neubeginn, Punkt mit eigenem Zeichen, Definition ändern -> alle Instanzen
   folgen, CSS für Einzug und hängenden Einzug, Anlegen/Anwenden/Neu beginnen im Modell, ohne def bleibt alles wie bisher, goldene Dokumente unverändert.
   Aufruf: node material-bau/werkzeug/test-nummerierung.js   (ohne Browser; Anzeige und Dialog sind hier NICHT geprüft) */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
function laden(dateien) {
  var k = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
    document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout };
  k.window = k; vm.createContext(k);
  dateien.forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), k, { filename: f }); });
  return k.LW;
}
var LW = laden(['00-kern.js', '06-modell.js', '06b-story.js', '12c-nummerierung.js']);
var ALT = laden(['00-kern.js', '06-modell.js', '06b-story.js']);   // ohne das neue Modul: die bisherige Regel
function klon(x) { return JSON.parse(JSON.stringify(x)); }
function eint(r) { return r.bloecke.map(function (b) { return { liste: b.typ === 'absatz' ? b.liste : null }; }); }
function zeichen(L, doc, r) { var e = eint(r); return e.map(function (x, i) { return x.liste ? L.listenZeichen(e, i, doc) : ''; }); }
function ab(id, ebene, extra) { var l = { art: 'nummer', ebene: ebene, def: 'g' }; if (extra) Object.keys(extra).forEach(function (k) { l[k] = extra[k]; }); return { id: id, typ: 'absatz', vorlage: 'standard', html: id, liste: l }; }
function text(id) { return { id: id, typ: 'absatz', vorlage: 'standard', html: id, liste: null }; }

/* ---------- 1. Formate ---------- */
var F = LW.nummerierungFormat;
gleich('1.', [F(1, '1.'), F(12, '1.')], ['1.', '12.']);
gleich('1)', [F(3, '1)')], ['3)']);
gleich('a) a.', [F(1, 'a)'), F(26, 'a)'), F(27, 'a)'), F(52, 'a)'), F(53, 'a)'), F(2, 'a.')], ['a)', 'z)', 'aa)', 'az)', 'ba)', 'b.']);
gleich('A.', [F(1, 'A.'), F(28, 'A.')], ['A.', 'AB.']);
gleich('römisch klein', [F(1, 'i.'), F(4, 'i.'), F(9, 'i.'), F(14, 'i.'), F(1994, 'i.')], ['i.', 'iv.', 'ix.', 'xiv.', 'mcmxciv.']);
gleich('römisch gross', [F(3, 'I.'), F(40, 'I.'), F(2024, 'I.')], ['III.', 'XL.', 'MMXXIV.']);
gleich('Grenzen: 0 und über 3999 als Zahl', [F(0, 'a)'), F(0, 'i.'), F(4000, 'I.')], ['0)', '0.', '4000.']);
gleich('unbekanntes Format = 1.', F(2, 'x'), '2.');

/* ---------- Dokument: zwei Seiten, drei Ebenen ---------- */
function neuDok() {
  var d = LW.neuesDokument('T', 'dokument');
  d.nummerierungen = { g: { id: 'g', name: 'Gliederung', ebenen: [
    { art: 'nummer', format: '1.', start: 1, einzug: 0, haengend: 7 },
    { art: 'nummer', format: 'a)', start: 1, einzug: 7, haengend: 6 },
    { art: 'nummer', format: 'i.', start: 1, einzug: 13, haengend: 6 }] } };
  var s1 = d.seiten[0];
  s1.rahmen.forEach(function (r) { if (r.rolle === 'haupt') r.bloecke = [ab('a1', 0), ab('a2', 1), ab('a3', 1), text('t1'), ab('a4', 0)]; });
  d.seiten.push({ id: 's2', notizen: '', rahmen: [{ id: 'r2', typ: 'text', rolle: 'haupt', platzhalter: null, x: 25, y: 20, b: 165, h: 257,
    bloecke: [ab('b1', 1), ab('b2', 2), ab('b3', 2), ab('b4', 0), ab('b5', 1)] }] });
  return d;
}
var d = neuDok(), r1 = d.seiten[0].rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0], r2 = d.seiten[1].rahmen[0];
LW.nummerierungLeeren();
gleich('Seite 1 (Text dazwischen unterbricht nicht)', zeichen(LW, d, r1), ['1.', 'a)', 'b)', '', '2.']);
gleich('Seite 2 zählt über die Seiten weiter, höhere Ebene setzt zurück', zeichen(LW, d, r2), ['a)', 'i.', 'ii.', '3.', 'a)']);
var z = LW.nummerierungZaehlung(d);
gleich('Zählung nach Block-Id', [z.ids.a4.zeichen, z.ids.b3.zeichen, z.ids.b5.def, z.ids.b5.ebene], ['2.', 'ii.', 'g', 1]);
gleich('Suche über Eintrag mit Id (Export)', [LW.listenZeichen([{ liste: { art: 'nummer', ebene: 0, def: 'g' }, id: 'b4' }], 0, d)], ['3.']);

/* ---------- Neu beginnen ---------- */
r2.bloecke[3].liste.neu = true;   // b4 (Ebene 0) beginnt neu
LW.nummerierungLeeren();
gleich('Neu beginnen setzt Ebene und tiefere zurück', zeichen(LW, d, r2), ['a)', 'i.', 'ii.', '1.', 'a)']);
r2.bloecke[1].liste.neu = true;   // b2 (Ebene 2) beginnt neu, obwohl davor kein Absatz derselben Ebene stand
r2.bloecke[2].liste.neu = true;   // b3 beginnt neu: wieder 'i.'
LW.nummerierungLeeren();
gleich('Neubeginn auf tiefer Ebene', zeichen(LW, d, r2).slice(1, 3), ['i.', 'i.']);
r2.bloecke[1].liste.neu = r2.bloecke[2].liste.neu = r2.bloecke[3].liste.neu = undefined;
['b2', 'b3', 'b4'].forEach(function (id, i) { delete r2.bloecke[i + 1].liste.neu; });
LW.nummerierungLeeren();

/* ---------- Start je Ebene, Buchstaben, römisch, Punkt mit eigenem Zeichen ---------- */
var d2 = neuDok(), q = d2.nummerierungen.g;
q.ebenen[0].start = 5; q.ebenen[0].format = 'I.'; q.ebenen[1].format = 'A.'; q.ebenen[2] = { art: 'punkt', zeichen: '★', start: 1, einzug: 13, haengend: 6 };
LW.nummerierungLeeren();
var h1 = d2.seiten[0].rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0];
gleich('Start 5, römisch gross, Buchstaben gross', zeichen(LW, d2, h1), ['V.', 'A.', 'B.', '', 'VI.']);
gleich('Punkt mit eigenem Zeichen', zeichen(LW, d2, d2.seiten[1].rahmen[0]).slice(1, 3), ['★', '★']);
gleich('Punkt zählt nicht mit (Ebene darunter beginnt neu)', zeichen(LW, d2, d2.seiten[1].rahmen[0]).slice(3), ['VII.', 'A.']);

/* ---------- Definition ändern: alle Instanzen folgen ---------- */
var d3 = neuDok(), h3 = d3.seiten[0].rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0];
LW.nummerierungLeeren();
var vorher = zeichen(LW, d3, h3);
LW.nummerierungSetzen(d3, 'g', { name: 'Neu', ebenen: [{ art: 'nummer', format: 'A.', start: 1, einzug: 0, haengend: 7 }, { art: 'nummer', format: '1)', start: 1, einzug: 7, haengend: 6 }] });
LW.nummerierungLeeren();
var nachher = zeichen(LW, d3, h3);
gleich('vorher', vorher, ['1.', 'a)', 'b)', '', '2.']);
gleich('nachher: Zeichen aus der neuen Definition', nachher, ['A.', '1)', '2)', '', 'B.']);
gleich('Name und Ebenenzahl gesetzt', [LW.nummerierung(d3, 'g').name, LW.nummerierung(d3, 'g').ebenen.length], ['Neu', 2]);
gleich('Ebene 3 einer 2-Ebenen-Definition: letzte Ebene gilt', zeichen(LW, d3, d3.seiten[1].rahmen[0]).slice(1, 3), ['2)', '3)']);
/* Zwischenspeicher: das Ereignis leert ihn */
LW.nummerierungSetzen(d3, 'g', { ebenen: [{ art: 'nummer', format: 'I.' }] });
LW.melde('doc-geaendert', {});
gleich('nach «doc-geaendert» frisch gerechnet', zeichen(LW, d3, h3)[0], 'I.');

/* ---------- Unbekannte Definition, fehlendes def: bisherige Regel ---------- */
var d4 = neuDok(), h4 = d4.seiten[0].rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0];
h4.bloecke.forEach(function (b) { if (b.liste) b.liste.def = 'gibtsnicht'; });
LW.nummerierungLeeren();
gleich('Definition fehlt: wie bisher (ohne das Modul gerechnet)', zeichen(LW, d4, h4), zeichen(ALT, d4, h4));
var d5 = neuDok(), h5 = d5.seiten[0].rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0];
h5.bloecke.forEach(function (b) { if (b.liste) delete b.liste.def; });
delete d5.nummerierungen;
LW.nummerierungLeeren();
gleich('ohne def und ohne Sammlung: wie bisher', zeichen(LW, d5, h5), zeichen(ALT, d5, h5));
gleich('bisherige Regel liefert 1. a) b) 2.', zeichen(ALT, d5, h5), ['1.', 'a)', 'b)', '', '1.']);
/* Definition vorhanden, aber nur einzelne Absätze tragen def: die anderen zählen klassisch */
var d6 = neuDok(), h6 = d6.seiten[0].rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0];
delete h6.bloecke[0].liste.def; delete h6.bloecke[1].liste.def;
LW.nummerierungLeeren();
gleich('gemischt: klassisch, klassisch, dann Definition', zeichen(LW, d6, h6).slice(0, 3), ['1.', 'a)', 'a)']);

/* ---------- CSS: Einzug und hängender Einzug je Ebene ---------- */
var css = LW.vorlagenCss(neuDok());
pruefe('CSS: Ebene 0 padding-left 7mm', css.indexOf('p.lw-b[data-liste][data-def="g"][data-ebene="0"]{padding-left:7mm}') >= 0);
pruefe('CSS: Ebene 1 Zeichen links 7mm, Breite 6mm', css.indexOf('[data-ebene="1"]::before{left:7mm;width:6mm}') >= 0);
pruefe('CSS: Ebene 2 padding-left 19mm', css.indexOf('[data-ebene="2"]{padding-left:19mm}') >= 0);
pruefe('CSS: Ebene 3 (Editor) nimmt die letzte Ebene der Definition', css.indexOf('[data-ebene="3"]{padding-left:19mm}') >= 0);
pruefe('CSS: PDF-Element', css.indexOf('[data-ebene="1"] > .lw-pdf-nr{left:7mm !important;width:6mm !important}') >= 0);
var dOhne = neuDok(); delete dOhne.nummerierungen;
gleich('CSS ohne Sammlung: gleich wie ohne Modul', LW.vorlagenCss(dOhne), ALT.vorlagenCss(dOhne));
d3.nummerierungen.g.ebenen[0].einzug = 3;
pruefe('Definition ändern ändert das CSS', LW.vorlagenCss(d3).indexOf('[data-ebene="0"]{padding-left:9mm}') >= 0);

/* ---------- Modell: anlegen, anwenden, neu beginnen ---------- */
var d7 = LW.neuesDokument('T', 'dokument');
var id1 = LW.nummerierungAnlegen(d7, 'Meine Liste', 'nummer'), id2 = LW.nummerierungAnlegen(d7, '', 'punkt');
gleich('Anlegen (nummer): vier Ebenen im Aussehen der bisherigen Liste', LW.nummerierung(d7, id1).ebenen.map(function (e) { return e.format; }), ['1.', 'a)', 'i.', '1)']);
gleich('Anlegen (punkt): Zeichen der bisherigen Liste', LW.nummerierung(d7, id2).ebenen.map(function (e) { return e.zeichen; }), ['•', '–', '◦', '▪']);
gleich('Name, Vorgabename', [LW.nummerierung(d7, id1).name, LW.nummerierung(d7, id2).name], ['Meine Liste', 'Liste 2']);
gleich('Einzug je Ebene 6 mm', LW.nummerierung(d7, id1).ebenen.map(function (e) { return e.einzug + '/' + e.haengend; }), ['0/6', '6/6', '12/6', '18/6']);
gleich('Liste der Definitionen', LW.nummerierungListe(d7).map(function (n) { return n.id; }).sort(), [id1, id2].sort());
var blk = { id: 'x', typ: 'absatz', vorlage: 'standard', html: 'x', liste: { art: 'punkt', ebene: 1 } };
pruefe('Anwenden gelingt', LW.nummerierungAnwenden(d7, blk, id1) === true);
gleich('Anwenden: def, art folgt der Ebene der Definition, Ebene bleibt', blk.liste, { art: 'nummer', ebene: 1, def: id1 });
LW.nummerierungAnwenden(d7, blk, id2);
gleich('Anwenden einer Punkt-Definition', blk.liste, { art: 'punkt', ebene: 1, def: id2 });
pruefe('Anwenden mit fehlender Definition: false', LW.nummerierungAnwenden(d7, blk, 'nix') === false);
var oL = { id: 'y', typ: 'absatz', vorlage: 'standard', html: '', liste: null };
LW.nummerierungAnwenden(d7, oL, id1);
gleich('Anwenden auf Absatz ohne Liste: Ebene 0', [oL.liste.art, oL.liste.ebene, oL.liste.def], ['nummer', 0, id1]);
pruefe('Neu beginnen an', LW.nummerierungNeuBeginnen(oL, true) && oL.liste.neu === true);
pruefe('Neu beginnen aus (Fortsetzen)', LW.nummerierungNeuBeginnen(oL, false) && !('neu' in oL.liste));
pruefe('Neu beginnen ohne def: false', LW.nummerierungNeuBeginnen({ typ: 'absatz', liste: { art: 'nummer', ebene: 0 } }, true) === false);
gleich('Benutzt', LW.nummerierungBenutzt({ seiten: [{ rahmen: [{ bloecke: [blk, oL] }] }] }, id1), 1);
var dn = JSON.parse(JSON.stringify(d7)); LW.migriere(dn);
gleich('Definitionen überstehen LW.migriere unverändert', dn.nummerierungen, d7.nummerierungen);

/* ---------- DOM-Durchgang mit Attrappe (der Browser selbst ist hier NICHT geprüft) ---------- */
function attrappe(id, attr) {
  var a = {}; Object.keys(attr).forEach(function (k) { a[k] = attr[k]; }); a['data-block'] = id;
  return { a: a, getAttribute: function (k) { return k in a ? a[k] : null; }, setAttribute: function (k, v) { a[k] = String(v); },
    hasAttribute: function (k) { return k in a; }, removeAttribute: function (k) { delete a[k]; }, matches: function () { return false; } };
}
var d8 = neuDok(), h8 = d8.seiten[0].rahmen.filter(function (r) { return r.rolle === 'haupt'; })[0];
var ps = h8.bloecke.filter(function (b) { return b.liste; }).map(function (b) { return attrappe(b.id, { 'data-liste': 'nummer', 'data-ebene': String(b.liste.ebene), 'data-nr': 'alt' }); });
var wurzel = { querySelectorAll: function () { return ps; }, matches: function () { return false; } };
LW.nummerierungLeeren(); LW.nummerierungDom(wurzel, d8);
gleich('DOM: data-nr aus der Definition', ps.map(function (p) { return p.getAttribute('data-nr'); }), ['1.', 'a)', 'b)', '2.']);
gleich('DOM: data-def gesetzt', ps.map(function (p) { return p.getAttribute('data-def'); }), ['g', 'g', 'g', 'g']);
d8.nummerierungen.g.ebenen[1] = { art: 'punkt', zeichen: '–', start: 1, einzug: 7, haengend: 6 };
LW.nummerierungLeeren(); LW.nummerierungDom(wurzel, d8);
gleich('DOM: Definition geändert, Zeichen und data-liste folgen', ps.map(function (p) { return p.getAttribute('data-nr') + p.getAttribute('data-liste'); }), ['1.nummer', '–punkt', '–punkt', '2.nummer']);
h8.bloecke[0].liste.neu = true; LW.nummerierungLeeren(); LW.nummerierungDom(wurzel, d8);
pruefe('DOM: data-neu gesetzt', ps[0].getAttribute('data-neu') === '1' && !ps[1].hasAttribute('data-neu'));
delete d8.nummerierungen; LW.nummerierungLeeren(); LW.nummerierungDom(wurzel, d8);
pruefe('DOM: Definition weg, data-def und data-neu entfernt', ps.every(function (p) { return !p.hasAttribute('data-def') && !p.hasAttribute('data-neu'); }));

/* ---------- Gold: ohne def bleibt alles gleich ---------- */
var GOLD = path.join(P, 'werkzeuge', 'gold', 'dokumente'), anzahlDok = 0, anzahlListen = 0;
fs.readdirSync(GOLD).filter(function (f) { return /\.lernwerk\.json$/.test(f); }).forEach(function (f) {
  var roh = JSON.parse(fs.readFileSync(path.join(GOLD, f), 'utf8')), docs = [];
  (function sammle(x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x.seiten) && x.art) { docs.push(x); return; } Object.keys(x).forEach(function (k) { sammle(x[k]); }); })(roh);
  docs.forEach(function (g, i) {
    anzahlDok++;
    var a = klon(g), b = klon(g);
    try { LW.migriere(a); ALT.migriere(b); } catch (e) { return; }
    gleich('Gold ' + f + ' #' + i + ': Migration gleich', JSON.stringify(a), JSON.stringify(b));
    var mitDef = JSON.stringify(a).indexOf('"def"') >= 0 && !!a.nummerierungen;
    pruefe('Gold ' + f + ' #' + i + ': keine Definition', !mitDef);
    LW.nummerierungLeeren();
    gleich('Gold ' + f + ' #' + i + ': CSS gleich', LW.vorlagenCss(a), ALT.vorlagenCss(b));
    a.seiten.forEach(function (s, si) { (s.rahmen || []).forEach(function (r, ri) {
      if (!r.bloecke || !r.bloecke.some(function (x) { return x && x.liste; })) return;
      anzahlListen++;
      gleich('Gold ' + f + ' #' + i + ' Seite ' + si + ' Rahmen ' + ri + ': Listenzeichen gleich', zeichen(LW, a, r), zeichen(ALT, b, b.seiten[si].rahmen[ri]));
    }); });
  });
});
pruefe('Gold: Dokumente gelesen (' + anzahlDok + ')', anzahlDok > 0);
console.log('Gold: ' + anzahlDok + ' Dokumente, ' + anzahlListen + ' Rahmen mit Listen verglichen');

console.log(fehler ? 'FEHLER: ' + fehler + ' von ' + (ok + fehler) : 'test-nummerierung: alle ' + ok + ' Prüfungen ok');
process.exit(fehler ? 1 : 0);
