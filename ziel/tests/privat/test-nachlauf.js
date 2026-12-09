/* test-nachlauf.js: Runde 7, M1-6 Lernpfad-Nachlauf. Die neuen optionalen Modellfelder (M2-A: doc.nummerierungen, doc.objektformate,
   rahmen.anker, doc.bogen, doc.seitenfarbe, doc.wasserzeichen; M2-B: block.liste.def, rahmen.objektformat) überleben jeden Umbau
   eines Dokuments: LW.migriere, die Migrationstabelle (06d), Hauptstory bilden, LW.story.kopie, LW.alsV2 (Rückweg Modell 2).
   Die Invarianten aus 06d-migrationen.js (I1–I5, I7, I9, I11) halten für alle goldenen Dokumente; I11 (Felder je Rahmen und Block)
   meldet ein verlorenes Feld. Aufruf: node material-bau/werkzeug/test-nachlauf.js */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var kontext = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '06d-migrationen.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW;
function klon(x) { return JSON.parse(JSON.stringify(x)); }
/* Lesen wie im Werkzeug; auf Zweigen ohne LW.rahmenBloecke / LW.story.bloeckeVon (vor NX-03) direkt */
function rb(r, d) { return LW.rahmenBloecke ? LW.rahmenBloecke(r, d) : (r.bloecke || []); }
function sb(d, k) { return LW.story.bloeckeVon ? LW.story.bloeckeVon(d, k) : ((d.stories[k] || {}).bloecke || []); }
function regeln(vorher, nachher) { return LW.migrationInvarianten(vorher, nachher).filter(function (x) { return !x.ok; }).map(function (x) { return x.regel + ' bei ' + x.abweichung; }); }

/* Ein Dokument mit allen neuen Feldern: zwei Seiten, Haupttext, eine verankerte Form, eine Liste mit Definition, Objektformat */
function vollDok() {
  return { v: 2, id: 'd', titel: 'Nachlauf', art: 'dokument', sprache: 'de-CH', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: LW.standardVorlagen(),
    nummerierungen: { nr_a: { id: 'nr_a', name: 'Aufzählung A', ebenen: [{ art: 'nummer', format: '1.', start: 1, einzug: 0, haengend: 6 }, { art: 'nummer', format: 'a)', start: 1, einzug: 6, haengend: 6 }] } },
    objektformate: { of_k: { id: 'of_k', name: 'Kasten', art: 'objekt', basis: null, werte: { fuellung: '#EEEEEE' } } },
    bogen: { an: true, erste: 'rechts', bundsteg: 8 },
    seitenfarbe: '#FFF8E1',
    wasserzeichen: { text: 'ENTWURF', farbe: '#888888', groesse: 60, winkel: -45, deckkraft: 0.15 },
    seiten: [
      { id: 's1', notizen: '', rahmen: [
        { id: 'r1', typ: 'text', rolle: 'haupt', platzhalter: null, x: 25, y: 20, b: 165, h: 257, bloecke: [
          { id: 'b1', typ: 'absatz', vorlage: 'standard', html: 'Erster Absatz' },
          { id: 'b2', typ: 'absatz', vorlage: 'standard', html: 'Liste eins', liste: { art: 'nummer', ebene: 0, def: 'nr_a', neu: true } },
          { id: 'b3', typ: 'absatz', vorlage: 'standard', html: 'Liste zwei', liste: { art: 'nummer', ebene: 1, def: 'nr_a' } }] },
        { id: 'r2', typ: 'form', rolle: 'frei', platzhalter: null, x: 140, y: 40, b: 30, h: 20, form: 'rechteck', objektformat: 'of_k', anker: { block: 'b1', art: 'eigen', dx: 115, dy: 0 } }] },
      { id: 's2', notizen: '', rahmen: [
        { id: 'r3', typ: 'text', rolle: 'haupt', platzhalter: null, x: 25, y: 20, b: 165, h: 257, bloecke: [{ id: 'b4', typ: 'absatz', vorlage: 'standard', html: 'Zweite Seite' }] },
        { id: 'r4', typ: 'form', rolle: 'frei', platzhalter: null, x: 25, y: 60, b: 165, h: 10, form: 'rechteck', anker: { block: 'b4', art: 'ueber' } }] }] };
}
var FELDER = ['nummerierungen', 'objektformate', 'bogen', 'seitenfarbe', 'wasserzeichen'];
function feldStand(d) {
  var o = {}; FELDER.forEach(function (k) { o[k] = d[k]; });
  var alle = []; (d.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { alle.push(r); }); });
  o.anker = alle.filter(function (r) { return r.anker; }).map(function (r) { return r.id + ':' + JSON.stringify(r.anker); });
  o.objektformat = alle.filter(function (r) { return r.objektformat; }).map(function (r) { return r.id + ':' + r.objektformat; });
  var bl = [], da = {};   // je Block-Id einmal (story.kopie legt die Blöcke absichtlich in die Rahmen und lässt die Stories stehen)
  function nimm(b) { if (b && !da[b.id]) { da[b.id] = 1; bl.push(b); } }
  alle.forEach(function (r) { rb(r, d).forEach(nimm); });
  Object.keys(d.stories || {}).forEach(function (k) { sb(d, k).forEach(nimm); });
  o.listen = bl.filter(function (b) { return b.liste; }).map(function (b) { return b.id + ':' + JSON.stringify(b.liste); }).sort();
  return o;
}
function blockIds(d) {
  var ids = {}; (d.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { rb(r, d).forEach(function (b) { ids[b.id] = 1; }); }); });
  Object.keys(d.stories || {}).forEach(function (k) { sb(d, k).forEach(function (b) { ids[b.id] = 1; }); });
  return ids;
}

