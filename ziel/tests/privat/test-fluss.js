/* test-fluss.js: Test der Verteilung einer Story auf ihre Rahmen (K-02b), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-fluss.js   (aus dem Ordner Lernwerkzeug-Ueberarbeitung)
   Geprüft wird die Buchhaltung (Anzahl Blöcke je Rahmen, Ansicht rahmen.bloecke, Schreiben über den Setter).
   Das Messen im DOM (wie viel in einen Rahmen passt) ist hier NICHT geprüft, nur im Browser. */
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
['00-kern.js', '06-modell.js', '06b-story.js', '06c-kaskade.js', '10d-fluss.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW;

function abs(id) { return { id: id, typ: 'absatz', vorlage: 'standard', html: id }; }
function ids(a) { return Array.prototype.map.call(a, function (b) { return b.id; }); }
function neuDok() {
  return { v: 2, id: 'd1', titel: 'T', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {},
    stories: { st_1: { id: 'st_1', art: 'text', rahmen: ['ra', 'rb', 'rc'], bloecke: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].map(abs) } },
    seiten: [
      { id: 's1', notizen: '', rahmen: [{ id: 'ra', typ: 'text', story: 'st_1', x: 0, y: 0, b: 50, h: 50 }, { id: 'rb', typ: 'text', story: 'st_1', x: 0, y: 60, b: 50, h: 50 }] },
      { id: 's2', notizen: '', rahmen: [{ id: 'rc', typ: 'text', story: 'st_1', x: 0, y: 0, b: 50, h: 50 }] }
    ] };
}

pruefe('LW.fluss vorhanden', !!(LW.fluss && LW.fluss.teil && LW.fluss.ungueltig && LW.fluss.verteile && LW.fluss.uebersatz));

var d = LW.migriere(neuDok());
LW.zustand.doc = d;
var ra = d.seiten[0].rahmen[0], rb = d.seiten[0].rahmen[1], rc = d.seiten[1].rahmen[0];

/* Vor dem ersten Verteilen: alles im ersten Rahmen */
gleich('vorher: alles in Rahmen 1', ids(ra.bloecke), ['b1', 'b2', 'b3', 'b4', 'b5', 'b6']);
gleich('vorher: Rahmen 2 leer', ids(rb.bloecke), []);
gleich('vorher: letzter Rahmen leer', ids(rc.bloecke), []);

/* Verteilung setzen (so, wie das Messen sie liefert): 2 / 3 / Rest */
LW.fluss.setze('st_1', { ra: 2, rb: 3, rc: 1 }, 0);
gleich('teil Rahmen 1', LW.fluss.teil('st_1', 'ra'), [0, 2]);
gleich('teil Rahmen 2', LW.fluss.teil('st_1', 'rb'), [2, 5]);
gleich('Ansicht Rahmen 1', ids(ra.bloecke), ['b1', 'b2']);
gleich('Ansicht Rahmen 2', ids(rb.bloecke), ['b3', 'b4', 'b5']);
gleich('Ansicht letzter Rahmen bekommt den Rest', ids(rc.bloecke), ['b6']);

/* Tippen in Rahmen 1 (neuer Absatz): Rahmen 2 und 3 behalten ihre Blöcke */
ra.bloecke = [abs('b1'), abs('n1'), abs('b2')];
gleich('Story nach Einfügen in Rahmen 1', ids(d.stories.st_1.bloecke), ['b1', 'n1', 'b2', 'b3', 'b4', 'b5', 'b6']);
gleich('Rahmen 1 zeigt den neuen Absatz', ids(ra.bloecke), ['b1', 'n1', 'b2']);
gleich('Rahmen 2 unverändert', ids(rb.bloecke), ['b3', 'b4', 'b5']);
gleich('letzter Rahmen unverändert', ids(rc.bloecke), ['b6']);

/* Danach liest der Editor Rahmen 2 zurück (gleiche Seite, gleicher Schritt): ersetzt genau seinen Anteil */
rb.bloecke = [abs('b3'), abs('b5')];
gleich('Löschen in Rahmen 2', ids(d.stories.st_1.bloecke), ['b1', 'n1', 'b2', 'b3', 'b5', 'b6']);
gleich('letzter Rahmen danach', ids(rc.bloecke), ['b6']);

