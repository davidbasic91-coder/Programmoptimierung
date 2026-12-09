/* test-pptx-gruppen.js: X-02a Stufe 1 und 2 (verschachtelt, Gruppendrehung), die reine Einhüll-Funktion LW.pptx.intern.gruppenNachziehen (Gruppen als <p:grpSp>), ohne Browser.
   Aufruf: node material-bau/werkzeug/test-pptx-gruppen.js   (aus dem Ordner Lernwerkzeug-Ueberarbeitung)
   Geprüft: Einhüllen von 3 Mitgliedern (Form, Bild, Tabelle) an der Stelle des untersten Kinds, Umhüllende in EMU (auch mit gedrehtem Kind),
   off = chOff, ext = chExt, neue Id, Gruppe mit einem Kind und Platzhalter bleiben, ohne Gruppe bleibt die XML gleich, zwei Gruppen. */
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
var G = LW.pptx.intern.gruppenNachziehen;
pruefe('gruppenNachziehen ist vorhanden', typeof G === 'function');
if (typeof G !== 'function') { console.log('0 von 1 bestanden, 1 Fehler'); process.exit(1); }

function sp(id, x, y, w, h, extra, kenn) { return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="LWOBJ_' + id + '"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm' + (extra || '') + '><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + w + '" cy="' + h + '"/></a:xfrm></p:spPr></p:sp>'; }
function pic(id, x, y, w, h) { return '<p:pic><p:nvPicPr><p:cNvPr id="' + id + '" name="LWOBJ_' + id + '"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill/><p:spPr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + w + '" cy="' + h + '"/></a:xfrm></p:spPr></p:pic>'; }
function tab(id, x, y, w, h) { return '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="' + id + '" name="LWOBJ_' + id + '"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + w + '" cy="' + h + '"/></p:xfrm></p:graphicFrame>'; }
function ph(id) { return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="Titel"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="100" cy="100"/></a:xfrm></p:spPr></p:sp>'; }
var KOPF = '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
var FUSS = '</p:spTree></p:cSld>';
function folie(teile) { return KOPF + teile.join('') + FUSS; }
var ZUORD = { 2: 'a', 3: 'a', 4: null, 5: 'a', 6: 'b', 7: 'b', 8: 'c', 9: 'a' };
function von(xml) { var m = /name="LWOBJ_(\d+)"/.exec(xml); return m ? (ZUORD[+m[1]] || null) : null; }
function anz(t, tag) { return (t.match(new RegExp('<' + tag + '>', 'g')) || []).length; }

// 1. drei Mitglieder (Form, Bild, Tabelle) mit ungruppiertem Objekt dazwischen
var t1 = folie([ph(1), sp(2, 1000, 2000, 3000, 1000), sp(4, 500, 500, 100, 100), pic(3, 5000, 1500, 2000, 4000), tab(5, 200, 7000, 1000, 800)]);
var r1 = G(t1, von, 10);
gleich('1: eine Gruppe', anz(r1, 'p:grpSp'), 1);
var gm = /<p:grpSp>[\s\S]*<\/p:grpSp>/.exec(r1)[0];
pruefe('1: Gruppen-Id 10, Name Gruppe 1', /<p:nvGrpSpPr><p:cNvPr id="10" name="Gruppe 1"\/><p:cNvGrpSpPr\/><p:nvPr\/><\/p:nvGrpSpPr>/.test(gm));
// Umhüllende: x 200..7000, y 1500..7800  (Tabelle bis y 7800, Bild bis x 7000)
pruefe('1: off = chOff', /<a:xfrm><a:off x="200" y="1500"\/><a:ext cx="6800" cy="6300"\/><a:chOff x="200" y="1500"\/><a:chExt cx="6800" cy="6300"\/><\/a:xfrm>/.test(gm));
gleich('1: drei Kinder in der Gruppe', [anz(gm, 'p:sp'), anz(gm, 'p:pic'), anz(gm, 'p:graphicFrame')], [1, 1, 1]);
gleich('1: Reihenfolge der Kinder', gm.match(/name="LWOBJ_(\d+)"/g), ['name="LWOBJ_2"', 'name="LWOBJ_3"', 'name="LWOBJ_5"']);
// Stapel: Platzhalter, Gruppe (an Stelle von LWOBJ_2), dann das Ungruppierte
var rest = r1.replace(gm, '#G#');
pruefe('1: Gruppe steht an der Stelle des untersten Kinds, Ungruppiertes folgt', rest.indexOf('name="Titel"') < rest.indexOf('#G#') && rest.indexOf('#G#') < rest.indexOf('LWOBJ_4'));
pruefe('1: Platzhalter nicht in der Gruppe', gm.indexOf('<p:ph') < 0);
pruefe('1: Wurzelgruppe bleibt (p:grpSpPr zweimal, Wurzel + Gruppe)', anz(r1, 'p:grpSpPr') === 2);

// 2. ohne Gruppen unverändert
ZUORD = { 2: null, 3: null, 4: null };
var t2 = folie([sp(2, 1, 2, 3, 4), pic(3, 5, 6, 7, 8), sp(4, 9, 9, 9, 9)]);
pruefe('2: ohne Gruppe bleibt die XML gleich', G(t2, von, 10) === t2);
// 3. Gruppe mit einem Kind bleibt
ZUORD = { 2: 'a', 3: 'b', 4: null };
pruefe('3: Gruppen mit nur einer Form werden nicht eingehüllt', G(t2, von, 10) === t2);
// 4. Platzhalter nie in Gruppe, auch wenn gruppeVon etwas liefert
var t4 = folie([ph(1), sp(2, 1, 2, 3, 4), sp(3, 5, 6, 7, 8)]);
ZUORD = { 1: 'a', 2: 'a', 3: 'a' }; var von1 = function () { return 'a'; };
var r4 = G(t4, von1, 10);
pruefe('4: Platzhalter bleibt ausserhalb, zwei andere in der Gruppe', anz(r4, 'p:grpSp') === 1 && /<p:grpSp>(?:(?!<\/p:grpSp>)[\s\S])*<\/p:grpSp>/.exec(r4)[0].indexOf('<p:ph') < 0 && r4.indexOf('<p:ph') < r4.indexOf('<p:grpSp>'));
// 5. gedrehtes Kind: 90 Grad (5400000) vertauscht Breite und Höhe um die Mitte
ZUORD = { 2: 'a', 3: 'a' };
var t5 = folie([sp(2, 1000, 1000, 2000, 1000, ' rot="5400000"'), sp(3, 0, 0, 100, 100)]);
var r5 = G(t5, von, 10);
// Mitte (2000,1500); gedreht 1000 x 2000 -> x 1500..2500, y 500..2500; mit zweitem Kind: x 0..2500, y 0..2500
pruefe('5: Umhüllende mit gedrehtem Kind', r5.indexOf('<a:off x="0" y="0"/><a:ext cx="2500" cy="2500"/><a:chOff x="0" y="0"/><a:chExt cx="2500" cy="2500"/>') >= 0);
pruefe('5: Kind behält seine rot-Angabe und Lage', r5.indexOf('<a:xfrm rot="5400000"><a:off x="1000" y="1000"/><a:ext cx="2000" cy="1000"/>') >= 0);
// 6. zwei Gruppen, Ids und Namen
ZUORD = { 2: 'a', 3: 'b', 4: 'a', 5: 'b' };
var t6 = folie([sp(2, 0, 0, 10, 10), sp(3, 100, 100, 10, 10), sp(4, 20, 20, 10, 10), sp(5, 120, 120, 10, 10)]);
var r6 = G(t6, von, 7);
gleich('6: zwei Gruppen', anz(r6, 'p:grpSp'), 2);
pruefe('6: Ids 7 und 8, Namen Gruppe 1 und 2', r6.indexOf('id="7" name="Gruppe 1"') >= 0 && r6.indexOf('id="8" name="Gruppe 2"') >= 0);
var ids = (r6.match(/<p:cNvPr id="(\d+)"/g) || []).map(function (s) { return s.replace(/\D/g, ''); }); gleich('6: keine doppelten Ids im Test mit neuen Ids', ids.length, ids.filter(function (v, i) { return ids.indexOf(v) === i; }).length + 0);
// 7. wohlgeformt (einfache Klammerprüfung der Tags)
function balanciert(x) { var st = [], re = /<(\/?)([\w:]+)[^>]*?(\/?)>/g, m; while ((m = re.exec(x))) { if (m[3]) continue; if (m[1]) { if (st.pop() !== m[2]) return false; } else st.push(m[2]); } return st.length === 0; }
pruefe('7: Tags ausgeglichen', balanciert(r1) && balanciert(r5) && balanciert(r6));

// ===== Stufe 2: verschachtelt und gedreht. Prüfung durch Vorwärtsrechnung: aus dem Ergebnis die absolute Lage jeder Form (Mitte, Drehung) über alle <p:grpSp> berechnen
// und mit der Eingabe vergleichen (±1 EMU, ±0,01 Grad).
function parseAbs(xml) {
  var tok = /<(\/?)p:grpSp>|<p:(sp|pic|graphicFrame)>[\s\S]*?<\/p:\2>/g, m, st = [{ c: [0, 0], rot: 0, ch: [0, 0], off: [0, 0] }], out = {}, grp = [];
  function rot(p, c, a) { var co = Math.cos(a), si = Math.sin(a), dx = p[0] - c[0], dy = p[1] - c[1]; return [c[0] + dx * co - dy * si, c[1] + dx * si + dy * co]; }
  // einfache Rekursion über Text
  function lies(s) {
    var res = [], i = 0, re = /<p:grpSp>|<\/p:grpSp>|<p:(sp|pic|graphicFrame)>[\s\S]*?<\/p:\1>/g, x, stack = [[]];
    var ids = [];
    while ((x = re.exec(s))) {
      if (x[0] === '<p:grpSp>') { stack.push([]); ids.push(re.lastIndex); }
      else if (x[0] === '</p:grpSp>') { var kids = stack.pop(), start = ids.pop(); var hd = /<p:grpSpPr><a:xfrm( rot="(\d+)")?><a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/><a:chOff x="(-?\d+)" y="(-?\d+)"\/><a:chExt cx="(\d+)" cy="(\d+)"\/>/.exec(s.slice(start, start + 400)); stack[stack.length - 1].push({ g: true, rot: hd[2] ? +hd[2] / 60000 : 0, off: [+hd[3], +hd[4]], ext: [+hd[5], +hd[6]], ch: [+hd[7], +hd[8]], kids: kids }); }
      else { var g = /<(?:a|p):xfrm\b([^>]*)>\s*<a:off x="(-?\d+)" y="(-?\d+)"\s*\/>\s*<a:ext cx="(\d+)" cy="(\d+)"/.exec(x[0]), nm = /name="LWOBJ_(\d+)"/.exec(x[0]), d = /\brot="(-?\d+)"/.exec(g[1]); stack[stack.length - 1].push({ nr: nm && +nm[1], x: +g[2], y: +g[3], w: +g[4], h: +g[5], rot: d ? +d[1] / 60000 : 0 }); }
    }
    return stack[0];
  }
  function ab(list, tr) {   // tr: Funktion Punkt -> absoluter Punkt, wr: Winkel (Grad)
    list.forEach(function (n) {
      if (n.g) {
        var c = [n.off[0] + n.ext[0] / 2, n.off[1] + n.ext[1] / 2], a = n.rot * Math.PI / 180;
        ab(n.kids, { f: function (p) { return tr.f(rot(p, c, a)); }, w: tr.w + n.rot });
      } else out[n.nr] = { c: tr.f([n.x + n.w / 2, n.y + n.h / 2]), rot: ((n.rot + tr.w) % 360 + 360) % 360, w: n.w, h: n.h };
    });
  }
  ab(lies(xml), { f: function (p) { return p; }, w: 0 });
  return out;
}
function pruefeLagen(name, ein, aus) {   // ein: { nr: {c, rot} } soll; aus: Ergebnis-XML
  var is = parseAbs(aus), bad = [];
  Object.keys(ein).forEach(function (k) {
    var a = is[k], s = ein[k];
    if (!a) { bad.push(k + ' fehlt'); return; }
    var dr = Math.abs(((a.rot - s.rot) % 360 + 540) % 360 - 180);
    if (Math.abs(a.c[0] - s.c[0]) > 1.5 || Math.abs(a.c[1] - s.c[1]) > 1.5 || dr > 0.01) bad.push(k + ' ist ' + JSON.stringify(a) + ' soll ' + JSON.stringify(s));
  });
  pruefe(name + (bad.length ? ': ' + bad.join('; ') : ''), !bad.length);
}
function rotP(p, c, a) { var co = Math.cos(a), si = Math.sin(a), dx = p[0] - c[0], dy = p[1] - c[1]; return [c[0] + dx * co - dy * si, c[1] + dx * si + dy * co]; }
// Form mit Mitte und absoluter Drehung (Grad)
function sm(id, cx, cy, w, h, rotG) { return sp(id, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h, rotG ? ' rot="' + Math.round(rotG * 60000) + '"' : ''); }
function lagen(liste) { var o = {}; liste.forEach(function (f) { o[f[0]] = { c: [f[1], f[2]], rot: ((f[5] % 360) + 360) % 360 }; }); return o; }

[45, 90, 30, 180].forEach(function (A) {
  // Gruppe aus 2 Formen, im Ganzen um A gedreht: Ausgangslage ungedreht, Mitte (5000,4000), danach um A gedreht
  var c0 = [5250, 4100], a = A * Math.PI / 180;
  var s1 = rotP([3500, 3800], c0, a), s2 = rotP([6500, 4400], c0, a);
  var F = [[2, s1[0], s1[1], 2000, 1000, A], [3, s2[0], s2[1], 1000, 3000, A + 90]];
  var t = folie([ph(1)].concat(F.map(function (f) { return sm(f[0], f[1], f[2], f[3], f[4], f[5]); })));
  ZUORD = { 2: 'a', 3: 'a' };
  var r = G(t, von, 10, function (g) { return A; });
  gleich('S2 ' + A + ' Grad: eine Gruppe', anz(r, 'p:grpSp'), 1);
  pruefe('S2 ' + A + ' Grad: rot an der Gruppe', r.indexOf('<p:grpSpPr><a:xfrm rot="' + Math.round(A * 60000) + '">') >= 0);
  pruefeLagen('S2 ' + A + ' Grad: Lagen wie eingegeben', lagen(F), r);
  // zurückgedrehte Kinder: Kind 2 steht ungedreht (rot 0) bei Mitte (3500,3800), Kind 3 bei (6500,4400) mit 90 Grad
  var u = parseAbs(r.replace(/<a:xfrm rot="\d+">(<a:off x="-?\d+" y="-?\d+"\/><a:ext cx="\d+" cy="\d+"\/><a:chOff)/, '<a:xfrm>$1'));   // Gruppendrehung entfernt: Kinder im Raum der Gruppe
  pruefe('S2 ' + A + ' Grad: Kind 1 im Gruppenraum bei (3500,3800), rot 0', Math.abs(u[2].c[0] - 3500) < 1.5 && Math.abs(u[2].c[1] - 3800) < 1.5 && Math.abs(u[2].rot) < 0.01);
  pruefe('S2 ' + A + ' Grad: Kind 2 im Gruppenraum bei (6500,4400), rot 90', Math.abs(u[3].c[0] - 6500) < 1.5 && Math.abs(u[3].c[1] - 4400) < 1.5 && Math.abs(u[3].rot - 90) < 0.01);
  // Mitte der Gruppe = Mitte der Umhüllenden der zurückgedrehten Kinder: off/ext
  var hd = /<p:grpSpPr><a:xfrm[^>]*><a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/><a:chOff x="(-?\d+)" y="(-?\d+)"\/><a:chExt cx="(\d+)" cy="(\d+)"\/>/.exec(r.slice(r.indexOf('<p:grpSp>')));
  pruefe('S2 ' + A + ' Grad: off = chOff, ext = chExt', hd[1] === hd[5] && hd[2] === hd[6] && hd[3] === hd[7] && hd[4] === hd[8]);
  // Kind 1 (2000x1000 bei 3500,3800: x 2500..4500) Kind 2 gedreht 90: 3000 breit, 1000 hoch -> x 5000..8000 (Mitte 6500), y 3900..4900
  pruefe('S2 ' + A + ' Grad: Umhüllende der zurückgedrehten Kinder (x 2500..8000, y 3300..4900)', Math.abs(+hd[1] - 2500) <= 1 && Math.abs(+hd[3] - 5500) <= 1 && Math.abs(+hd[2] - 3300) <= 1 && Math.abs(+hd[4] - 1600) <= 1);
});

// Verschachtelt ohne Drehung: Gruppe b (2 Formen) in Gruppe a (mit einer Form)
(function () {
  var F = [[2, 1000, 1000, 800, 600, 0], [3, 3000, 1000, 800, 600, 0], [4, 2000, 3000, 800, 600, 20], [5, 9000, 9000, 400, 400, 0]];
  var t = folie([ph(1), sm(2, 1000, 1000, 800, 600, 0), sm(5, 9000, 9000, 400, 400, 0), sm(3, 3000, 1000, 800, 600, 0), sm(4, 2000, 3000, 800, 600, 20)]);
  var pf = { 2: ['a', 'b'], 3: ['a', 'b'], 4: ['a'], 5: null };
  var r = G(t, function (xml) { var m = /LWOBJ_(\d+)/.exec(xml); return pf[+m[1]] || null; }, 10);
  gleich('V1: zwei Gruppen ineinander', [anz(r, 'p:grpSp'), (r.match(/<p:grpSp>/g) || []).length], [2, 2]);
  pruefe('V1: innere Gruppe steckt in der äusseren', /<p:grpSp>(?:(?!<\/p:grpSp>)[\s\S])*<p:grpSp>(?:(?!<\/p:grpSp>)[\s\S])*<\/p:grpSp>[\s\S]*<\/p:grpSp>/.test(r));
  pruefe('V1: Ids 10 und 11, Namen Gruppe 1 und 2', r.indexOf('id="10" name="Gruppe 1"') >= 0 && r.indexOf('id="11" name="Gruppe 2"') >= 0);
  pruefe('V1: Kinder-Ids bleiben', [2, 3, 4, 5].every(function (i) { return r.indexOf('<p:cNvPr id="' + i + '" name="LWOBJ_' + i + '"') >= 0; }));
  pruefe('V1: Tags ausgeglichen', balanciert(r));
  pruefeLagen('V1: Lagen wie eingegeben', lagen(F), r);
  // ohne Drehung: kein rot an den Gruppen
  pruefe('V1: kein rot an den Gruppen', !/<p:grpSpPr><a:xfrm rot/.test(r));
  // Aussen steht b an der Stelle von Kind 2 (zuerst), dann Kind 4; Kind 5 (nicht gruppiert) steht dazwischen im Strom: Gruppe a an Stelle von Kind 2, Kind 5 danach
  pruefe('V1: Reihenfolge: Gruppe a, dann ungruppiertes Kind 5', r.indexOf('id="10"') < r.indexOf('LWOBJ_2') && r.indexOf('LWOBJ_2') < r.indexOf('LWOBJ_5'));
})();

// Verschachtelt mit Drehung: aussen 90, innen 90 (relativ 0), innen zweite Gruppe 135 (relativ 45)
(function () {
  var c0 = [6000, 5000];
  function ab(p, A) { return rotP(p, c0, A * Math.PI / 180); }
  var p2 = ab([2000, 2000], 90), p3 = ab([4000, 2500], 90), p4 = ab([8000, 6000], 90), p5 = ab([9000, 3000], 135), p6 = ab([9500, 3600], 135);
  var F = [[2, p2[0], p2[1], 1000, 500, 90], [3, p3[0], p3[1], 900, 500, 90], [4, p4[0], p4[1], 1200, 600, 90 + 30], [5, p5[0], p5[1], 700, 300, 135 + 10], [6, p6[0], p6[1], 400, 300, 135]];
  var t = folie([sm(2, F[0][1], F[0][2], 1000, 500, 90), sm(3, F[1][1], F[1][2], 900, 500, 90), sm(4, F[2][1], F[2][2], 1200, 600, 120), sm(5, F[3][1], F[3][2], 700, 300, 145), sm(6, F[4][1], F[4][2], 400, 300, 135)]);
  var pf = { 2: ['a', 'b'], 3: ['a', 'b'], 4: ['a'], 5: ['a', 'c'], 6: ['a', 'c'] };
  var A = { a: 90, b: 90, c: 135 };
  var r = G(t, function (xml) { return pf[+/LWOBJ_(\d+)/.exec(xml)[1]]; }, 10, function (g) { return A[g]; });
  pruefe('V2: Tags ausgeglichen', balanciert(r));
  gleich('V2: drei Gruppen', anz(r, 'p:grpSp'), 3);
  pruefeLagen('V2: Lagen wie eingegeben', lagen(F), r);
  gleich('V2: rot der Gruppen (aussen 90, b relativ 0 = ohne rot, c relativ 45)', (r.match(/<p:grpSpPr><a:xfrm( rot="\d+")?>/g) || []).slice(1).map(function (s) { return /rot="(\d+)"/.test(s) ? RegExp.$1 / 60000 : 0; }), [90, 0, 45]);
})();

// Gedrehte Gruppe mit Tabelle: Rückfall ohne rot, mit Meldung; Lagen bleiben
(function () {
  var t = folie([sp(2, 1000, 1000, 800, 600, ' rot="2700000"'), tab(3, 3000, 1000, 1000, 500)]);
  ZUORD = { 2: 'a', 3: 'a' };
  var meld = [];
  var r = G(t, von, 10, function () { return 45; }, function (m) { meld.push(m); });
  pruefe('R: ohne rot an der Gruppe', !/<p:grpSpPr><a:xfrm rot/.test(r) && anz(r, 'p:grpSp') === 1);
  pruefe('R: Meldung vorhanden', meld.length === 1 && /Gruppe mit Drehung in PowerPoint ohne Gruppendrehung geschrieben/.test(meld[0]));
  pruefe('R: Kinder unverändert', r.indexOf('<a:xfrm rot="2700000"><a:off x="1000" y="1000"/>') >= 0 && r.indexOf('<p:xfrm><a:off x="3000" y="1000"/>') >= 0);
})();
// Drehung 0 und Funktion gegeben: gleich wie ohne
(function () {
  ZUORD = { 2: 'a', 3: 'a' };
  var t = folie([sp(2, 1000, 1000, 800, 600), sp(3, 3000, 1000, 800, 600, ' rot="1800000"')]);
  pruefe('S2: Drehung 0 = Stufe 1 (gleich)', G(t, von, 10, function () { return 0; }) === G(t, von, 10) && G(t, function (x) { return [von(x)]; }, 10) === G(t, von, 10));
})();
console.log(ok + ' von ' + (ok + fehler) + ' bestanden' + (fehler ? ', ' + fehler + ' Fehler' : ''));
process.exit(fehler ? 1 : 0);
