/* test-story.js: Test des Story-Modells (K-01a bis K-01c): Schnittstelle, Ansicht rahmen.bloecke, Rückgängig mit Einheit «Story».
   Aufruf: node material-bau/werkzeug/test-story.js   (aus dem Ordner Lernwerkzeug-Ueberarbeitung)
   Lädt src/js/00-kern.js, 06-modell.js und 06b-story.js ohne Browser (kleine Attrappen). Anzeige und Tippen im Browser sind hier NICHT geprüft. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }

var toasts = [], meldungen = [];
var kontext = { console: { log: console.log, warn: function () {}, error: function () {} }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout };
kontext.window = kontext;
vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW;
LW.ui.toast = function (t) { toasts.push(t); };
LW.textAus = function (h) { return String(h || '').replace(/<[^>]*>/g, ''); };
LW.an('doc-geaendert', function (d) { meldungen.push(d); });

function abs(id, t) { return { id: id, typ: 'absatz', vorlage: 'standard', html: t }; }
function neuDok() {
  return { v: 2, id: 'd1', titel: 'T', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {},
    stories: { st_1: { id: 'st_1', art: 'text', rahmen: ['ra', 'rb'], bloecke: [abs('b1', 'Eins'), abs('b2', 'Zwei')] } },
    seiten: [
      { id: 's1', notizen: '', rahmen: [{ id: 'ra', typ: 'text', story: 'st_1', x: 0, y: 0, b: 50, h: 50 }, { id: 'rx', typ: 'text', x: 0, y: 60, b: 50, h: 50, bloecke: [abs('bx', 'Allein')] }] },
      { id: 's2', notizen: '', rahmen: [{ id: 'rb', typ: 'text', story: 'st_1', x: 0, y: 0, b: 50, h: 50 }] }
    ] };
}

/* --- K-01a: Schnittstelle --- */
var d = LW.migriere(neuDok());
var ra = d.seiten[0].rahmen[0], rx = d.seiten[0].rahmen[1], rb = d.seiten[1].rahmen[0];
pruefe('ist: verketteter Rahmen', LW.story.ist(d, ra) === true);
pruefe('ist: einzelner Rahmen', LW.story.ist(d, rx) === false);
gleich('von: implizite Story', JSON.parse(JSON.stringify(LW.story.von(d, rx))), { id: null, bloecke: [abs('bx', 'Allein')], rahmen: ['rx'] });
gleich('von: Story mit zwei Rahmen', LW.story.von(d, rb).rahmen, ['ra', 'rb']);
gleich('rahmenListe in Kettenfolge, mit Seite', LW.story.rahmenListe(d, 'st_1').map(function (x) { return x.rahmen.id + '@' + x.si; }), ['ra@0', 'rb@1']);
pruefe('braucheV3 mit Story', LW.braucheV3(d) === true);
var ohne = LW.migriere({ v: 2, seiten: [{ id: 's', rahmen: [{ id: 'r', typ: 'text', bloecke: [] }] }] });
pruefe('braucheV3 ohne Story', LW.braucheV3(ohne) === false);
pruefe('Dokument ohne Story: bloecke bleibt eigenes Feld', Object.getOwnPropertyDescriptor(ohne.seiten[0].rahmen[0], 'bloecke').enumerable === true);
var luecke = neuDok(); luecke.stories.st_1.rahmen = ['ra', 'weg', 'rb'];
var dl = LW.migriere(luecke);
gleich('fehlender Rahmen wird aus der Kette genommen', dl.stories.st_1.rahmen, ['ra', 'rb']);

