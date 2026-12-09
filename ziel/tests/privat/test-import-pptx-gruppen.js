/* test-import-pptx-gruppen.js: Test X-02c, PowerPoint-Import behält Gruppen (Lage, Drehung, Spiegelung, gemeinsame Gruppen-Id).
   Aufruf: node material-bau/werkzeug/test-import-pptx-gruppen.js   (aus dem Ordner Lernwerkzeug-Ueberarbeitung)
   Baut kleine PPTX-Dateien im Speicher (JSZip), liest sie mit der echten Bibliothek pptxtojson und prüft die reine Umrechnung
   LW.pptxImport._sammle / _gruppeVergeben aus src/js/46-import-pptx.js. Die Folienübernahme (bauen) und die Anzeige sind hier NICHT geprüft. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function nah(name, ist, soll) { pruefe(name + ' (ist ' + (typeof ist === 'number' ? Math.round(ist * 100) / 100 : ist) + ', soll ' + soll + ')', typeof ist === 'number' && Math.abs(ist - soll) < 0.6); }

/* Eingebaute Typen (Array, Object …) bewusst NICHT von aussen reichen: die Bibliothek prüft «constructor === Array» im eigenen Kontext. */
var k = { console: console, setTimeout: setTimeout, TextDecoder: TextDecoder, TextEncoder: TextEncoder, Blob: global.Blob, atob: atob, btoa: btoa, URL: URL, navigator: {}, document: { createElement: function () { return {}; } } };
k.window = k; k.self = k; k.globalThis = k;
vm.createContext(k);
['original/lib/jszip.min.js', 'original/lib/pptxtojson.umd.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, f), 'utf8'), k, { filename: f }); });
/* Attrappen für das, was 46-import-pptx.js beim Laden braucht */
var n = 0;
k.LW = { ui: { el: function () { return {}; } }, befehl: function () {}, funktionEcht: function () {}, esc: String, neueId: function (p) { return p + (++n); } };
vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', '46-import-pptx.js'), 'utf8'), k, { filename: '46-import-pptx.js' });
var I = k.LW.pptxImport;

/* ---------- PPTX im Speicher ---------- */
var NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
var E = 12700; // Punkt -> EMU
function xf(t, x, y, b, h, att) { return '<a:xfrm' + (att || '') + '><a:off x="' + x * E + '" y="' + y * E + '"/><a:ext cx="' + b * E + '" cy="' + h * E + '"/></a:xfrm>'; }
var idn = 1;
function form(name, x, y, b, h, att) {
  return '<p:sp><p:nvSpPr><p:cNvPr id="' + (++idn) + '" name="' + name + '"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>' + xf('a', x, y, b, h, att) +
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="de-CH"/><a:t>' + name + '</a:t></a:r></a:p></p:txBody></p:sp>';
}
function gruppe(name, off, ext, chOff, chExt, att, kinder) {
  return '<p:grpSp><p:nvGrpSpPr><p:cNvPr id="' + (++idn) + '" name="' + name + '"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm' + (att || '') + '>' +
    '<a:off x="' + off[0] * E + '" y="' + off[1] * E + '"/><a:ext cx="' + ext[0] * E + '" cy="' + ext[1] * E + '"/>' +
    '<a:chOff x="' + chOff[0] * E + '" y="' + chOff[1] * E + '"/><a:chExt cx="' + chExt[0] * E + '" cy="' + chExt[1] * E + '"/></a:xfrm></p:grpSpPr>' + kinder + '</p:grpSp>';
}
function pptx(inhalt) {
  var z = new k.JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>' +
    '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>');
  z.file('ppt/presentation.xml', '<?xml version="1.0" encoding="UTF-8"?><p:presentation ' + NS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="' + 960 * E + '" cy="' + 540 * E + '"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>');
  z.file('ppt/_rels/presentation.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>');
  var leer = '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>';
  z.file('ppt/slideMasters/slideMaster1.xml', '<?xml version="1.0" encoding="UTF-8"?><p:sldMaster ' + NS + '>' + leer + '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>');
  z.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>');
  z.file('ppt/slideLayouts/slideLayout1.xml', '<?xml version="1.0" encoding="UTF-8"?><p:sldLayout ' + NS + '>' + leer + '</p:sldLayout>');
  z.file('ppt/slideLayouts/_rels/slideLayout1.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>');
  z.file('ppt/theme/theme1.xml', '<?xml version="1.0" encoding="UTF-8"?><a:theme ' + NS + ' name="T"><a:themeElements><a:clrScheme name="c"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="111111"/></a:dk2><a:lt2><a:srgbClr val="EEEEEE"/></a:lt2><a:accent1><a:srgbClr val="FF0000"/></a:accent1><a:accent2><a:srgbClr val="00FF00"/></a:accent2><a:accent3><a:srgbClr val="0000FF"/></a:accent3><a:accent4><a:srgbClr val="FFFF00"/></a:accent4><a:accent5><a:srgbClr val="00FFFF"/></a:accent5><a:accent6><a:srgbClr val="FF00FF"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme><a:fontScheme name="f"><a:majorFont><a:latin typeface="Arial"/></a:majorFont><a:minorFont><a:latin typeface="Arial"/></a:minorFont></a:fontScheme><a:fmtScheme name="x"><a:fillStyleLst><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="1"/></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>');
  z.file('ppt/slides/slide1.xml', '<?xml version="1.0" encoding="UTF-8"?><p:sld ' + NS + '><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' + inhalt + '</p:spTree></p:cSld></p:sld>');
  z.file('ppt/slides/_rels/slide1.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>');
  return z.generateAsync({ type: 'arraybuffer' });
}
function lies(inhalt) {
  return pptx(inhalt).then(function (ab) { return k.pptxtojson.parse(ab); }).then(function (j) {
    var aus = { alle: [], gruppen: 0, nr: 0 };
    I._sammle(j.slides[0].elements, aus);
    var byName = {}; aus.alle.forEach(function (a) { byName[a.e.name] = a; });
    return { aus: aus, n: byName };
  });
}
/* Lage in Seitenkoordinaten (pt): linke obere Ecke aus der Mitte */
function lage(a) { return { x: a.x, y: a.y, b: a.b, h: a.h }; }

var fall = [];
/* 1: Gruppe, chOff ≠ off, chExt ≠ ext (Faktor 2) */
fall.push(lies(gruppe('G1', [100, 100], [200, 100], [10, 10], [100, 50], '', form('A', 10, 10, 50, 25) + form('B', 60, 35, 50, 25))).then(function (r) {
  var a = r.n.A, b = r.n.B;
  pruefe('1: Elemente gesammelt', !!a && !!b);
  nah('1: A.x', a.x, 100); nah('1: A.y', a.y, 100); nah('1: A.b (skaliert)', a.b, 100); nah('1: A.h (skaliert)', a.h, 50);
  nah('1: B.x', b.x, 200); nah('1: B.y', b.y, 150);
  pruefe('1: gemeinsame Gruppe', a.gruppe && a.gruppe === b.gruppe);
}));
/* 2: Gruppe um 90° gedreht (Mitte 450/125) */
fall.push(lies(gruppe('G2', [400, 100], [100, 50], [400, 100], [100, 50], ' rot="5400000"', form('A', 400, 100, 50, 50) + form('B', 450, 100, 50, 50))).then(function (r) {
  var a = r.n.A, b = r.n.B;
  nah('2: A.x (Mitte 450, oben)', a.x, 425); nah('2: A.y', a.y, 75);
  nah('2: B.x', b.x, 425); nah('2: B.y', b.y, 125);
  nah('2: A.drehung', a.rot, 90); nah('2: B.drehung', b.rot, 90);
  pruefe('2: gemeinsame Gruppe', a.gruppe && a.gruppe === b.gruppe);
}));
/* 3: Form mit flipH und eigener Drehung, ausserhalb jeder Gruppe */
fall.push(lies(form('F', 50, 50, 100, 40, ' flipH="1" rot="1800000"')).then(function (r) {
  var f = r.n.F;
  pruefe('3: flipH', f.fh === true); pruefe('3: kein flipV', !f.fv); nah('3: Drehung 30', f.rot, 30); pruefe('3: keine Gruppe', !f.gruppe);
  nah('3: x', f.x, 50);
}));
/* 4: verschachtelt: äussere Gruppe mit Form und innerer, gespiegelter Gruppe */
fall.push(lies(gruppe('Aussen', [0, 0], [200, 100], [0, 0], [200, 100], '',
  form('A', 0, 0, 40, 20) + gruppe('Innen', [100, 0], [100, 50], [100, 0], [100, 50], ' flipH="1"', form('B', 100, 0, 30, 20) + form('C', 170, 30, 30, 20))) +
  form('Z', 500, 400, 20, 20)).then(function (r) {
  var a = r.n.A, b = r.n.B, c = r.n.C, z = r.n.Z;
  pruefe('4: alle drei Blätter gesammelt', !!a && !!b && !!c);
  pruefe('4: B und C in der inneren Gruppe, A in der äusseren', b.gruppe && b.gruppe === c.gruppe && a.gruppe && a.gruppe !== b.gruppe);
  var fr4 = [{ r: {}, g: a.gruppe }, { r: {}, g: b.gruppe }, { r: {}, g: c.gruppe }], g4 = I._gruppeVergeben(fr4, function () { return 'ID' + (++n); }, r.aus.gk);
  pruefe('4: innere Gruppe hat eltern = äussere', !!g4 && g4[fr4[1].r.gruppe].eltern === fr4[0].r.gruppe && g4[fr4[0].r.gruppe].eltern === null);
  pruefe('4: Form ausserhalb ohne Gruppe', !z.gruppe);
  /* innere Gruppe, Mitte x=150: B (100..130) -> 170..200; C (170..200) -> 100..130 */
  nah('4: B.x gespiegelt', b.x, 170); nah('4: C.x gespiegelt', c.x, 100); nah('4: B.y', b.y, 0); nah('4: C.y', c.y, 30);
  pruefe('4: B spiegelH', b.fh === true); pruefe('4: A nicht gespiegelt', !a.fh);
}));
/* 5: gedrehte und gespiegelte Gruppe: Spiegel schaltet um, Drehung wird negiert (S·R(d) = R(−d)·S) */
fall.push(lies(gruppe('G5', [100, 100], [100, 100], [100, 100], [100, 100], ' rot="2700000" flipH="1"', form('A', 100, 100, 40, 40, ' flipH="1" rot="600000"') + form('B', 160, 160, 40, 40))).then(function (r) {
  var a = r.n.A, b = r.n.B;
  pruefe('5: A: Spiegel von Gruppe und Form heben sich auf', !a.fh);
  pruefe('5: B: Spiegel von der Gruppe', b.fh === true);
  nah('5: A.drehung = 45 + (−10)', a.rot, 35); nah('5: B.drehung = 45', b.rot, 45);
  /* Mitte B (180,180), Gruppenmitte (150,150): dx=30,dy=30 -> flipH: -30,30 -> 45° im Uhrzeigersinn: x'=-30c-30s=-42.43, y'=-30s+30c=0 -> (107.57,150) */
  nah('5: B.Mitte x', b.x + b.b / 2, 107.57); nah('5: B.Mitte y', b.y + b.h / 2, 150);
}));
/* 6: Gruppen-Ids: nur wo mindestens 2 Rahmen (Einzelkind bekommt keine Gruppe) */
var fr = [{ r: {}, g: 'g1' }, { r: {}, g: 'g1' }, { r: {}, g: 'g2' }, { r: {}, g: '' }];
I._gruppeVergeben(fr, function () { return 'ID'; });
pruefe('6: zwei Kinder: Gruppe', fr[0].r.gruppe === 'ID' && fr[1].r.gruppe === 'ID');
pruefe('6: ein Kind: keine Gruppe', !fr[2].r.gruppe); pruefe('6: ohne Gruppe bleibt ohne', !fr[3].r.gruppe);

/* 7: verschachtelt, aussen 90°, innen 45° (Summe 135 auf der Seite): Gruppen-Eintrag, eltern, absolute Drehung */
fall.push(lies(gruppe('Aussen', [100, 100], [200, 100], [100, 100], [200, 100], ' rot="5400000"',
  form('A', 100, 100, 40, 20) + gruppe('Innen', [200, 100], [100, 50], [200, 100], [100, 50], ' rot="2700000"', form('B', 200, 100, 30, 20) + form('C', 270, 130, 30, 20)))).then(function (r) {
  var fr = [], g;
  ['A', 'B', 'C'].forEach(function (nm) { fr.push({ r: {}, g: r.n[nm].gruppe }); });
  g = I._gruppeVergeben(fr, function () { return 'G' + (++n); }, r.aus.gk);
  pruefe('7: Eintrag vorhanden', !!g);
  var ia = fr[0].r.gruppe, ib = fr[1].r.gruppe;
  pruefe('7: A an äusserer, B und C an innerer', ia && ib && ia !== ib && fr[2].r.gruppe === ib);
  pruefe('7: innere eltern = äussere, äussere oberste', g && g[ib].eltern === ia && g[ia].eltern === null);
  nah('7: äussere drehung 90', g && g[ia].drehung, 90); nah('7: innere drehung 135 (absolut)', g && g[ib].drehung, 135);
  pruefe('7: kein Spiegel', g && !g[ia].spiegelH && !g[ib].spiegelV);
  nah('7: B.rot 135', r.n.B.rot, 135);
}));
/* 8: nur eine Gruppe, 45° gedreht, zwei Kinder: Eintrag mit Drehung, eltern null */
fall.push(lies(gruppe('G8', [100, 100], [100, 50], [100, 100], [100, 50], ' rot="2700000"', form('A', 100, 100, 50, 50) + form('B', 150, 100, 50, 50))).then(function (r) {
  var fr = [{ r: {}, g: r.n.A.gruppe }, { r: {}, g: r.n.B.gruppe }], g = I._gruppeVergeben(fr, function () { return 'H' + (++n); }, r.aus.gk);
  pruefe('8: Eintrag', !!g && !!fr[0].r.gruppe && fr[0].r.gruppe === fr[1].r.gruppe);
  nah('8: drehung 45', g && g[fr[0].r.gruppe].drehung, 45); pruefe('8: oberste', g && g[fr[0].r.gruppe].eltern === null);
}));
/* 9: innere Gruppe mit nur einem Rahmen: der Rahmen hängt direkt an der äusseren */
fall.push(lies(gruppe('Aussen', [0, 0], [200, 100], [0, 0], [200, 100], '',
  form('A', 0, 0, 40, 20) + form('B', 50, 0, 40, 20) + gruppe('Innen', [100, 0], [50, 50], [100, 0], [50, 50], ' rot="2700000"', form('C', 100, 0, 30, 20)))).then(function (r) {
  var fr = ['A', 'B', 'C'].map(function (nm) { return { r: {}, g: r.n[nm].gruppe }; }), g = I._gruppeVergeben(fr, function () { return 'K' + (++n); }, r.aus.gk);
  pruefe('9: alle drei an derselben Gruppe', fr[0].r.gruppe && fr[0].r.gruppe === fr[1].r.gruppe && fr[1].r.gruppe === fr[2].r.gruppe);
  pruefe('9: einfache Gruppe ohne Drehung: kein Eintrag nötig', g === null);
}));

Promise.all(fall).then(function () { console.log(fehler ? fehler + ' FEHLER, ' + ok + ' ok' : 'import-pptx-gruppen: alles ok (' + ok + ')'); process.exit(fehler ? 1 : 0); }, function (e) { console.log('FEHLER (Ausnahme): ' + (e && e.stack || e)); process.exit(1); });
