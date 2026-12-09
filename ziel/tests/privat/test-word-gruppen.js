/* test-word-gruppen.js: X-01a Teil 3, Word-Export: Gruppen als wpg:wgp (reine Funktion LW.docxExport.intern.gruppenNachziehen auf word/document.xml), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-word-gruppen.js   (aus dem Ordner des Lernwerkzeugs)
   Geprüft: Gruppe ohne Drehung (off 0, chOff = off, ext = chExt = Umhüllende), Kinder relativ zur Gruppe, Alt-Text der Kinder, verschachtelt, Gruppendrehung (rot, Kinder
   zurückgedreht), Rückfälle mit Meldung (Mitglied ohne Anker, verschiedene Absätze, verschiedener Umbruch, fremdes Objekt dazwischen), Marken entfernt, ohne Marke bleibt die XML gleich. */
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
var G = LW.docxExport.intern.gruppenNachziehen;
pruefe('gruppenNachziehen ist vorhanden', typeof G === 'function');
if (typeof G !== 'function') { console.log('0 von 1 bestanden, 1 Fehler'); process.exit(1); }

var KOPF = '<?xml version="1.0"?><w:document xmlns:w="w" xmlns:wp="wp" xmlns:a="a" xmlns:wpg="wpg" xmlns:wps="wps"><w:body>';
var FUSS = '</w:body></w:document>';
function anker(n, id, x, y, w, h, o) {
  o = o || {};
  var kopf = '<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" allowOverlap="1" behindDoc="' + (o.hinten ? 1 : 0) + '" locked="1" layoutInCell="1" relativeHeight="' + (o.rh || 1000 + id) + '">' +
    '<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>' + x + '</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>' + y + '</wp:posOffset></wp:positionV>' +
    '<wp:extent cx="' + w + '" cy="' + h + '"/><wp:effectExtent t="0" r="0" b="0" l="0"/>' + (o.wrap || '<wp:wrapNone/>') + '<wp:docPr id="' + id + '" name="' + (n === null ? '' : 'LWG' + n + '~') + (o.name || 'Form') + '" descr="Alt ' + id + ' $&amp;"/>' +
    '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="a">';
  var rot = o.rot ? ' rot="' + o.rot + '"' : '';
  var inn = o.txt ? '<a:graphicData uri="wps"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm' + rot + '><a:off x="0" y="0"/><a:ext cx="' + w + '" cy="' + h + '"/></a:xfrm></wps:spPr><wps:txbx><w:txbxContent><w:p><w:r><w:t>T</w:t></w:r></w:p></w:txbxContent></wps:txbx></wps:wsp></a:graphicData>'
    : '<a:graphicData uri="pic"><pic:pic xmlns:pic="pic"><pic:nvPicPr><pic:cNvPr id="0" name="" descr=""/></pic:nvPicPr><pic:spPr><a:xfrm' + rot + '><a:off x="0" y="0"/><a:ext cx="' + w + '" cy="' + h + '"/></a:xfrm></pic:spPr></pic:pic></a:graphicData>';
  return kopf + inn + '</a:graphic></wp:anchor></w:drawing></w:r>';
}
function absatz(l) { return '<w:p><w:pPr/>' + l.join('') + '</w:p>'; }
function info(seite, marken) { return { marken: marken, seiten: { 0: seite } }; }
var M = function (n) { var m = []; for (var i = 0; i < n; i++) m.push({ si: 0, id: 'r' + i }); return m; };
function anz(t, re) { return (t.match(re) || []).length; }