/* --- K-01b: Ansicht --- */
gleich('erster Rahmen zeigt alles (noch keine Verteilung)', ra.bloecke.map(function (b) { return b.id; }), ['b1', 'b2']);
gleich('zweiter Rahmen ist leer, solange es keine Verteilung gibt', rb.bloecke.length, 0);
pruefe('Seite als JSON enthält keine Story-Blöcke', JSON.stringify(d.seiten[0]).indexOf('b1') < 0 && JSON.stringify(d.seiten[0]).indexOf('Allein') >= 0);
var warf = false; try { ra.bloecke.push(abs('b9', 'x')); } catch (e) { warf = true; }
pruefe('push auf die Ansicht wirft', warf);
gleich('push hat nichts verändert', d.stories.st_1.bloecke.length, 2);
ra.bloecke = [abs('b1', 'Eins neu')];
gleich('Setter ersetzt den Anteil in der Story', d.stories.st_1.bloecke.map(function (b) { return b.html; }), ['Eins neu']);
rb.bloecke = [abs('b3', 'Drei')];
gleich('Setter am leeren Folgerahmen hängt hinten an', d.stories.st_1.bloecke.map(function (b) { return b.id; }), ['b1', 'b3']);
ra.bloecke[0].html = 'direkt';
gleich('Block-Inhalt bleibt änderbar (gleiche Objekte)', d.stories.st_1.bloecke[0].html, 'direkt');
var n0 = d.stories.st_1.bloecke.length;
var leerRahmen = { id: 'rc', typ: 'text', story: 'st_1' }; d.seiten[1].rahmen.push(leerRahmen); d.stories.st_1.rahmen.push('rc'); LW.story.ansichtAnbringen(d);
leerRahmen.bloecke = [abs('leer', '<br>')]; leerRahmen.bloecke = [abs('leer2', '')];
gleich('Leere Zeile eines leeren Kettenrahmens landet nicht in der Story', d.stories.st_1.bloecke.length, n0);
d.seiten[1].rahmen.pop(); LW.story.ansichtAnbringen(d);
var gespeichert = JSON.parse(JSON.stringify(d));
pruefe('Gespeichertes JSON: Text nur in stories', !gespeichert.seiten[0].rahmen[0].bloecke && gespeichert.stories.st_1.bloecke.length === 2);
var wieder = LW.migriere(gespeichert);
gleich('Neu geladen: Ansicht wieder da', wieder.seiten[0].rahmen[0].bloecke.map(function (b) { return b.id; }), ['b1', 'b3']);
var kopie = JSON.parse(JSON.stringify(ra)); kopie.id = 'rk'; d.seiten[1].rahmen.push(kopie);
LW.story.ansichtAnbringen(d);
pruefe('Kopie eines verketteten Rahmens wird einzelner Rahmen', !kopie.story && Array.isArray(kopie.bloecke) && kopie.bloecke.length === 0);
gleich('Kette bleibt dabei unverändert', d.stories.st_1.rahmen, ['ra', 'rb']);

