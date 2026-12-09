/* test-umfluss-menu.js (A16): «Textumbruch» (umfluss.zeigen) öffnet über ⌘K dasselbe Menü wie im Band, statt nichts zu tun.
   Aufruf: node material-bau/werkzeug/test-umfluss-menu.js   Lädt 00-kern.js, 06-modell.js, 06b-story.js, 13f-ebenen.js, 13e-umfluss.js ohne Browser. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
var kontext = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} }, querySelector: function () { return null; } },
  navigator: {}, setTimeout: setTimeout, Promise: Promise, innerWidth: 1440, innerHeight: 900 };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '13f-ebenen.js', '13e-umfluss.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', f), 'utf8'), kontext, { filename: f }); });
var LW = kontext.LW, aufrufe = [];
LW.ui.menu = function (x, y, eintraege, opt) { aufrufe.push({ x: x, y: y, eintraege: eintraege, opt: opt }); };
var e = LW.befehle['umfluss.zeigen'].ausfuehren();
pruefe('ausfuehren öffnet ein Menü', aufrufe.length === 1);
var texte = aufrufe.length ? aufrufe[0].eintraege.filter(function (x) { return x && x.text; }).map(function (x) { return x.text; }) : [];
pruefe('Menü hat die Einträge des Bands (Quadrat, Passend, Oben und unten, Kein Umfluss)', ['Quadrat', 'Passend', 'Oben und unten', 'Kein Umfluss'].every(function (t) { return texte.indexOf(t) >= 0; }));
pruefe('Menütitel «Textumbruch»', aufrufe.length && aufrufe[0].opt && aufrufe[0].opt.titel === 'Textumbruch');
pruefe('Lage im Fenster', aufrufe.length && aufrufe[0].x > 0 && aufrufe[0].y > 0);
pruefe('Rückgabe true', e === true);
console.log(ok + ' Prüfungen bestanden' + (fehler ? ', ' + fehler + ' FEHLER' : ''));
process.exit(fehler ? 1 : 0);