// 1. zwei Formen (eine als Textfeld, eine als Bild), keine Drehung
var x1 = KOPF + absatz([anker(0, 1, 1000, 2000, 3000, 1000, { txt: true, name: 'Textrahmen' }), anker(1, 2, 5000, 1500, 2000, 4000)]) + FUSS;
var r1 = G(x1, info({ gruppen: { g1: { id: 'g1', eltern: null, drehung: 0 } }, rahmen: [{ id: 'r0', gruppe: 'g1' }, { id: 'r1', gruppe: 'g1' }] }, M(2)));
gleich('1: eine Gruppe', [anz(r1.xml, /<wpg:wgp>/g), anz(r1.xml, /<wp:anchor /g), r1.gebildet, r1.aufgeloest], [1, 1, 1, 0]);
pruefe('1: Marken entfernt', r1.xml.indexOf('LWG') < 0);
// Umhüllende x 1000..7000, y 1500..5500
pruefe('1: Anker an der Umhüllenden', r1.xml.indexOf('<wp:posOffset>1000</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>1500</wp:posOffset>') > 0 && r1.xml.indexOf('<wp:extent cx="6000" cy="4000"/>') > 0);
pruefe('1: grpSpPr off 0, chOff 0, ext = chExt', r1.xml.indexOf('<wpg:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="6000" cy="4000"/><a:chOff x="0" y="0"/><a:chExt cx="6000" cy="4000"/></a:xfrm></wpg:grpSpPr>') > 0);
pruefe('1: Kind 1 relativ (0, 500), Kind 2 relativ (4000, 0)', r1.xml.indexOf('<a:off x="0" y="500"/>') > 0 && r1.xml.indexOf('<a:off x="4000" y="0"/>') > 0);
pruefe('1: Alt-Text des Bildes im Kind (mit $&)', r1.xml.indexOf('<pic:cNvPr id="2" name="Form" descr="Alt 2 $&amp;"/>') > 0);
pruefe('1: Textfeld bekommt wps:cNvPr', r1.xml.indexOf('<wps:wsp><wps:cNvPr id="1" name="Textrahmen" descr="Alt 1 $&amp;"/><wps:cNvSpPr txBox="1"/>') > 0);
pruefe('1: Gruppen-Id neu und eindeutig', /<wp:docPr id="3" name="Gruppe"\/>/.test(r1.xml));
pruefe('1: Gruppe trägt relativeHeight des untersten', r1.xml.indexOf('relativeHeight="1001"') > 0);
pruefe('1: Gruppe ist Anker mit wordprocessingGroup', r1.xml.indexOf('<a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"><wpg:wgp>') > 0);

// 2. ohne Marken bleibt die XML gleich; Marke ohne Gruppeneintrag auf der Seite (nur ein Mitglied) bleibt einzeln
var x2 = KOPF + absatz([anker(null, 1, 1000, 2000, 3000, 1000), anker(null, 2, 5000, 1500, 2000, 4000)]) + FUSS;
pruefe('2: ohne Marken unverändert', G(x2, info({ gruppen: {}, rahmen: [] }, [])).xml === x2);
var x2b = KOPF + absatz([anker(0, 1, 1000, 2000, 3000, 1000)]) + FUSS, r2b = G(x2b, info({ gruppen: {}, rahmen: [{ id: 'r0', gruppe: 'g1' }] }, M(1)));
gleich('2: Gruppe mit einem Mitglied: einzeln, ohne Meldung, Marke weg', [anz(r2b.xml, /<wpg:wgp>/g), r2b.meldungen.length, r2b.xml.indexOf('LWG') < 0], [0, 0, true]);