/* --- K-01c: Rückgängig mit Einheit «Story» --- */
LW.zustand.doc = d = LW.migriere(neuDok());
LW.editor.syncAusDom = null;
LW.verlaufLeeren();
ra = d.seiten[0].rahmen[0];
var t0 = Date.now();
LW.aendern('Tippen', function () { ra.bloecke[0].html = 'E'; }, { tippen: true });
LW.aendern('Tippen', function () { ra.bloecke[0].html = 'Ei'; }, { tippen: true });
LW.aendern('Tippen', function () { ra.bloecke[0].html = 'Ein'; }, { tippen: true });
var st = LW.verlaufStand();
gleich('Tippen in verkettetem Rahmen wird zusammengefasst (1 Schritt)', st.rueck, 1);
var m = meldungen[meldungen.length - 1];
pruefe('Meldung: keine Kopfänderung, Seite der Story wird neu gezeichnet', m.kopf === false && m.seitenIds.indexOf('s1') >= 0 && m.seitenIds.indexOf('s2') >= 0);
LW.rueckgaengig();
gleich('Rückgängig stellt die Story her', d.stories.st_1.bloecke[0].html, 'Eins');
pruefe('Nach Rückgängig: Ansicht wieder angebracht', d.seiten[0].rahmen[0].bloecke[0].html === 'Eins' && !Object.getOwnPropertyDescriptor(d.seiten[0].rahmen[0], 'bloecke').enumerable);
LW.wiederholen();
gleich('Wiederholen', d.seiten[0].rahmen[0].bloecke[0].html, 'Ein');
// Einzelner Rahmen wie bisher
LW.aendern('Tippen', function (doc) { doc.seiten[0].rahmen[1].bloecke[0].html = 'Allein!'; }, { tippen: true });
LW.rueckgaengig();
gleich('Einzelner Rahmen: Rückgängig wie bisher', d.seiten[0].rahmen[1].bloecke[0].html, 'Allein');
// Story löschen und zurück
LW.aendern('Seite löschen', function (doc) { doc.seiten.splice(1, 1); doc.seiten[0].rahmen.splice(0, 1); delete doc.stories; });
pruefe('Story weg', !d.stories);
LW.rueckgaengig();
pruefe('Rückgängig bringt Seite und Story zurück', d.seiten.length === 2 && d.stories && d.stories.st_1.bloecke.length === 2 && d.seiten[1].rahmen[0].bloecke.length === 0 && d.seiten[0].rahmen[0].bloecke.length === 2);
// mit opt.seiten: nur Stories dieser Seiten
LW.aendern('Seite 1', function (doc) { doc.seiten[0].rahmen[0].bloecke[0].html = 'S'; }, { seiten: ['s1'] });
LW.rueckgaengig();
gleich('opt.seiten: Story mit Rahmen auf der Seite wird mit aufgenommen', d.stories.st_1.bloecke[0].html, 'Ein');
// Fehler im Befehl: Story auf Vorher-Stand
LW.aendern('Fehler', function (doc) { doc.stories.st_1.bloecke.push(abs('z', 'z')); doc.stories.st_2 = { id: 'st_2', rahmen: [], bloecke: [abs('q', 'q')] }; throw new Error('absichtlich'); });
pruefe('Fehler: Story zurück, neue Story weg', d.stories.st_1.bloecke.length === 2 && !d.stories.st_2);
// Ohne Stories: Abbild unverändert gegenüber früher (kein stories-Feld entsteht)
LW.zustand.doc = d = LW.migriere({ v: 2, id: 'd2', seiten: [{ id: 's', rahmen: [{ id: 'r', typ: 'text', bloecke: [abs('a', 'x')] }] }] });
LW.verlaufLeeren();
LW.aendern('Tippen', function (doc) { doc.seiten[0].rahmen[0].bloecke[0].html = 'y'; }, { tippen: true });
LW.rueckgaengig();
pruefe('Dokument ohne Story: Rückgängig wie bisher, kein stories-Feld', d.seiten[0].rahmen[0].bloecke[0].html === 'x' && !('stories' in d));
gleich('v bleibt 2', d.v, 2);

/* --- K-01d: Kopie und Rückweg als Modell 2 --- */
var dk = LW.migriere(neuDok());
var kk = LW.story.kopie(dk);
gleich('kopie: verketteter Rahmen hat seine Blöcke als Feld', kk.seiten[0].rahmen[0].bloecke.map(function (b) { return b.id; }), ['b1', 'b2']);
pruefe('kopie: Stories bleiben', kk.stories && kk.stories.st_1.rahmen.length === 2);
var v2 = LW.alsV2(dk);
pruefe('alsV2: keine Stories, v 2', !v2.stories && v2.v === 2);
pruefe('alsV2: kein Rahmen trägt story', v2.seiten.every(function (s) { return s.rahmen.every(function (r) { return !r.story; }); }));
gleich('alsV2: erster Rahmen hat den Text', v2.seiten[0].rahmen[0].bloecke.map(function (b) { return b.html; }), ['Eins', 'Zwei']);
gleich('alsV2: zweiter Rahmen leer (noch keine Verteilung)', v2.seiten[1].rahmen[0].bloecke, []);
pruefe('alsV2: Original unverändert', dk.stories && dk.seiten[0].rahmen[0].story === 'st_1');
var waise = LW.migriere(neuDok()); waise.seiten[0].rahmen.splice(0, 1); waise.seiten[1].rahmen.splice(0, 1); LW.story.ansichtAnbringen(waise);
var v2w = LW.alsV2(waise);
pruefe('alsV2: Story ohne Rahmen landet als neuer Rahmen auf Seite 1', v2w.seiten[0].rahmen.some(function (r) { return r.bloecke && r.bloecke.length === 2 && r.bloecke[0].html === 'Eins'; }));
var ohneK = LW.migriere({ v: 2, seiten: [{ id: 's', rahmen: [{ id: 'r', typ: 'text', bloecke: [abs('a', 'x')] }] }] });
gleich('kopie ohne Stories = JSON-Kopie', LW.story.kopie(ohneK), JSON.parse(JSON.stringify(ohneK)));

