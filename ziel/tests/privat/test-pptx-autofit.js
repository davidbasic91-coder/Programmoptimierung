/* test-pptx-autofit.js: X-02b AutoFit im PowerPoint-Export, die reine Nachzieh-Funktion LW.pptx.intern.autofitNachziehen (bodyPr einer Form), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-pptx-autofit.js   (aus dem Ordner Lernwerkzeug)
   Geprüft: 'text' mit Faktor 0,7 -> fontScale="70000", Faktor 1 -> <a:normAutofit/>, 'form' -> <a:spAutoFit/>, ohne Modus bleibt die XML gleich,
   PptxGenJS-Formen (<a:normAutofit/> schon da, leeres bodyPr, selbstschliessendes bodyPr), nur das bodyPr ändert sich, Zeilenabstand-Verkleinerung. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var LW = { ui: { el: function () { return {}; } }, editor: {}, befehl: function () {}, funktionEcht: function () {}, dateiname: function (n) { return n; } };
var ctx = { window: null, console: console, LW: LW, Promise: Promise, Map: Map, Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer, DataView: DataView,
  TextEncoder: TextEncoder, TextDecoder: TextDecoder, setTimeout: setTimeout, Buffer: Buffer, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, String: String };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(P, 'src/js/42-export-pptx.js'), 'utf8'), ctx, { filename: '42-export-pptx.js' });
var A = LW.pptx.intern.autofitNachziehen;
pruefe('autofitNachziehen ist vorhanden', typeof A === 'function');
if (typeof A !== 'function') { console.log('0 von 1 bestanden, 1 Fehler'); process.exit(1); }

var BP = 'wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" rtlCol="0" anchor="t"';
function sp(innen, bodyPr) { return '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Textrahmen"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="1" y="2"/><a:ext cx="3" cy="4"/></a:xfrm></p:spPr><p:txBody>' +
  (bodyPr !== undefined ? bodyPr : '<a:bodyPr ' + BP + '>' + (innen || '') + '</a:bodyPr>') + '<a:lstStyle/><a:p><a:r><a:rPr lang="de-CH" sz="1800"/><a:t>Text</a:t></a:r></a:p></p:txBody></p:sp>'; }
function bodyPr(x) { return /<a:bodyPr[^>]*?(?:\/>|>[\s\S]*?<\/a:bodyPr>)/.exec(x)[0]; }
function ohneBody(x) { return x.replace(/<a:bodyPr[^>]*?(?:\/>|>[\s\S]*?<\/a:bodyPr>)/, ''); }

// 'text': Faktor 0,7 -> fontScale 70000, vorhandenes <a:normAutofit/> (fit:'shrink') wird ersetzt, nicht verdoppelt
var r = A(sp('<a:normAutofit/>'), 'text', 0.7);
pruefe('text 0,7: fontScale="70000"', /<a:normAutofit fontScale="70000"/.test(r));
gleich('text 0,7: genau ein normAutofit', (r.match(/normAutofit/g) || []).length, 1);
pruefe('text 0,7: Attribute des bodyPr bleiben', bodyPr(r).indexOf(BP) > 0);
pruefe('text 0,7: Rest der Form unverändert', ohneBody(r) === ohneBody(sp('<a:normAutofit/>')));
gleich('text 0,7: lnSpcReduction auf 20000 begrenzt', /lnSpcReduction="(\d+)"/.exec(r)[1], '20000');
gleich('text 0,9: lnSpcReduction 10000 (= 1 - Faktor)', /lnSpcReduction="(\d+)"/.exec(A(sp(''), 'text', 0.9))[1], '10000');
gleich('text 0,95: lnSpcReduction 5000', /lnSpcReduction="(\d+)"/.exec(A(sp(''), 'text', 0.95))[1], '5000');
// 'text' ohne vorhandenes normAutofit (leeres bodyPr) und mit selbstschliessendem bodyPr
pruefe('text 0,7 ohne normAutofit: wird gesetzt', /<a:bodyPr [^>]*><a:normAutofit fontScale="70000"[^>]*\/><\/a:bodyPr>/.test(A(sp(''), 'text', 0.7)));
pruefe('text 0,7 selbstschliessendes bodyPr', /<a:bodyPr [^>]*><a:normAutofit fontScale="70000"[^>]*\/><\/a:bodyPr>/.test(A(sp('', '<a:bodyPr ' + BP + '/>'), 'text', 0.7)));
// Rundung: 0,55 -> 55000, 0,5 -> 50000, 0,675 -> 67500 (ganzzahlig)
pruefe('text 0,55 -> 55000', /fontScale="55000"/.test(A(sp(''), 'text', 0.55)));
pruefe('text 0,5 -> 50000', /fontScale="50000"/.test(A(sp(''), 'text', 0.5)));
pruefe('text 0,57 -> 57000 (keine Fliesskomma-Reste)', /fontScale="57000"/.test(A(sp(''), 'text', 0.57)));
pruefe('text 0,29 wird auf 0,5 (Mindestwert des Editors) begrenzt', /fontScale="50000"/.test(A(sp(''), 'text', 0.29)));
// Faktor 1 / kein Überlauf: <a:normAutofit/> ohne Werte (PowerPoint verkleinert bei Bedarf selbst)
gleich('text 1: <a:normAutofit/> ohne Werte', bodyPr(A(sp(''), 'text', 1)), '<a:bodyPr ' + BP + '><a:normAutofit/></a:bodyPr>');
gleich('text 1 mit vorhandenem normAutofit: unverändert', A(sp('<a:normAutofit/>'), 'text', 1), sp('<a:normAutofit/>'));
gleich('text ohne Faktor (undefined): wie 1', bodyPr(A(sp(''), 'text')), '<a:bodyPr ' + BP + '><a:normAutofit/></a:bodyPr>');
pruefe('text 1: kein fontScale', !/fontScale/.test(A(sp(''), 'text', 1)));
// 'form'
gleich('form: <a:spAutoFit/>', bodyPr(A(sp(''), 'form', 1)), '<a:bodyPr ' + BP + '><a:spAutoFit/></a:bodyPr>');
gleich('form: vorhandenes spAutoFit nicht verdoppelt', (A(sp('<a:spAutoFit/>'), 'form', 1).match(/spAutoFit/g) || []).length, 1);
pruefe('form: kein normAutofit', !/normAutofit/.test(A(sp('<a:normAutofit/>'), 'form', 1)));
// ohne Modus: XML unverändert
gleich('ohne Modus: gleich', A(sp(''), null, 0.7), sp(''));
gleich('Modus aus: gleich', A(sp(''), 'aus', 0.7), sp(''));
gleich('Modus undefined: gleich', A(sp('<a:normAutofit/>'), undefined, 0.7), sp('<a:normAutofit/>'));
// Form ohne txBody (kein bodyPr): unverändert
var ohneTx = '<p:sp><p:nvSpPr><p:cNvPr id="3" name="Form"/></p:nvSpPr><p:spPr/></p:sp>';
gleich('ohne bodyPr: gleich', A(ohneTx, 'text', 0.7), ohneTx);
// mehrere Aufrufe hintereinander ändern nichts mehr
gleich('zweimal angewendet = einmal', A(A(sp('<a:normAutofit/>'), 'text', 0.7), 'text', 0.7), A(sp('<a:normAutofit/>'), 'text', 0.7));

// Meldung für Rahmen mit AutoFit, die nicht als ein Textfeld exportiert werden: je Folie einmal
var M = LW.pptx.intern.autofitNichtMeldung, seen = {};
pruefe('Meldung vorhanden', typeof M === 'function');
var m1 = M({ autofit: 'text' }, 2, seen);
pruefe('Meldung nennt Folie 3 und «nicht nach PowerPoint übernommen»', /^Auf Folie 3 /.test(m1) && /nicht nach PowerPoint übernommen/.test(m1));
gleich('zweiter Rahmen derselben Folie: keine zweite Meldung', M({ autofit: 'form' }, 2, seen), null);
pruefe('andere Folie: eigene Meldung', /^Auf Folie 1 /.test(M({ autofit: 'form' }, 0, seen)));
gleich('ohne autofit: keine Meldung', M({}, 4, seen), null);
gleich('Master (si < 0): keine Meldung', M({ autofit: 'text' }, -1, seen), null);

console.log((ok) + ' von ' + (ok + fehler) + ' bestanden, ' + fehler + ' Fehler');
process.exit(fehler ? 1 : 0);
