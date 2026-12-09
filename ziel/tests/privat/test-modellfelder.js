/* test-modellfelder.js: Runde 7, M2-A – optionale Modellfelder in 06-modell.js (doc.nummerierungen, doc.objektformate, rahmen.anker,
   doc.bogen, doc.seitenfarbe, doc.wasserzeichen): Bereinigen, Lesen, Migration lässt Dokumente ohne die Felder unverändert,
   alle goldenen Dokumente bleiben nach LW.migriere Zeichen für Zeichen gleich.
   Aufruf: node material-bau/werkzeug/test-modellfelder.js */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var kontext = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW;
function klon(x) { return JSON.parse(JSON.stringify(x)); }
function neuDok() {
  return { v: 2, id: 'd', titel: 'T', art: 'dokument', sprache: 'de-CH', format: { b: 210, h: 297 }, raender: { o: 20, r: 20, u: 20, l: 25 }, vorlagen: LW.standardVorlagen(),
    seiten: [{ id: 's1', notizen: '', rahmen: [{ id: 'r1', typ: 'text', rolle: 'haupt', platzhalter: null, x: 25, y: 20, b: 165, h: 257, bloecke: [{ id: 'b1', typ: 'absatz', vorlage: 'standard', html: 'A' }] },
      { id: 'r2', typ: 'form', rolle: 'frei', platzhalter: null, x: 10, y: 10, b: 20, h: 20 }] }] };
}

// 1. Ohne die Felder: Migration ändert nichts an ihnen und legt keine an
var d0 = neuDok(), vor = JSON.stringify(d0); LW.migriere(d0);
gleich('ohne Felder unverändert', JSON.stringify(d0), vor);
['nummerierungen', 'objektformate', 'bogen', 'seitenfarbe', 'wasserzeichen'].forEach(function (k) { pruefe('kein Feld ' + k + ' angelegt', !(k in d0)); });
pruefe('kein anker angelegt', !('anker' in d0.seiten[0].rahmen[1]));
gleich('Lesen ohne Felder: null', [LW.bogen(d0), LW.seitenfarbe(d0), LW.wasserzeichen(d0), LW.anker(d0.seiten[0].rahmen[1]), LW.nummerierung(d0, 'x'), LW.objektformat(d0, 'x')], [null, null, null, null, null, null]);

// 2. Gültige Felder bleiben, wie sie sind
var d1 = neuDok();
d1.nummerierungen = { liste1: { id: 'liste1', name: 'Gliederung', ebenen: [{ art: 'nummer', format: '1.', start: 1, einzug: 0, haengend: 6 }, { art: 'punkt', zeichen: '–', start: 1, einzug: 6, haengend: 6 }] } };
d1.objektformate = { kasten: { id: 'kasten', name: 'Kasten', art: 'objekt', basis: null, werte: { fuellung: '#FFEEAA', linienbreite: 1, schatten: false } } };
d1.bogen = { an: true, erste: 'rechts', bundsteg: 5 };
d1.seitenfarbe = '#FFF8E1';
d1.wasserzeichen = { text: 'ENTWURF', farbe: '#9E9E9E', groesse: 72, winkel: -45, deckkraft: 0.15 };
d1.seiten[0].rahmen[1].anker = { block: 'b1', art: 'eigen', dx: 2, dy: 3 };
var v1 = JSON.stringify(d1); pruefe('gültige Felder: nichts geändert (Rückgabe false)', LW.modellFelderBereinigen(d1) === false); gleich('gültige Felder bleiben gleich', JSON.stringify(d1), v1);
gleich('LW.bogen', LW.bogen(d1), { an: true, erste: 'rechts', bundsteg: 5 });
gleich('LW.anker', LW.anker(d1.seiten[0].rahmen[1]), { block: 'b1', art: 'eigen', dx: 2, dy: 3 });
gleich('LW.nummerierung Ebene 2', LW.nummerierung(d1, 'liste1').ebenen[1], { art: 'punkt', zeichen: '–', start: 1, einzug: 6, haengend: 6 });
gleich('LW.objektformat', LW.objektformat(d1, 'kasten').werte, { fuellung: '#FFEEAA', linienbreite: 1, schatten: false });