/* --- K-02a: Verketten, Entketten, Rahmen entfernen, Auflösen --- */
function werfe(name, fn, teil) {
  var msg = null; try { fn(); } catch (e) { msg = String(e.message || e); }
  pruefe(name + ' (wirft «' + teil + '»' + (msg === null ? ', warf nicht' : ', warf: ' + msg) + ')', msg !== null && msg.indexOf(teil) >= 0);
}
function kDok(art) {
  var tr = function (id, bl, extra) { var r = { id: id, typ: 'text', x: 0, y: 0, b: 50, h: 50, bloecke: bl }; for (var k in (extra || {})) r[k] = extra[k]; return r; };
  return LW.migriere({ v: 2, id: 'dk', titel: 'K', art: art || 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {},
    seiten: [
      { id: 'k1', notizen: '', rahmen: [tr('a', [abs('ba', 'A')]), tr('b', [abs('bb', 'B1'), abs('bb2', 'B2')]), tr('bild', [], { typ: 'bild' })] },
      { id: 'k2', notizen: '', rahmen: [tr('c', [abs('bc', ''), abs('bc1', 'C'), abs('bc2', '<br>')]), tr('d', [abs('bd', 'D')]), tr('e', [abs('be', 'E')]), tr('m', [abs('bm', 'M')], { vonMuster: 'mx' })] }
    ] });
}
function ids(bl) { return bl.map(function (b) { return b.id; }); }
function rahmenVon(dk, id) { var r = null; dk.seiten.forEach(function (s) { s.rahmen.forEach(function (x) { if (x.id === id) r = x; }); }); return r; }
LW.zustand.doc = d = kDok(); LW.verlaufLeeren();
var S2 = LW.story;
pruefe('verketten, entkettenNach, rahmenEntfernt, aufloesen sind Funktionen', ['verketten', 'entkettenNach', 'rahmenEntfernt', 'aufloesen'].every(function (n) { return typeof S2[n] === 'function'; }));

LW.aendern('Verketten', function (doc) { S2.verketten(doc, 'a', 'b'); });
var sid = rahmenVon(d, 'a').story;
pruefe('verketten a→b: Story angelegt', !!sid && d.stories[sid].art === 'text' && rahmenVon(d, 'b').story === sid);
gleich('Kette a, b', d.stories[sid].rahmen, ['a', 'b']);
gleich('Text a dann b', ids(d.stories[sid].bloecke), ['ba', 'bb', 'bb2']);
gleich('erster Rahmen zeigt alles', ids(rahmenVon(d, 'a').bloecke), ['ba', 'bb', 'bb2']);
gleich('Folgerahmen leer', rahmenVon(d, 'b').bloecke.length, 0);
pruefe('Seite als JSON ohne Story-Text', JSON.stringify(d.seiten[0]).indexOf('B1') < 0);
LW.aendern('Verketten', function (doc) { S2.verketten(doc, 'b', 'c'); });
gleich('Kette a, b, c', d.stories[sid].rahmen, ['a', 'b', 'c']);
gleich('Text von c angehängt, leere Zeilen von c weg', ids(d.stories[sid].bloecke), ['ba', 'bb', 'bb2', 'bc1']);
LW.rueckgaengig();
gleich('Rückgängig: Kette a, b', d.stories[sid].rahmen, ['a', 'b']);
pruefe('Rückgängig: c hat seinen Text wieder', !rahmenVon(d, 'c').story && ids(rahmenVon(d, 'c').bloecke).join() === 'bc,bc1,bc2');
LW.rueckgaengig();
pruefe('Rückgängig bis vorher: keine Story, a hat eigenen Text', !d.stories && !rahmenVon(d, 'a').story && rahmenVon(d, 'a').bloecke[0].html === 'A' && Object.getOwnPropertyDescriptor(rahmenVon(d, 'a'), 'bloecke').enumerable);
LW.wiederholen(); LW.wiederholen();
gleich('Wiederholen: Kette a, b, c', d.stories[sid].rahmen, ['a', 'b', 'c']);
gleich('Wiederholen: Text', ids(d.stories[sid].bloecke), ['ba', 'bb', 'bb2', 'bc1']);