/* Schreiben im letzten Rahmen hängt hinten an */
rc.bloecke = [abs('b6'), abs('n2')];
gleich('Anhängen im letzten Rahmen', ids(d.stories.st_1.bloecke), ['b1', 'n1', 'b2', 'b3', 'b5', 'b6', 'n2']);

/* Übersatz */
LW.fluss.setze('st_1', { ra: 3, rb: 2, rc: 2 }, 1);
pruefe('Übersatz zählt', LW.fluss.uebersatz('st_1') === 1);
gleich('letzter Rahmen trägt den Übersatz in der Ansicht', ids(rc.bloecke), ['b6', 'n2']);

/* Unbekannte Story und Rahmen ausserhalb der Kette */
pruefe('teil: fremder Rahmen = null', LW.fluss.teil('st_1', 'rx') === null);
pruefe('teil: fremde Story = null', LW.fluss.teil('st_x', 'ra') === null);

/* Schreiben in einen leeren Folgerahmen, bevor je verteilt wurde: kein Doppel, Rahmen 1 behält alles */
var d2 = LW.migriere(neuDok()); LW.zustand.doc = d2; LW.fluss.vergiss();
var a2 = d2.seiten[0].rahmen[0], b2 = d2.seiten[0].rahmen[1];
b2.bloecke = [abs('x1')];
gleich('leerer Folgerahmen beschrieben: hinten angehängt', ids(d2.stories.st_1.bloecke), ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'x1']);
gleich('Rahmen 1 behält alles', ids(a2.bloecke), ['b1', 'b2', 'b3', 'b4', 'b5', 'b6']);
gleich('Folgerahmen zeigt seinen Text', ids(b2.bloecke), ['x1']);

/* Kopie trägt die sichtbaren Anteile */
var k = LW.story.kopie(d2);
gleich('Kopie: Rahmen 2 als echtes Feld', ids(k.seiten[0].rahmen[1].bloecke), ['x1']);

/* Rückgängig: Verteilung wird nicht gespeichert */
pruefe('Verteilung nicht im JSON', JSON.stringify(d2).indexOf('anzahl') < 0);

/* --- K-04a: Umbruchregeln (F.grenze: von k gemessenen Blöcken ab pos bleiben so viele) --- */
var dv = { vorlagen: LW.standardVorlagen() };
function bk(id, vorlage, u) { var b = abs(id); b.vorlage = vorlage || 'standard'; if (u) b.umbruch = u; return b; }
var G = LW.fluss.grenze;
pruefe('Vorgabe: Überschrift 1 hält zusammen', LW.umbruch(dv, bk('x', 'u1')).keepNext === true);
pruefe('Vorgabe: Standard hält nicht zusammen', LW.umbruch(dv, bk('x')).keepNext === false);
pruefe('alte Vorlagen ohne Feld umbruch: Vorgabe der Standardvorlage', LW.umbruch({ vorlagen: { u2: { id: 'u2', art: 'absatz' } } }, bk('x', 'u2')).keepNext === true);
pruefe('direkt am Absatz schlägt Vorlage', LW.umbruch(dv, bk('x', 'u1', { keepNext: false })).keepNext === false);
var t1 = [bk('a'), bk('b'), bk('h', 'u1'), bk('c')];
pruefe('Überschrift als letzter Block wandert mit (3 passen -> 2)', G(dv, t1, 0, 3) === 2);
pruefe('alles passt: keine Änderung', G(dv, t1, 0, 4) === 4);
var t2 = [bk('a'), bk('h1', 'u1'), bk('h2', 'u2'), bk('h3', 'u3'), bk('c')];
pruefe('Kette aus drei Überschriften wandert ganz', G(dv, t2, 0, 4) === 1);
var t3 = [bk('h1', 'u1'), bk('h2', 'u2'), bk('c')];
pruefe('Kette füllt den Rahmen vom Anfang: Regel aufgegeben', G(dv, t3, 0, 2) === 2);
var t4 = [bk('a'), bk('b'), bk('c', null, { seiteVorher: true }), bk('d')];
pruefe('Seitenumbruch davor beendet den Rahmen', G(dv, t4, 0, 4) === 2);
pruefe('Seitenumbruch davor am Rahmenanfang wirkt nicht', G(dv, t4, 2, 2) === 2);
var t5 = [bk('a'), bk('h', 'u1'), bk('c', null, { seiteVorher: true })];
pruefe('Seitenumbruch davor gewinnt über nicht trennen', G(dv, t5, 0, 3) === 2);
pruefe('mindestens ein Block', G(dv, [bk('h', 'u1'), bk('c')], 0, 1) === 1);
LW.fluss.regeln = false; pruefe('Regeln abschaltbar', G(dv, t1, 0, 3) === 3); LW.fluss.regeln = true;
pruefe('Befehle vorhanden', !!(LW.befehle['absatz.seitenumbruch'] && LW.befehle['absatz.zusammenhalten']));