// 3. verschachtelt: g2 (r0, r1) in g1 mit r2
var x3 = KOPF + absatz([anker(0, 1, 1000, 1000, 1000, 1000), anker(1, 2, 3000, 1000, 1000, 1000), anker(2, 3, 2000, 4000, 2000, 1000)]) + FUSS;
var s3 = { gruppen: { g1: { id: 'g1', eltern: null, drehung: 0 }, g2: { id: 'g2', eltern: 'g1', drehung: 0 } }, rahmen: [{ id: 'r0', gruppe: 'g2' }, { id: 'r1', gruppe: 'g2' }, { id: 'r2', gruppe: 'g1' }] };
var r3 = G(x3, info(s3, M(3)));
gleich('3: 1 wgp, 1 grpSp, 3 Kinder', [anz(r3.xml, /<wpg:wgp>/g), anz(r3.xml, /<wpg:grpSp>/g), anz(r3.xml, /<pic:pic /g), r3.gebildet], [1, 1, 3, 2]);
pruefe('3: Aussen 3000 x 4000 bei 0/0', r3.xml.indexOf('<wpg:wgp><wpg:cNvGrpSpPr/><wpg:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="3000" cy="4000"/>') > 0);
pruefe('3: Innen 3000 x 1000 bei 0/0, chOff = off', r3.xml.indexOf('<wpg:grpSp><wpg:cNvPr id="5" name="Gruppe"/><wpg:cNvGrpSpPr/><wpg:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="3000" cy="1000"/><a:chOff x="0" y="0"/><a:chExt cx="3000" cy="1000"/></a:xfrm>') > 0);
pruefe('3: Reihenfolge Innengruppe vor dem dritten Kind', r3.xml.indexOf('<wpg:grpSp>') < r3.xml.indexOf('<a:off x="1000" y="3000"/>'));

// 4. Gruppendrehung 90 Grad: Kinder um 90 zurück; Gruppe rot 5400000
var x4 = KOPF + absatz([anker(0, 1, 1000, 1000, 2000, 1000, { rot: 5400000 }), anker(1, 2, 4000, 1000, 2000, 1000, { rot: 5400000 })]) + FUSS;
var s4 = { gruppen: { g1: { id: 'g1', eltern: null, drehung: 90 } }, rahmen: [{ id: 'r0', gruppe: 'g1' }, { id: 'r1', gruppe: 'g1' }] };
var r4 = G(x4, info(s4, M(2)));
pruefe('4: Gruppe rot 5400000', r4.xml.indexOf('<wpg:grpSpPr><a:xfrm rot="5400000">') > 0);
pruefe('4: Kinder ohne rot (90 - 90)', anz(r4.xml, /<a:xfrm rot=/g) === 1);
// Kinder gedreht: Mitten (2000,1500) und (5000,1500); gedreht um 90 um Mitte (3500,1500) zurück: Mitten bei (3500,0) und (3500,3000); Kind 2000x1000 -> off (2500,-500) und (2500,2500)
// Umhüllende ist die der zurückgedrehten Kinder: x 2500..4500, y -500..3500; relativ: Kinder off (0,0) und (0,3000)
pruefe('4: Gruppe 2000 x 4000', r4.xml.indexOf('<wp:extent cx="2000" cy="4000"/>') > 0);
pruefe('4: Kinder relativ (0,0) und (0,3000)', r4.xml.indexOf('<a:off x="0" y="0"/><a:ext cx="2000" cy="1000"/>') > 0 && r4.xml.indexOf('<a:off x="0" y="3000"/>') > 0);
// Mitte der Gruppe auf der Seite = Mitte der Umhüllenden: Anker so, dass Mitte (3500, 1500): posOffset x = 3500 - 1000 = 2500, y = 1500 - 2000 = -500
pruefe('4: Anker so, dass die Mitte bleibt', r4.xml.indexOf('<wp:posOffset>2500</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>-500</wp:posOffset>') > 0);
pruefe('4: effectExtent der gedrehten Gruppe', r4.xml.indexOf('<wp:effectExtent t="0" r="1000" b="0" l="1000"/>') > 0);