/* Fehler */
var vorher = JSON.stringify(d);
werfe('Zyklus c→a', function () { S2.verketten(d, 'c', 'a'); }, 'Kreis');
werfe('Zyklus c→b', function () { S2.verketten(d, 'c', 'b'); }, 'Kreis');
werfe('nur am Kettenende (a→d)', function () { S2.verketten(d, 'a', 'd'); }, 'Ende der Kette');
werfe('Rahmen mit sich selbst', function () { S2.verketten(d, 'd', 'd'); }, 'sich selbst');
werfe('Objekt als Quelle', function () { S2.verketten(d, 'bild', 'd'); }, 'Textrahmen');
werfe('Objekt als Ziel', function () { S2.verketten(d, 'c', 'bild'); }, 'Textrahmen');
werfe('Musterelement (Rahmen mit vonMuster)', function () { S2.verketten(d, 'c', 'm'); }, 'Muster');
werfe('Rahmen nicht auf einer Seite (Musterelement im Master)', function () { S2.verketten(d, 'c', 'gibtsnicht'); }, 'nicht gefunden');
LW.zustand.doc = d;
pruefe('Fehler ändern nichts', JSON.stringify(d) === vorher);
var lp = kDok(); lp.seiten[1].lp = true;
werfe('Lernpfad-Seite als Ziel', function () { S2.verketten(lp, 'a', 'd'); }, 'Lernpfad');
werfe('Lernpfad-Seite als Quelle', function () { S2.verketten(lp, 'd', 'a'); }, 'Lernpfad');
var pr = kDok('praesentation'); rahmenVon(pr, 'd').rolle = 'haupt';
werfe('Haupt-Platzhalter in Präsentation', function () { S2.verketten(pr, 'a', 'd'); }, 'Haupt');
var pr2 = kDok('praesentation');
S2.verketten(pr2, 'a', 'd');
gleich('Präsentation: Verketten über Seiten ist erlaubt', pr2.stories[rahmenVon(pr2, 'a').story].rahmen, ['a', 'd']);
var dok2 = kDok(); rahmenVon(dok2, 'd').rolle = 'haupt';
S2.verketten(dok2, 'a', 'd');
pruefe('Dokument: Rahmen mit Rolle haupt ist nicht verboten', !!rahmenVon(dok2, 'd').story);

/* Ketten zusammenfügen: Ziel muss ein Kettenanfang sein */
var m = kDok();
S2.verketten(m, 'a', 'b'); S2.verketten(m, 'd', 'e');
werfe('Ziel in der Mitte einer Kette', function () { S2.verketten(m, 'b', 'e'); }, 'Anfang');
S2.verketten(m, 'b', 'd');
gleich('Kette an Kette: alle Rahmen in Folge', m.stories[rahmenVon(m, 'a').story].rahmen, ['a', 'b', 'd', 'e']);
gleich('Kette an Kette: nur noch eine Story', Object.keys(m.stories).length, 1);
gleich('Kette an Kette: Text in Folge', ids(m.stories[rahmenVon(m, 'a').story].bloecke), ['ba', 'bb', 'bb2', 'bd', 'be']);
pruefe('Kette an Kette: e zeigt Story', rahmenVon(m, 'e').story === rahmenVon(m, 'a').story);

