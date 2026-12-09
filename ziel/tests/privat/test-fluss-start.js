/* test-fluss-start.js: A5, Startwahl des Textflusses nach einem geteilten Absatz (LW.fluss.startNachTeil), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-fluss-start.js
   Geprüft wird nur die reine Logik: Ab welchem Rahmen ein Lauf beginnen darf und mit welcher Fortsetzung (versatz).
   Das Messen im DOM ist hier NICHT geprüft, nur im Browser (Gegenprobe mit LW.fluss.immerVoll = true). */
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
var F = kontext.LW.fluss;
var R = ['r0', 'r1', 'r2', 'r3', 'r4'];
function s(x) { return F.startNachTeil(x.alt, R, x.ab); }

pruefe('LW.fluss.startNachTeil vorhanden', typeof F.startNachTeil === 'function');

/* Kein Teil: Start bleibt, keine Fortsetzung */
gleich('kein Teil', s({ ab: 3, alt: { anzahl: { r0: 2, r1: 2, r2: 2, r3: 2, r4: 1 }, teile: {} } }), { ab: 3, versatz: 0 });
gleich('teile fehlt', s({ ab: 3, alt: { anzahl: { r0: 2 } } }), { ab: 3, versatz: 0 });
gleich('kein alter Stand', s({ ab: 2, alt: null }), { ab: 2, versatz: 0 });
gleich('ab = 0', s({ ab: 0, alt: { anzahl: { r0: 2 }, teile: { r0: { schnitt: 40 } } } }), { ab: 0, versatz: 0 });
/* Rahmen davor beginnt nur mit einer Fortsetzung (endet aber ganz): keine Fortsetzung im Startrahmen */
gleich('nur vorlauf im Rahmen davor', s({ ab: 3, alt: { anzahl: { r2: 2, r3: 1 }, teile: { r2: { vorlauf: { id: 'b4', versatz: 30 } } } } }), { ab: 3, versatz: 0 });

/* Teil im Rahmen davor, Startrahmen hat ganze Blöcke: Start bleibt, Fortsetzung = schnitt */
gleich('Schnitt im Rahmen davor', s({ ab: 3, alt: { anzahl: { r0: 2, r1: 2, r2: 3, r3: 2, r4: 1 }, teile: { r2: { schnitt: 123.5 } } } }), { ab: 3, versatz: 123.5 });
gleich('Schnitt und vorlauf im Rahmen davor', s({ ab: 3, alt: { anzahl: { r2: 3, r3: 2 }, teile: { r2: { vorlauf: { id: 'b4', versatz: 20 }, schnitt: 77 } } } }), { ab: 3, versatz: 77 });

/* Klemme: die Fortsetzung füllt den Rahmen davor und geht weiter; der Rahmen hängt nur von ihr ab. Start bleibt, auch wenn der Startrahmen keine ganzen Blöcke hat */
gleich('Klemme im Rahmen davor', s({ ab: 3, alt: { anzahl: { r1: 1, r2: 0, r3: 2 }, teile: { r1: { schnitt: 50 }, r2: { vorlauf: { id: 'b3', versatz: 50 }, klemme: 900 } } } }), { ab: 3, versatz: 900 });
gleich('Klemme, Startrahmen ohne ganze Blöcke', s({ ab: 3, alt: { anzahl: { r1: 1, r2: 0, r3: 0 }, teile: { r2: { vorlauf: { id: 'b3', versatz: 50 }, klemme: 900 } } } }), { ab: 3, versatz: 900 });

/* Schnitt davor, aber der Startrahmen zeigt nur das Ende der Fortsetzung (anzahl 0): Der Block nach dem geteilten liegt weiter hinten
   und kann sich geändert haben (F.grenze). Einen Rahmen früher beginnen, mit dessen Fortsetzung */
gleich('Schnitt davor, Startrahmen ohne Blöcke: einen früher', s({ ab: 3, alt: { anzahl: { r1: 2, r2: 2, r3: 0 }, teile: { r2: { schnitt: 60 } } } }), { ab: 2, versatz: 0 });
gleich('... und dort wieder Schnitt davor', s({ ab: 3, alt: { anzahl: { r1: 2, r2: 1, r3: 0 }, teile: { r1: { schnitt: 33 }, r2: { schnitt: 60 } } } }), { ab: 2, versatz: 33 });
gleich('... und dort Klemme davor', s({ ab: 3, alt: { anzahl: { r1: 0, r2: 1, r3: 0 }, teile: { r1: { vorlauf: { id: 'b1', versatz: 10 }, klemme: 500 }, r2: { schnitt: 60 } } } }), { ab: 2, versatz: 500 });
gleich('anzahl fehlt für Startrahmen zählt als 0', s({ ab: 3, alt: { anzahl: { r2: 2 }, teile: { r2: { schnitt: 60 } } } }), { ab: 2, versatz: 0 });

/* Teil am ersten Rahmen */
gleich('Schnitt im ersten Rahmen, Start beim zweiten', s({ ab: 1, alt: { anzahl: { r0: 3, r1: 2 }, teile: { r0: { schnitt: 210 } } } }), { ab: 1, versatz: 210 });
gleich('Schnitt im ersten Rahmen, zweiter ohne Blöcke: vorne', s({ ab: 1, alt: { anzahl: { r0: 3, r1: 0 }, teile: { r0: { schnitt: 210 } } } }), { ab: 0, versatz: 0 });
gleich('Kette von Schnitten bis zum ersten Rahmen', s({ ab: 2, alt: { anzahl: { r0: 1, r1: 0, r2: 0 }, teile: { r0: { schnitt: 5 }, r1: { schnitt: 7 } } } }), { ab: 0, versatz: 0 });

/* Gleich wie der volle Lauf: versatz ist genau der gespeicherte Wert (kein Runden) */
gleich('versatz ungerundet', s({ ab: 4, alt: { anzahl: { r3: 2, r4: 5 }, teile: { r3: { schnitt: 101.3333 } } } }).versatz, 101.3333);
/* Eingabe bleibt unverändert */
var alt = { anzahl: { r1: 2, r2: 0 }, teile: { r1: { schnitt: 9 } } }, kopie = JSON.stringify(alt);
F.startNachTeil(alt, R, 2);
gleich('alter Stand unverändert', JSON.stringify(alt), kopie);

console.log(fehler ? 'ROT: ' + fehler + ' Fehler, ' + ok + ' ok' : 'GRUEN: ' + ok + ' Prüfungen ok');
process.exit(fehler ? 1 : 0);