// 3. Bereinigen: Vorgaben ergänzen, Grenzen, Unbrauchbares entfernen
var d2 = neuDok();
d2.nummerierungen = { 'gut': { ebenen: [{ format: 'X', start: -5, haengend: 999 }] }, 'leer': { ebenen: [] }, 'kein array': { ebenen: 'x' }, 'ok2': { ebenen: new Array(12).fill({ art: 'punkt' }) } };
d2.objektformate = { f1: { art: 'unsinn', basis: 'f1', werte: { a: 1, 'b c': 2, d: { x: 1 }, e: 'rot' } }, f2: 'kaputt' };
d2.bogen = { an: true, erste: 'oben', bundsteg: 99 };
d2.seitenfarbe = 'red';
d2.wasserzeichen = { text: '   ' };
d2.seiten[0].rahmen[1].anker = { block: 'b1', art: 'irgendwas' };
d2.seiten[0].rahmen[0].anker = { art: 'inline' };   // ohne block
pruefe('Bereinigen meldet Änderung', LW.modellFelderBereinigen(d2) === true);
gleich('Nummerierung: Vorgaben und Grenzen', d2.nummerierungen.gut, { id: 'gut', name: 'gut', ebenen: [{ art: 'nummer', format: '1.', start: 0, einzug: 0, haengend: 50 }] });
pruefe('Nummerierung ohne Ebenen entfernt', !('leer' in d2.nummerierungen));
pruefe('Id mit Leerzeichen entfernt', !('kein array' in d2.nummerierungen));
pruefe('höchstens 9 Ebenen', d2.nummerierungen.ok2.ebenen.length === 9);
gleich('Objektformat bereinigt', d2.objektformate, { f1: { id: 'f1', name: 'f1', art: 'objekt', basis: null, werte: { a: 1, e: 'rot' } } });
gleich('Bogen bereinigt', d2.bogen, { an: true, erste: 'rechts', bundsteg: 50 });
pruefe('Seitenfarbe «red» entfernt', !('seitenfarbe' in d2));
pruefe('Wasserzeichen ohne Text entfernt', !('wasserzeichen' in d2));
gleich('Anker: unbekannte Art → eigen mit Versatz 0', d2.seiten[0].rahmen[1].anker, { block: 'b1', art: 'eigen', dx: 0, dy: 0 });
pruefe('Anker ohne Block entfernt', !('anker' in d2.seiten[0].rahmen[0]));
var d3 = neuDok(); d3.bogen = { an: false }; d3.seitenfarbe = '@akzent'; d3.wasserzeichen = { text: 'Kopie' };
LW.modellFelderBereinigen(d3);
pruefe('Bogen an:false entfernt (= aus)', !('bogen' in d3));
pruefe('Seitenfarbe als Rolle bleibt', d3.seitenfarbe === '@akzent');
gleich('Wasserzeichen Vorgaben', d3.wasserzeichen, { text: 'Kopie', farbe: '#9E9E9E', groesse: 72, winkel: -45, deckkraft: 0.15 });
var d3b = neuDok(); d3b.bogen = { an: true, erste: 'links', bundsteg: 4, gespiegelt: true }; var v3b = JSON.stringify(d3b);
pruefe('Bogen gespiegelt bleibt', LW.modellFelderBereinigen(d3b) === false && JSON.stringify(d3b) === v3b);
var d3c = neuDok(); d3c.bogen = { an: true, gespiegelt: 'ja' }; LW.modellFelderBereinigen(d3c);
gleich('Bogen gespiegelt nur bei true', d3c.bogen, { an: true, erste: 'rechts', bundsteg: 0 });
var d4 = neuDok(); d4.objektformate = {}; LW.modellFelderBereinigen(d4); pruefe('leere Sammlung entfernt', !('objektformate' in d4));

// 4. Lesen ändert das Dokument nicht
var d5 = neuDok(); d5.bogen = { an: true, bundsteg: 'x' }; var v5 = JSON.stringify(d5); LW.bogen(d5); gleich('Lesen ändert nichts', JSON.stringify(d5), v5);

// 5. Goldene Dokumente: LW.migriere lässt sie (bis auf das, was die Migration schon vorher tat) gleich; keines hat die neuen Felder
var GOLD = path.join(P, 'werkzeuge', 'gold', 'dokumente');
fs.readdirSync(GOLD).filter(function (f) { return /\.lernwerk\.json$/.test(f); }).forEach(function (f) {
  var roh = JSON.parse(fs.readFileSync(path.join(GOLD, f), 'utf8')), docs = [];
  (function sammle(x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x.seiten) && x.art) { docs.push(x); return; } Object.keys(x).forEach(function (k) { sammle(x[k]); }); })(roh);
  docs.forEach(function (d, i) {
    var a = klon(d), b = klon(d);
    // Vergleich: alte Migration (Bereinigen ausgeschaltet) gegen neue
    var bereinigen = LW.modellFelderBereinigen; LW.modellFelderBereinigen = function () { return false; };
    try { LW.migriere(a); } catch (e) { a = String(e); } finally { LW.modellFelderBereinigen = bereinigen; }
    try { LW.migriere(b); } catch (e) { b = String(e); }
    gleich('Gold ' + f + ' #' + i + ' nach Migration gleich wie vorher', JSON.stringify(b), JSON.stringify(a));
  });
  pruefe('Gold ' + f + ' enthält Dokumente', docs.length > 0);
});

// 6. NK-02 Satzqualität je Vorlage: CSS nur mit Feld
var d6 = neuDok(), css0 = LW.vorlagenCss(d6);
pruefe('ohne satzqualitaet kein text-wrap', css0.indexOf('text-wrap') < 0);
d6.vorlagen.standard.satzqualitaet = true; var css1 = LW.vorlagenCss(d6);
pruefe('mit satzqualitaet text-wrap:pretty und hyphens:auto', css1.indexOf('text-wrap:pretty') >= 0 && css1.indexOf('hyphens:auto') >= 0);

console.log(fehler ? 'FEHLER: ' + fehler + ' von ' + (ok + fehler) : 'test-modellfelder: alle ' + ok + ' Prüfungen ok');
process.exit(fehler ? 1 : 0);