/* Rahmen entfernen: Text fliesst weiter */
var r1 = kDok(); S2.verketten(r1, 'a', 'b'); S2.verketten(r1, 'b', 'c');
var sidr = rahmenVon(r1, 'a').story, tx = ids(r1.stories[sidr].bloecke);
r1.seiten[1].rahmen.splice(0, 1); S2.rahmenEntfernt(r1, 'c'); S2.ansichtAnbringen(r1);
gleich('c gelöscht: Kette a, b', r1.stories[sidr].rahmen, ['a', 'b']);
gleich('c gelöscht: Text bleibt ganz erhalten', ids(r1.stories[sidr].bloecke), tx);
r1.seiten[0].rahmen.splice(1, 1); S2.rahmenEntfernt(r1, 'b'); S2.ansichtAnbringen(r1);
pruefe('b gelöscht: nur noch a, Story aufgelöst, Text in a', !r1.stories && !rahmenVon(r1, 'a').story && ids(rahmenVon(r1, 'a').bloecke).join() === tx.join());
var r2 = kDok(); S2.verketten(r2, 'a', 'b'); S2.verketten(r2, 'b', 'd');
S2.rahmenEntfernt(r2, 'a');
gleich('Erster Rahmen entfernt (noch auf der Seite): Kette b, d', r2.stories[rahmenVon(r2, 'b').story].rahmen, ['b', 'd']);
pruefe('Entfernter Rahmen ist einzeln und leer', !rahmenVon(r2, 'a').story && Array.isArray(rahmenVon(r2, 'a').bloecke) && rahmenVon(r2, 'a').bloecke.length === 0);
gleich('Text fliesst: b zeigt jetzt alles', ids(rahmenVon(r2, 'b').bloecke), ['ba', 'bb', 'bb2', 'bd']);
pruefe('rahmenEntfernt für Rahmen ohne Kette: nichts', S2.rahmenEntfernt(r2, 'e') === false);
var r3 = kDok(); S2.verketten(r3, 'a', 'b'); r3.seiten[0].rahmen.splice(0, 2); S2.rahmenEntfernt(r3, 'a'); S2.rahmenEntfernt(r3, 'b');
pruefe('Alle Rahmen entfernt: Text bleibt in der Story (für Rückgängig)', Object.keys(r3.stories).length === 1 && r3.stories[Object.keys(r3.stories)[0]].bloecke.length === 3);

/* Entketten: Text bleibt vorne */
var e1 = kDok(); S2.verketten(e1, 'a', 'b'); S2.verketten(e1, 'b', 'c');
var txe = ids(e1.stories[rahmenVon(e1, 'a').story].bloecke);
S2.entkettenNach(e1, 'a');
pruefe('entketten nach a: Story weg, Text ganz in a', !e1.stories && !rahmenVon(e1, 'a').story && ids(rahmenVon(e1, 'a').bloecke).join() === txe.join());
pruefe('entketten nach a: b und c leer, einzeln', ['b', 'c'].every(function (i) { var r = rahmenVon(e1, i); return !r.story && Array.isArray(r.bloecke) && r.bloecke.length === 0; }));
var e2 = kDok(); S2.verketten(e2, 'a', 'b'); S2.verketten(e2, 'b', 'c');
var se = rahmenVon(e2, 'a').story;
S2.entkettenNach(e2, 'b');
gleich('entketten nach b: Kette a, b mit ganzem Text', [e2.stories[se].rahmen, ids(e2.stories[se].bloecke)], [['a', 'b'], txe]);
pruefe('entketten nach b: c leer und einzeln', !rahmenVon(e2, 'c').story && rahmenVon(e2, 'c').bloecke.length === 0);
werfe('entketten am Kettenende', function () { S2.entkettenNach(e2, 'b'); }, 'Folgerahmen');
werfe('entketten ohne Kette', function () { S2.entkettenNach(e2, 'd'); }, 'Folgerahmen');
/* aufloesen */
werfe('aufloesen mit mehreren Rahmen', function () { S2.aufloesen(e2, se); }, 'mehrere');
var e3 = kDok(); S2.verketten(e3, 'a', 'b'); var s3 = rahmenVon(e3, 'a').story;
e3.stories[s3].rahmen = ['a']; S2.ansichtAnbringen(e3);
pruefe('aufloesen: ein Rahmen, Story weg, Blöcke zurück', S2.aufloesen(e3, s3) === true && !e3.stories && ids(rahmenVon(e3, 'a').bloecke).join() === 'ba,bb,bb2');
pruefe('aufloesen: Rahmen hat wieder eigenes Feld bloecke', Object.getOwnPropertyDescriptor(rahmenVon(e3, 'a'), 'bloecke').enumerable === true);
/* alles in LW.aendern, mit Rückgängig */
LW.zustand.doc = d = kDok(); LW.verlaufLeeren();
LW.aendern('v', function (doc) { S2.verketten(doc, 'a', 'b'); S2.verketten(doc, 'b', 'c'); });
LW.aendern('e', function (doc) { S2.entkettenNach(doc, 'a'); });
pruefe('aendern: entketten ergibt Einzelrahmen', !d.stories && rahmenVon(d, 'a').bloecke.length === 4);
LW.rueckgaengig();
gleich('Rückgängig nach Entketten: Kette wieder da', d.stories[rahmenVon(d, 'a').story].rahmen, ['a', 'b', 'c']);
LW.aendern('l', function (doc) { doc.seiten[1].rahmen.splice(0, 1); S2.rahmenEntfernt(doc, 'c'); });
gleich('aendern: c gelöscht, Kette a, b', d.stories[rahmenVon(d, 'a').story].rahmen, ['a', 'b']);
LW.rueckgaengig();
gleich('Rückgängig: c wieder in der Kette', d.stories[rahmenVon(d, 'a').story].rahmen, ['a', 'b', 'c']);