/* --- K-03a: Hauptstory bilden und auflösen --- */
function hdok() {
  function h(id, bl) { return { id: id, typ: 'text', rolle: 'haupt', x: 25, y: 20, b: 160, h: 250, bloecke: bl.map(abs) }; }
  return LW.migriere({ v: 2, id: 'd3', titel: 'T', art: 'dokument', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {},
    seiten: [ { id: 'p1', notizen: '', rahmen: [h('h1', ['a1', 'a2'])] }, { id: 'p2', notizen: '', lp: { art: 'x' }, rahmen: [h('h2', ['l1'])] }, { id: 'p3', notizen: '', rahmen: [h('h3', ['c1', 'c2'])] } ] });
}
var d3 = hdok(); LW.zustand.doc = d3; LW.fluss.vergiss();
var erg = LW.story.hauptstoryBilden(d3);
var hs = LW.story.hauptstory(d3);
gleich('Hauptstory: Rahmen ohne Lernpfad-Seite', hs.rahmen, ['h1', 'h3']);
gleich('Hauptstory: Blöcke in Seitenfolge', ids(hs.bloecke), ['a1', 'a2', 'c1', 'c2']);
pruefe('Hauptstory: Seite 3 beginnt mit Seitenumbruch (vom Fluss gesetzt)', hs.bloecke[2].umbruch && hs.bloecke[2].umbruch.seiteVorher === true && hs.bloecke[2].umbruch.ausFluss === true);
pruefe('Hauptstory: doc.fluss an', d3.fluss === 'an' && erg.seiten === 2);
gleich('Lernpfad-Seite unverändert', ids(d3.seiten[1].rahmen[0].bloecke), ['l1']);
var zweimal = false; try { LW.story.hauptstoryBilden(d3); } catch (e) { zweimal = true; }
pruefe('zweimal einschalten wirft', zweimal);
LW.fluss.setze(hs.id, { h1: 2, h3: 2 }, 0);
LW.story.hauptstoryAufloesen(d3);
gleich('Auflösen: Seite 1 behält ihre Blöcke', ids(d3.seiten[0].rahmen[0].bloecke), ['a1', 'a2']);
gleich('Auflösen: Seite 3 behält ihre Blöcke', ids(d3.seiten[2].rahmen[0].bloecke), ['c1', 'c2']);
pruefe('Auflösen: vom Fluss gesetzter Seitenumbruch weg', !d3.seiten[2].rahmen[0].bloecke[0].umbruch);
pruefe('Auflösen: keine Stories, fluss aus', !d3.stories && d3.fluss === 'aus');
var d4 = hdok(); LW.zustand.doc = d4; LW.fluss.vergiss();
LW.story.hauptstoryBilden(d4, { voll: { p1: true } });
pruefe('Übervolle Vorseite: kein Seitenumbruch, Rest fliesst weiter', !LW.story.hauptstory(d4).bloecke[2].umbruch);
var d5 = hdok(); d5.art = 'praesentation'; var praes = false; try { LW.story.hauptstoryBilden(d5); } catch (e) { praes = true; }
pruefe('Präsentation: kein Textfluss', praes);
pruefe('Befehle Textfluss vorhanden', !!(LW.befehle['fluss.einschalten'] && LW.befehle['fluss.ausschalten']));

