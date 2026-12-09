/* test-word-ketten.js: X-01b, Word-Export: verkettete Textfelder (reine Funktion LW.docxExport.intern.ketteNachziehen auf word/document.xml), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-word-ketten.js   (aus dem Ordner des Lernwerkzeugs)
   Geprüft: erstes Feld <wps:txbx id="n"> mit Inhalt, Folgefelder <wps:linkedTxbx id="n" seq="k"/> ohne Inhalt an derselben Stelle (nach wps:spPr, vor wps:bodyPr), Marken weg,
   mehrere Ketten mit eigenen Ids, Bilder im Text des ersten Feldes (verschachtelte w:drawing), Fehler bei falscher Reihenfolge, fehlender Marke, fehlendem Feld; ohne Ketten bleibt die XML gleich. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..'), fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var LW = { ui: { el: function () { return {}; } }, editor: {}, befehl: function () {}, funktionEcht: function () {}, dateiname: function (n) { return n; } };
var ctx = { window: null, console: console, LW: LW, Promise: Promise, Map: Map, Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer, DataView: DataView,
  TextEncoder: TextEncoder, TextDecoder: TextDecoder, setTimeout: setTimeout, Buffer: Buffer, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, String: String };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(P, 'src/js/45-export-word.js'), 'utf8'), ctx, { filename: '45-export-word.js' });

var K = LW.docxExport.intern.ketteNachziehen;
pruefe('ketteNachziehen ist vorhanden', typeof K === 'function');
if (typeof K !== 'function') { console.log('0 von 1 bestanden, 1 Fehler'); process.exit(1); }

var KOPF = '<?xml version="1.0"?><w:document xmlns:w="w" xmlns:wp="wp" xmlns:a="a" xmlns:wps="wps"><w:body>';
var FUSS = '</w:body></w:document>';
function feld(n, k, inhalt, id) {
  return '<w:r><w:drawing><wp:anchor distT="0"><wp:simplePos x="0" y="0"/><wp:extent cx="100" cy="100"/><wp:docPr id="' + id + '" name="' + (n === null ? '' : 'LWK' + n + '-' + k + '~') + 'Textrahmen"/>' +
    '<a:graphic xmlns:a="a"><a:graphicData uri="wps"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:prstGeom prst="rect"/></wps:spPr><wps:txbx><w:txbxContent>' + inhalt + '</w:txbxContent></wps:txbx>' +
    '<wps:bodyPr lIns="0"><a:noAutofit/></wps:bodyPr></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>';
}
function p(t) { return '<w:p><w:r><w:t>' + t + '</w:t></w:r></w:p>'; }
function absatz(l) { return '<w:p>' + l.join('') + '</w:p>'; }
function anz(t, re) { return (t.match(re) || []).length; }
function wirft(f) { try { f(); return false; } catch (e) { return true; } }

// 1. eine Kette mit drei Feldern, Folgefelder mit leerem Absatz
var x1 = KOPF + absatz([feld(1, 0, p('A1') + p('A2') + p('A3'), 1), feld(1, 1, '<w:p/>', 2)]) + absatz([feld(1, 2, '<w:p/>', 3)]) + FUSS;
var r1 = K(x1, { ketten: [{ n: 1, felder: 3 }] });
gleich('1: Zahlen', [anz(r1.xml, /<wps:txbx[ >]/g), anz(r1.xml, /<wps:linkedTxbx /g), r1.verkettet], [1, 2, 1]);
pruefe('1: erstes Feld mit id und dem ganzen Inhalt', r1.xml.indexOf('<wps:txbx id="1"><w:txbxContent><w:p><w:r><w:t>A1</w:t></w:r></w:p><w:p><w:r><w:t>A2</w:t></w:r></w:p><w:p><w:r><w:t>A3</w:t></w:r></w:p></w:txbxContent></wps:txbx>') > 0);
pruefe('1: Folgefelder seq 1 und 2, id 1', r1.xml.indexOf('<wps:linkedTxbx id="1" seq="1"/>') > 0 && r1.xml.indexOf('<wps:linkedTxbx id="1" seq="2"/>') > r1.xml.indexOf('seq="1"'));
pruefe('1: linkedTxbx steht zwischen wps:spPr und wps:bodyPr', /<\/wps:spPr><wps:linkedTxbx id="1" seq="1"\/><wps:bodyPr/.test(r1.xml));
pruefe('1: kein leeres txbxContent der Folgefelder mehr (nur das erste)', anz(r1.xml, /<w:txbxContent>/g) === 1);
pruefe('1: Marken entfernt, Namen wie vorher', r1.xml.indexOf('LWK') < 0 && anz(r1.xml, /name="Textrahmen"/g) === 3);
pruefe('1: Reihenfolge im Dokument', r1.xml.indexOf('<wps:txbx id="1">') < r1.xml.indexOf('seq="1"') && r1.xml.indexOf('seq="1"') < r1.xml.indexOf('seq="2"'));

// 2. zwei Ketten, eigene Ids, dazwischen ein fremdes Textfeld ohne Marke
var x2 = KOPF + absatz([feld(1, 0, p('X'), 1), feld(2, 0, p('Y'), 2), feld(null, 0, p('Z'), 3), feld(1, 1, '<w:p/>', 4), feld(2, 1, '<w:p/>', 5)]) + FUSS;
var r2 = K(x2, { ketten: [{ n: 1, felder: 2 }, { n: 2, felder: 2 }] });
gleich('2: Zahlen', [anz(r2.xml, /<wps:txbx[ >]/g), anz(r2.xml, /<wps:linkedTxbx /g), r2.verkettet], [3, 2, 2]);
pruefe('2: Ids der Ketten', r2.xml.indexOf('<wps:txbx id="1">') > 0 && r2.xml.indexOf('<wps:txbx id="2">') > 0 && r2.xml.indexOf('<wps:linkedTxbx id="1" seq="1"/>') > 0 && r2.xml.indexOf('<wps:linkedTxbx id="2" seq="1"/>') > 0);
pruefe('2: das fremde Textfeld bleibt unverändert', r2.xml.indexOf('<wps:txbx><w:txbxContent><w:p><w:r><w:t>Z</w:t></w:r></w:p></w:txbxContent></wps:txbx>') > 0);

// 3. Bild im Text des ersten Feldes (verschachtelte w:drawing), Folgefeld danach
var bild = '<w:p><w:r><w:drawing><wp:inline><wp:docPr id="9" name="Bild"/><a:graphic xmlns:a="a"><a:graphicData uri="pic"><pic:pic xmlns:pic="pic"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
var x3 = KOPF + absatz([feld(1, 0, p('T') + bild, 1)]) + absatz([feld(1, 1, '<w:p/>', 2)]) + FUSS;
var r3 = K(x3, { ketten: [{ n: 1, felder: 2 }] });
pruefe('3: Bild im ersten Feld bleibt', r3.xml.indexOf('<wp:inline>') > 0 && r3.xml.indexOf('<wps:txbx id="1">') > 0 && r3.xml.indexOf('<wps:linkedTxbx id="1" seq="1"/>') > r3.xml.indexOf('<wp:inline>'));

// 4. Fehler: falsche Reihenfolge, fehlende Marke, unbekannte Kette
pruefe('4: Folgefeld vor dem ersten wirft', wirft(function () { K(KOPF + absatz([feld(1, 1, '<w:p/>', 1), feld(1, 0, p('A'), 2)]) + FUSS, { ketten: [{ n: 1, felder: 2 }] }); }));
pruefe('4: fehlendes Feld wirft', wirft(function () { K(KOPF + absatz([feld(1, 0, p('A'), 1)]) + FUSS, { ketten: [{ n: 1, felder: 2 }] }); }));
pruefe('4: unbekannte Kette wirft', wirft(function () { K(KOPF + absatz([feld(7, 0, p('A'), 1)]) + FUSS, { ketten: [{ n: 1, felder: 1 }] }); }));
pruefe('4: Marke ohne wps:txbx im selben Anker wirft', wirft(function () { K(KOPF + absatz(['<w:r><w:drawing><wp:anchor><wp:docPr id="1" name="LWK1-0~x"/></wp:anchor></w:drawing></w:r>']) + FUSS, { ketten: [{ n: 1, felder: 1 }] }); }));

// 5. ohne Ketten bleibt die XML gleich
var r5 = K(x1, { ketten: [] }), r6 = K(x1, null);
pruefe('5: ohne Ketten unverändert', r5.xml === x1 && r6.xml === x1 && r5.verkettet === 0);
// 6. Bei kaputtem Ergebnis ist die Ausgabe wohlgeformt (Klammern ausgeglichen)
pruefe('6: ausgeglichen', anz(r1.xml, /<wps:txbx[ >]/g) === anz(r1.xml, /<\/wps:txbx>/g) && anz(r2.xml, /<wps:txbx[ >]/g) === anz(r2.xml, /<\/wps:txbx>/g));

console.log(ok + ' von ' + (ok + fehler) + ' bestanden, ' + fehler + ' Fehler');
process.exit(fehler ? 1 : 0);