// 1. LW.migriere (mit Migrationstabelle aus 06d) behält alle Felder; Invarianten ohne Abweichung
var roh = vollDok(), soll = feldStand(LW.migriere(klon(roh)));
var mig = LW.migriere(klon(roh));
gleich('1 migriere: Felder erhalten', feldStand(mig), feldStand(roh));
gleich('1 migriere: Invarianten', regeln(roh, mig), []);
pruefe('1 Lesefunktionen liefern die Felder', !!(LW.bogen(mig) && LW.seitenfarbe(mig) && LW.wasserzeichen(mig) && LW.anker(mig.seiten[0].rahmen[1]) && LW.nummerierung(mig, 'nr_a') && LW.objektformat(mig, 'of_k')));

// 2. Hauptstory bilden (Fluss, Modell 3): Felder bleiben, Anker zeigen auf vorhandene Absätze
var fl = LW.migriere(klon(roh)); LW.story.hauptstoryBilden(fl, {}); fl.v = 3;
pruefe('2 Hauptstory gebildet', !!LW.story.hauptstory(fl));
gleich('2 Hauptstory: Felder erhalten', feldStand(fl), soll);
var ids2 = blockIds(fl);
pruefe('2 Anker zeigen auf vorhandene Absätze', ['b1', 'b4'].every(function (id) { return ids2[id]; }));

// 3. LW.story.kopie (für Exporte) und LW.alsV2 (Rückweg Modell 2): Felder bleiben, Original unverändert
var vorK = JSON.stringify(fl), k = LW.story.kopie(fl);
gleich('3 story.kopie: Felder erhalten', feldStand(k), soll);
var v2 = LW.alsV2(fl);
gleich('3 alsV2: Felder erhalten', feldStand(v2), soll);
pruefe('3 alsV2: ohne Stories, v 2', !v2.stories && v2.v === 2);
var ids3 = blockIds(v2);
pruefe('3 alsV2: Anker zeigen auf vorhandene Absätze', ['b1', 'b4'].every(function (id) { return ids3[id]; }));
pruefe('3 Original nach Kopie und alsV2 unverändert', JSON.stringify(fl) === vorK);
gleich('3 alsV2 wieder geöffnet: Invarianten gegen das Original-Modell 2', regeln(roh, LW.migriere(klon(v2))), []);

// 4. Zweimal migrieren ändert nichts (auch mit den Feldern)
gleich('4 zweimal = einmal', JSON.stringify(LW.migriere(klon(mig))), JSON.stringify(mig));

// 5. I11 meldet ein verlorenes Feld je Rahmen oder Block (und nichts sonst)
function nurRegeln(vorher, nachher) { return LW.migrationInvarianten(vorher, nachher).filter(function (x) { return !x.ok; }).map(function (x) { return x.regel.split(' ')[0]; }); }
var ohneAnker = klon(mig); delete ohneAnker.seiten[0].rahmen[1].anker;
gleich('5 Anker verloren -> I11', nurRegeln(mig, ohneAnker), ['I11']);
var ohneDef = klon(mig); delete ohneDef.seiten[0].rahmen[0].bloecke[1].liste.def;
gleich('5 liste.def verloren -> I11', nurRegeln(mig, ohneDef), ['I11']);
var ohneOf = klon(mig); delete ohneOf.seiten[0].rahmen[1].objektformat;
gleich('5 objektformat verloren -> I11', nurRegeln(mig, ohneOf), ['I11']);
var ohneBogen = klon(mig); delete ohneBogen.bogen;
gleich('5 Bogen verloren -> I5', nurRegeln(mig, ohneBogen), ['I5']);
var ergaenzt = klon(mig); ergaenzt.seiten[0].rahmen[0].bloecke[0].neuesFeld = 1;
gleich('5 ergänztes Feld ist erlaubt (wie I5)', nurRegeln(mig, ergaenzt), []);

// 6. Alle goldenen Dokumente: roh gegen migriert ohne Abweichung (I11 neu dabei)
var dir = path.join(P, 'werkzeuge', 'gold', 'dokumente');
fs.readdirSync(dir).filter(function (n) { return /\.lernwerk\.json$/.test(n); }).sort().forEach(function (n) {
  var datei = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')), d = datei.doc || datei;
  gleich('6 ' + n + ': Invarianten roh gegen migriert', regeln(klon(d), LW.migriere(klon(d))), []);
});

console.log(fehler ? 'test-nachlauf: ' + fehler + ' Fehler, ' + ok + ' bestanden' : 'test-nachlauf: ' + ok + ' Prüfungen bestanden, 0 Fehler');
process.exit(fehler ? 1 : 0);