/* --- NX-01: fluss.verbinden (Sperren und Vorbedingungen; Vorschau und Klick nur im Browser geprüft) --- */
pruefe('Befehl fluss.verbinden vorhanden', !!LW.befehle['fluss.verbinden']);
var BV = LW.befehle['fluss.verbinden'];
function grundMit(doc, modus) { LW.zustand.doc = doc; LW.zustand.modus = modus || 'bearbeiten'; var g = BV.aktiv(); return g; }
pruefe('verbinden: altes Dokument ohne Fluss ist erlaubt', grundMit(hdok()) === true);
var dl = hdok(); dl.lernpfad = { x: 1 };
pruefe('verbinden: Lernpfad gesperrt mit Grund', /Lernpfad/.test(String(grundMit(dl))));
var dp = hdok(); dp.art = 'praesentation';
pruefe('verbinden: Präsentation gesperrt mit Grund', /Präsentation/.test(String(grundMit(dp))));
var dh = hdok(); LW.story.hauptstoryBilden(dh);
pruefe('verbinden: schon verbunden gesperrt mit Grund', /schon/.test(String(grundMit(dh))));
pruefe('verbinden: Modus Lernende gesperrt', typeof grundMit(hdok(), 'lernende') === 'string');
var dk = hdok(); dk.seiten.forEach(function (s) { s.lp = { art: 'x' }; });
pruefe('verbinden: ohne Haupttext gesperrt mit Grund', /Haupttext/.test(String(grundMit(dk))));
LW.zustand.modus = 'bearbeiten';

/* --- NX-03: LW.rahmenBloecke --- */
var dr = hdok(); LW.zustand.doc = dr;
gleich('rahmenBloecke: einzelner Rahmen', ids(LW.rahmenBloecke(dr.seiten[0].rahmen[0])), ['a1', 'a2']);
LW.story.hauptstoryBilden(dr); LW.fluss.setze(LW.story.hauptstory(dr).id, { h1: 1, h3: 3 }, 0);
gleich('rahmenBloecke: Kette, Anteil des ersten Rahmens', ids(LW.rahmenBloecke(dr.seiten[0].rahmen[0], dr)), ['a1']);
gleich('rahmenBloecke: Kette, letzter Rahmen zeigt den Rest', ids(LW.rahmenBloecke(dr.seiten[2].rahmen[0])), ['a2', 'c1', 'c2']);
var ko = LW.story.kopie(dr);
gleich('rahmenBloecke: Kopie liest das echte Feld', ids(LW.rahmenBloecke(ko.seiten[0].rahmen[0], ko)), ['a1']);
gleich('rahmenBloecke: null und Rahmen ohne Blöcke', [LW.rahmenBloecke(null), LW.rahmenBloecke({ id: 'x', typ: 'form' })], [[], []]);
var kopieSchreiben = dr.seiten[0].rahmen[0], nb = LW.rahmenBloecke(kopieSchreiben).slice(); nb.push(abs('neu'));
kopieSchreiben.bloecke = nb;
gleich('Schreibmuster: Kopie ändern, dann r.bloecke = n (Story bekommt den Block)', ids(LW.story.hauptstory(dr).bloecke), ['a1', 'neu', 'a2', 'c1', 'c2']);
var einge = false; try { 'use strict'; LW.rahmenBloecke(dr.seiten[0].rahmen[0]).push(abs('x')); } catch (e) { einge = true; }
pruefe('Ansicht ist eingefroren (push wirft)', einge);


/* «Neue Seite» im Textfluss (11-seiten.js LW.flussNeueSeite): ein leerer Absatz mit «Seitenumbruch davor» in der Hauptstory, kein eigener Rahmen.
   Die Funktionen stehen in 11-seiten.js (braucht sonst das DOM): nur diese Auszüge aus der Datei holen. */