/* --- K-06a: Transaktionen --- */
LW.zustand.doc = d = LW.migriere({ v: 2, id: 'd3', seiten: [{ id: 's', rahmen: [{ id: 'r', typ: 'text', bloecke: [abs('a', 'x')] }] }, { id: 't', rahmen: [{ id: 'q', typ: 'text', bloecke: [abs('c', 'u')] }] }] });
LW.verlaufLeeren();
LW.aendern('Eins', function (doc) { doc.seiten[0].rahmen[0].bloecke[0].html = '1'; });
LW.aendern('Zwei', function (doc) { doc.seiten[1].rahmen[0].bloecke[0].html = '2'; });
gleich('ohne Transaktion: zwei Schritte', LW.verlaufStand().rueck, 2);
LW.verlaufLeeren();
var tr = LW.transaktion('Beides', function () {
  LW.aendern('Eins', function (doc) { doc.seiten[0].rahmen[0].bloecke[0].html = 'A'; });
  LW.transaktion('innen', function () { LW.aendern('Zwei', function (doc) { doc.seiten[1].rahmen[0].bloecke[0].html = 'B'; }, { seiten: ['t'] }); });
  return 'fertig';
});
gleich('Transaktion: Rückgabe von fn', tr, 'fertig');
gleich('Transaktion: ein Schritt mit dem äusseren Titel', [LW.verlaufStand().rueck, LW.verlaufStand().letzter], [1, 'Beides']);
LW.rueckgaengig();
gleich('Transaktion: ein ⌘Z nimmt beides zurück', [d.seiten[0].rahmen[0].bloecke[0].html, d.seiten[1].rahmen[0].bloecke[0].html], ['1', '2']);
var tr2 = LW.transaktion('Kaputt', function () {
  LW.aendern('Eins', function (doc) { doc.seiten[0].rahmen[0].bloecke[0].html = 'X'; });
  LW.aendern('Zwei', function () { throw new Error('absichtlich'); });
});
gleich('Transaktion mit Fehler: false, alles zurück, kein Schritt', [tr2, d.seiten[0].rahmen[0].bloecke[0].html, LW.verlaufStand().rueck], [false, '1', 0]);
pruefe('nach der Transaktion wieder normale Schritte', LW.aendern('Drei', function (doc) { doc.seiten[0].rahmen[0].bloecke[0].html = '3'; }) && LW.verlaufStand().rueck === 1);

console.log(ok + ' Prüfungen bestanden, ' + fehler + ' fehlgeschlagen.');
process.exit(fehler ? 1 : 0);