// 5. Rückfälle
function rueck(name, x, s, teil) {
  var r = G(x, info(s, M(3)));
  gleich(name + ': keine Gruppe, Meldung', [anz(r.xml, /<wpg:wgp>/g), r.aufgeloest, r.meldungen.length], [0, 1, 1]);
  pruefe(name + ': Meldung nennt Seite und «Gruppe in Word aufgelöst»', /^Gruppe in Word aufgelöst \(Seite 1\)/.test(r.meldungen[0] || '') && (r.meldungen[0] || '').indexOf(teil) > 0);
  pruefe(name + ': Anker bleiben, Marken weg', anz(r.xml, /<wp:anchor /g) === anz(x, /<wp:anchor /g) && r.xml.indexOf('LWG') < 0);
}
var zwei = { gruppen: {}, rahmen: [{ id: 'r0', gruppe: 'g1' }, { id: 'r1', gruppe: 'g1' }] };
rueck('5a Mitglied ohne Anker', KOPF + absatz([anker(0, 1, 0, 0, 100, 100)]) + FUSS, zwei, 'nicht als verankertes Objekt');
rueck('5b verschiedene Absätze', KOPF + absatz([anker(0, 1, 0, 0, 100, 100)]) + absatz([anker(1, 2, 0, 0, 100, 100)]) + FUSS, zwei, 'verschiedenen Absätzen');
rueck('5c hinter/vor dem Text', KOPF + absatz([anker(0, 1, 0, 0, 100, 100, { hinten: true }), anker(1, 2, 0, 0, 100, 100)]) + FUSS, zwei, 'verschiedener Ebene');
rueck('5d anderer Umbruch', KOPF + absatz([anker(0, 1, 0, 0, 100, 100, { wrap: '<wp:wrapSquare wrapText="largest"/>' }), anker(1, 2, 0, 0, 100, 100)]) + FUSS, zwei, 'Textumbruch');
rueck('5e fremdes Objekt dazwischen', KOPF + absatz([anker(0, 1, 0, 0, 100, 100, { rh: 1000 }), anker(null, 2, 0, 0, 100, 100, { rh: 1001 }), anker(1, 3, 0, 0, 100, 100, { rh: 1002 })]) + FUSS, zwei, 'Stapelfolge');
// 5f: äusserste Gruppe aufgelöst (ein Mitglied fehlt), innere bleibt eine Gruppe, Meldung nur einmal
var x5 = KOPF + absatz([anker(0, 1, 1000, 1000, 1000, 1000), anker(1, 2, 3000, 1000, 1000, 1000)]) + FUSS;
var r5 = G(x5, info(s3, M(3)));
gleich('5f: innere Gruppe bleibt, äussere aufgelöst', [anz(r5.xml, /<wpg:wgp>/g), anz(r5.xml, /<wpg:grpSp>/g), r5.meldungen.length], [1, 0, 1]);
// 6. Umbruch gleich bei allen: Gruppe bekommt ihn, Hinweis
var wr = '<wp:wrapSquare wrapText="largest"/>', x6 = KOPF + absatz([anker(0, 1, 0, 0, 100, 100, { wrap: wr }), anker(1, 2, 200, 0, 100, 100, { wrap: wr })]) + FUSS;
var r6 = G(x6, info(zwei, M(2)));
pruefe('6: Umbruch gleich: Gruppe mit wrapSquare und Hinweis', anz(r6.xml, /<wpg:wgp>/g) === 1 && r6.xml.indexOf(wr + '<wp:docPr id="3" name="Gruppe"/>') > 0 && /Textumbruch/.test(r6.meldungen[0] || ''));
// 7. Zeichnung im Textfeld (verschachtelte w:drawing) stört das Zählen nicht
var inl = '<w:r><w:drawing><wp:inline><wp:docPr id="9" name="Bild"/><a:graphic xmlns:a="a"><a:graphicData uri="pic"/></a:graphic></wp:inline></w:drawing></w:r>';
var x7 = KOPF + absatz([anker(0, 1, 1000, 1000, 1000, 1000, { txt: true }).replace('<w:t>T</w:t></w:r>', '<w:t>T</w:t></w:r>' + inl), anker(1, 2, 3000, 1000, 1000, 1000)]) + FUSS;
var r7 = G(x7, info(zwei, M(2)));
pruefe('7: Textfeld mit Bild darin wird Kind, Bild bleibt im Text', anz(r7.xml, /<wpg:wgp>/g) === 1 && r7.xml.indexOf('<wp:inline>') > 0);
console.log(ok + ' von ' + (ok + fehler) + ' bestanden, ' + fehler + ' Fehler');
process.exit(fehler ? 1 : 0);