(function () {
  var q = fs.readFileSync(path.join(P, 'src', 'js', '11-seiten.js'), 'utf8');
  var a = /  var FLUSS_SPERRE[\s\S]*?\n  LW\.seitenFluss = [^\n]*\n/.exec(q), b = /  LW\.flussNeueSeite = function[\s\S]*?\n  \};\n/.exec(q);
  if (!a || !b) { pruefe('11-seiten.js: flussStory und LW.flussNeueSeite gefunden', false); return; }
  vm.runInContext('(function(){var LW=window.LW;' + a[0] + b[0] + '})();', kontext, { filename: '11-seiten.js (Auszug)' });
  var dn = LW.migriere({ v: 3, id: 'dn', titel: 'T', art: 'dokument', fluss: 'an', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: {},
    stories: { st_n: { id: 'st_n', art: 'haupt', rahmen: ['na', 'nb'], bloecke: ['x1', 'x2', 'x3', 'x4'].map(abs) } },
    seiten: [{ id: 'sn1', notizen: '', rahmen: [{ id: 'na', typ: 'text', rolle: 'haupt', story: 'st_n', x: 20, y: 20, b: 170, h: 250 }] },
             { id: 'sn2', notizen: '', rahmen: [{ id: 'nb', typ: 'text', rolle: 'haupt', story: 'st_n', x: 20, y: 20, b: 170, h: 250 }] }] });
  LW.zustand.doc = dn; 
  var st = LW.story.hauptstory(dn); LW.fluss.setze(st.id, { na: 2, nb: 2 }, 0);
  var nid = LW.flussNeueSeite(dn, 'x1', 'sn1');
  pruefe('Fluss: neuer Absatz angelegt', !!nid);
  gleich('Fluss: neuer Absatz steht nach der Schreibmarke in der Hauptstory', ids(LW.story.hauptstory(dn).bloecke), ['x1', nid, 'x2', 'x3', 'x4']);
  var nb = LW.story.hauptstory(dn).bloecke[1];
  pruefe('Fluss: neuer Absatz ist leer und trägt «Seitenumbruch davor»', nb.html === '' && LW.umbruch(dn, nb).seiteVorher === true);
  gleich('Fluss: Seitenzahl und Rahmen unverändert (keine eigene Rahmen-Seite)', [dn.seiten.length, dn.seiten[0].rahmen.length], [2, 1]);
  pruefe('Fluss: Verteilung beginnt eine neue Seite vor dem Umbruch-Absatz', LW.fluss.grenze(dn, LW.story.hauptstory(dn).bloecke, 0, 5) === 1);
  var n2 = LW.flussNeueSeite(dn, null, 'sn2');
  gleich('Fluss: ohne Schreibmarke am Ende des Anteils der Seite', ids(LW.story.hauptstory(dn).bloecke).slice(-2), ['x4', n2]);
  pruefe('Fluss: kein Fluss-Dokument gibt null', LW.flussNeueSeite({ art: 'dokument', seiten: [] }, null, 'x') === null);
})();
/* --- K-03b: Seite mit nur einer Fortsetzung zählt als belegt (sonst Anlegen/Entfernen im Wechsel); K-02: Übersatz mit abgeschnittenem Rest --- */
pruefe('rahmenBelegt vorhanden', typeof LW.fluss.rahmenBelegt === 'function');
LW.fluss.setze('st_b', { r1: 20, r2: 0 }, 0, null, { r2: { vorlauf: { id: 'b9', versatz: 80 } } });
pruefe('rahmenBelegt: Rahmen mit nur Fortsetzung (anzahl 0) ist belegt', LW.fluss.rahmenBelegt && LW.fluss.rahmenBelegt('st_b', 'r2') === true);
pruefe('rahmenBelegt: Rahmen mit Blöcken ist belegt', LW.fluss.rahmenBelegt && LW.fluss.rahmenBelegt('st_b', 'r1') === true);
LW.fluss.setze('st_b', { r1: 20, r2: 0 }, 0, null, {});
pruefe('rahmenBelegt: Rahmen ohne Blöcke und ohne Fortsetzung ist leer', LW.fluss.rahmenBelegt && LW.fluss.rahmenBelegt('st_b', 'r2') === false);
pruefe('rahmenBelegt: unbekannte Story ist leer', LW.fluss.rahmenBelegt && LW.fluss.rahmenBelegt('gibtsnicht', 'r2') === false);
pruefe('rechneUebersatz vorhanden', typeof LW.fluss.rechneUebersatz === 'function');
if (LW.fluss.rechneUebersatz) {
  gleich('Übersatz: nichts übrig', LW.fluss.rechneUebersatz(5, 5, 0), 0);
  gleich('Übersatz: zwei Blöcke passen nicht', LW.fluss.rechneUebersatz(5, 3, 0), 2);
  gleich('Übersatz: Rest eines langen Absatzes (anzahl 0, abgeschnitten) zählt 1', LW.fluss.rechneUebersatz(0, 0, 1), 1);
  gleich('Übersatz: abgeschnittener Absatz plus ein weiterer Block', LW.fluss.rechneUebersatz(1, 0, 1), 2);
}
LW.fluss.setze('st_b', { r1: 3 }, 1, null, {}, 1);
gleich('setze merkt extra', LW.fluss.stand.st_b.extra, 1);

console.log(fehler ? 'ROT: ' + fehler + ' Fehler, ' + ok + ' ok' : 'GRUEN: ' + ok + ' Prüfungen ok');
process.exitCode = fehler ? 1 : 0;
