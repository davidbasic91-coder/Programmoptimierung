/* test-seite-von-block.js: A6, Auf welcher Seite steht ein Block einer Story? (LW.fluss.seiteVonBlock), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-seite-von-block.js
   Der Messstand (LW.fluss.stand) wird hier von Hand gesetzt; das Messen im DOM ist NICHT geprüft, nur im Browser. */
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
var LW = kontext.LW, F = LW.fluss;

/* Story mit 10 Blöcken in 3 Rahmen auf 3 Seiten; davor eine Titelseite ohne Kette (Seite 0) */
function absatz(i) { return { id: 'b' + i, typ: 'absatz', html: 'Aufgabe ' + i }; }
function neuesDoc() {
  var bl = []; for (var i = 0; i < 10; i++) bl.push(absatz(i));
  return {
    seiten: [
      { id: 's0', rahmen: [{ id: 't0', typ: 'text', bloecke: [{ id: 'x0', typ: 'absatz', html: 'Titel' }] }] },
      { id: 's1', rahmen: [{ id: 'r1', typ: 'text', story: 'st' }] },
      { id: 's2', rahmen: [{ id: 'r2', typ: 'text', story: 'st' }] },
      { id: 's3', rahmen: [{ id: 'r3', typ: 'text', story: 'st' }] }
    ],
    stories: { st: { id: 'st', rahmen: ['r1', 'r2', 'r3'], bloecke: bl } }
  };
}
var doc = neuesDoc();
LW.zustand.doc = doc;

pruefe('LW.fluss.seiteVonBlock vorhanden', typeof F.seiteVonBlock === 'function');
if (typeof F.seiteVonBlock !== 'function') { console.log('ROT: ' + fehler + ' Fehler, ' + ok + ' ok'); process.exit(1); }

/* Ohne Stand (noch nicht gemessen): -1 */
F.vergiss();
gleich('ohne Stand: -1', F.seiteVonBlock(doc, 'b5'), -1);
F.teil('st', 'r2');   // legt den vorläufigen Stand an (alles im ersten Rahmen): zählt nicht als gemessen
gleich('vorläufiger Stand (vor dem ersten Messen): -1', F.seiteVonBlock(doc, 'b5'), -1);
F.ungueltig('st', 'r1', 4);   // Setter meldet eine Anzahl: immer noch nicht gemessen
gleich('nach ungueltig ohne Messung: -1', F.seiteVonBlock(doc, 'b5'), -1);

/* Gemessen: r1 zeigt 4, r2 zeigt 3, r3 den Rest (3, davon 1 Übersatz) */
F.vergiss();
F.stand.st = { anzahl: { r1: 4, r2: 3, r3: 3 }, uebersatz: 1 };
gleich('Anfang: erster Block auf Seite 1', F.seiteVonBlock(doc, 'b0'), 1);
gleich('letzter Block des ersten Rahmens', F.seiteVonBlock(doc, 'b3'), 1);
gleich('Mitte: erster Block des zweiten Rahmens', F.seiteVonBlock(doc, 'b4'), 2);
gleich('Mitte: b6 im zweiten Rahmen', F.seiteVonBlock(doc, 'b6'), 2);
gleich('dritter Rahmen', F.seiteVonBlock(doc, 'b7'), 3);
gleich('Übersatz: letzter Block gehört zum letzten Rahmen', F.seiteVonBlock(doc, 'b9'), 3);
gleich('Block ohne Kette: seine Seite', F.seiteVonBlock(doc, 'x0'), 0);
gleich('unbekannter Block: -1', F.seiteVonBlock(doc, 'gibtsnicht'), -1);
gleich('ohne doc: -1', F.seiteVonBlock(null, 'b0'), -1);

/* Mit F.setze (wie nach einem Messlauf) und Rahmen, die nichts zeigen */
F.setze('st', { r1: 9, r2: 0, r3: 1 }, 0, { r1: 'b0', r2: 'b9', r3: 'b9' }, {}, 0);
gleich('setze: b8 noch im ersten Rahmen', F.seiteVonBlock(doc, 'b8'), 1);
gleich('setze: leerer zweiter Rahmen wird übersprungen', F.seiteVonBlock(doc, 'b9'), 3);

/* Anzahlen reichen nicht bis zum Ende (Blöcke dazugekommen, noch nicht neu gemessen): Rest zählt zum letzten Rahmen */
F.stand.st = { anzahl: { r1: 2, r2: 2, r3: 2 }, uebersatz: 0 };
gleich('Rest hinter allen Anzahlen: letzter Rahmen', F.seiteVonBlock(doc, 'b9'), 3);

/* Geteilter Absatz: zählt dort, wo er beginnt (anzahl des Rahmens danach = 0, nur Fortsetzung) */
F.setze('st', { r1: 5, r2: 0, r3: 5 }, 0, { r1: 'b0', r2: 'b5', r3: 'b5' }, { r1: { schnitt: 40 }, r2: { vorlauf: { id: 'b4', versatz: 40 }, klemme: 900 } }, 0);
gleich('geteilter Absatz: Seite seines Anfangs', F.seiteVonBlock(doc, 'b4'), 1);
gleich('nach der Fortsetzung: dritter Rahmen', F.seiteVonBlock(doc, 'b5'), 3);

/* Seitenreihenfolge zählt, nicht die Reihenfolge der Kette: Seiten 2 und 3 vertauscht */
doc.seiten = [doc.seiten[0], doc.seiten[1], doc.seiten[3], doc.seiten[2]];
F.stand.st = { anzahl: { r1: 4, r2: 3, r3: 3 }, uebersatz: 0 };
gleich('Seiten vertauscht: r2 steht jetzt auf Seite 3', F.seiteVonBlock(doc, 'b5'), 3);
gleich('Seiten vertauscht: r3 steht jetzt auf Seite 2', F.seiteVonBlock(doc, 'b8'), 2);

/* Rahmen der Kette fehlt (gelöscht, Kette noch nicht aufgeräumt): seine Blöcke zählen zum nächsten vorhandenen Rahmen */
doc = neuesDoc(); LW.zustand.doc = doc;
doc.seiten.splice(2, 1);   // Seite mit r2 weg
F.stand.st = { anzahl: { r1: 4, r2: 3, r3: 3 }, uebersatz: 0 };
gleich('Rahmen fehlt: Block zählt zum nächsten vorhandenen', F.seiteVonBlock(doc, 'b5'), 2);

/* Stand wird nicht verändert, nichts landet im Modell */
var vorher = JSON.stringify(F.stand), dj = JSON.stringify(doc);
F.seiteVonBlock(doc, 'b7');
gleich('Stand unverändert', JSON.stringify(F.stand), vorher);
gleich('Dokument unverändert', JSON.stringify(doc), dj);
pruefe('kein Feld verteilung an der Story', !('verteilung' in doc.stories.st));

console.log(fehler ? 'ROT: ' + fehler + ' Fehler, ' + ok + ' ok' : 'GRUEN: ' + ok + ' Prüfungen ok');
process.exit(fehler ? 1 : 0);
