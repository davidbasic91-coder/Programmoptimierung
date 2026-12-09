/* test-pptx-titelfolie-stil.js: PowerPoint-Export, Platzhalter der Layouts (Titelfolie ctrTitle/subTitle, Layouttypen) und Füllung/Kontur von Textrahmen (rahmen.stil);
   PowerPoint-Import: normAutofit/spAutoFit und Füllung/Kontur zurücklesen. Ohne Browser (PptxGenJS, JSZip, pptxtojson aus neu/lib bzw. original/lib).
   Aufruf: node material-bau/werkzeug/test-pptx-titelfolie-stil.js   (aus dem Ordner Lernwerkzeug-Ueberarbeitung; vorher sh pruefen.sh, damit neu/lib da ist)
   NICHT geprüft: wie echtes PowerPoint die Platzhalter und Rahmen zeigt (nur das XML). */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..');
var fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
var LIB = fs.existsSync(path.join(P, 'neu/lib/pptxgen.bundle.js')) ? path.join(P, 'neu/lib') : path.join(P, 'original/lib');

function umgebung(dateien) {
  var n = 0;
  var c = { console: console, JSON: JSON, Object: Object, Array: Array, Math: Math, String: String, Number: Number, isFinite: isFinite, parseInt: parseInt, parseFloat: parseFloat,
    RegExp: RegExp, Error: Error, Promise: Promise, Uint8Array: Uint8Array, Uint16Array: Uint16Array, Uint32Array: Uint32Array, Int32Array: Int32Array, Float32Array: Float32Array,
    ArrayBuffer: ArrayBuffer, DataView: DataView, TextEncoder: TextEncoder, TextDecoder: TextDecoder, setTimeout: setTimeout, clearTimeout: clearTimeout, Buffer: Buffer, Date: Date,
    Blob: Blob, Map: Map, Set: Set, Symbol: Symbol, Function: Function, encodeURIComponent: encodeURIComponent, decodeURIComponent: decodeURIComponent, escape: escape, unescape: unescape,
    btoa: btoa, atob: atob, URL: URL, navigator: { userAgent: 'node' } };
  var huelle = function () { return { style: {}, setAttribute: function () {}, appendChild: function () {}, removeChild: function () {} }; };
  c.document = { createElement: function (tag) {
    if (tag !== 'template') return huelle();
    var o = { content: { childNodes: [], querySelectorAll: function () { return []; }, normalize: function () {} } };
    Object.defineProperty(o, 'innerHTML', { set: function (h) { o.content.childNodes = h ? [{ nodeType: 3, nodeValue: String(h).replace(/&amp;/g, '&') }] : []; } });
    return o;
  }, getElementsByTagName: function () { return []; }, addEventListener: function () {} };
  c.document.documentElement = c.document.head = c.document.body = huelle();
  c.window = c; c.self = c; c.globalThis = c;
  vm.createContext(c);
  vm.runInContext('window.LW = {};', c);
  var L = c.LW;
  L.neueId = function (p) { return p + (++n); }; L.jetzt = function () { return 0; }; L.textAus = function (h) { return String(h).replace(/<[^>]*>/g, ''); };
  L.saeubern = function (h) { return String(h); }; L.esc = String; L.ui = { el: function () { return {}; } }; L.befehl = function () {}; L.zustand = {}; L.funktionEcht = function () {};
  L.SCHRIFTEN = ['Inter', 'Century Gothic'];
  L.dateiname = function (x) { return x; };
  L.rahmenBloecke = function (r) { return r.bloecke || []; };   // Attrappe für 06b-story.js
  L.ladeSkript = function (u) { vm.runInContext(fs.readFileSync(path.join(LIB, path.basename(u)), 'utf8'), c, { filename: u }); return Promise.resolve(); };
  L.medien = { hole: function () { return Promise.resolve(null); } };
  L.dossier = { jederBlock: function (d, f) { (d.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) { f(b, r, s); }); }); }); },
    index: function () { return { fussnoten: [], abbildungen: [], ueberschriften: [], nr: [], seiteVon: {} }; }, ueberschriften: function () { return []; },
    aufloesen: function (d) { return JSON.parse(JSON.stringify(d)); }, htmlStellen: function () { return []; }, zeileLeer: function () { return true; },
    textOhne: function (h) { return String(h).replace(/<[^>]*>/g, ''); }, verzeichnis: function () { return []; } };
  dateien.forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(P, 'src/js', f), 'utf8'), c, { filename: f }); });
  return { c: c, L: L };
}
var E = umgebung(['06-modell.js', '42-export-pptx.js']), L = E.L;
vm.runInContext(fs.readFileSync(path.join(LIB, 'jszip.min.js'), 'utf8'), E.c);
var JSZip = E.c.JSZip;

function probe() {
  var d = L.neuesDokument('Probe', 'praesentation');
  d.seiten[0].rahmen[0].bloecke[0].html = 'Haupttitel'; d.seiten[0].rahmen[1].bloecke[0].html = 'Untertitel';
  var s2 = L.neueSeite(d, 'titel-inhalt'); s2.rahmen[0].bloecke[0].html = 'Folientitel'; s2.rahmen[1].bloecke[0].html = 'Inhaltstext'; d.seiten.push(s2);
  var s3 = L.neueSeite(d, 'nur-titel'); s3.rahmen[0].bloecke[0].html = 'Nur Titel'; d.seiten.push(s3);
  var s4 = L.neueSeite(d, 'zwei-inhalte'); s4.rahmen[0].bloecke[0].html = 'Zwei'; s4.rahmen[1].bloecke[0].html = 'Links'; s4.rahmen[2].bloecke[0].html = 'Rechts'; d.seiten.push(s4);
  var s5 = L.neueSeite(d, 'abschnitt'); s5.rahmen[0].bloecke[0].html = 'Abschnitt'; d.seiten.push(s5);
  var s6 = L.neueSeite(d, 'leer'); s6.rahmen.push(L.neuerRahmen(20, 20, 100, 40, [L.neuerBlock('folientext', 'Freier Text')])); d.seiten.push(s6);
  L.zustand.doc = d;
  return d;
}
var WARTE = Promise.resolve();
function erzeugen(d) {   // nacheinander: der Export hält seinen Zustand modulweit
  var lauf = WARTE.then(function () { return erzeugenJetzt(d); });
  WARTE = lauf.then(function () {}, function () {});
  return lauf;
}
function erzeugenJetzt(d) {
  return L.pptx.erzeuge(d).then(function (blob) { return blob.arrayBuffer(); }).then(function (ab) { return JSZip.loadAsync(Buffer.from(ab)); }).then(function (z) {
    var dat = {}, pfade = [];
    z.forEach(function (p, f) { if (!f.dir && /\.(xml|rels)$/.test(p)) pfade.push(p); });
    return Promise.all(pfade.map(function (p) { return z.file(p).async('string').then(function (t) { dat[p] = t; }); })).then(function () { return dat; });
  });
}
function layoutVon(dat, nr) {
  var rel = dat['ppt/slides/_rels/slide' + nr + '.xml.rels'], m = /Target="\.\.\/slideLayouts\/(slideLayout\d+\.xml)"/.exec(rel);
  return m ? dat['ppt/slideLayouts/' + m[1]] : '';
}
function phs(xml) { return (xml.match(/<p:ph\b[^>]*>/g) || []).map(function (p) { return { typ: (/type="([^"]+)"/.exec(p) || [])[1] || null, idx: (/idx="(\d+)"/.exec(p) || [])[1] || null }; }); }
function layoutTyp(l) { return (/<p:sldLayout\b[^>]*?\btype="([^"]+)"/.exec(l) || [])[1] || null; }
function sp(xml, text) { return xml.split('<p:sp>').filter(function (s) { return s.indexOf('<a:t>' + text + '</a:t>') >= 0; })[0] || ''; }
function spPr(s) { return (/<p:spPr>[\s\S]*?<\/p:spPr>/.exec(s) || [''])[0]; }

var teil1 = erzeugen(probe()).then(function (dat) {
  var typen = [1, 2, 3, 4, 5, 6].map(function (i) { return layoutTyp(layoutVon(dat, i)); });
  gleich('1: Layouttypen der sechs Folien', typen, ['title', 'obj', 'titleOnly', 'twoObj', 'secHead', 'blank']);
  var s1 = dat['ppt/slides/slide1.xml'], l1 = layoutVon(dat, 1);
  gleich('1: Titelfolie (Folie): ctrTitle und subTitle', phs(s1).map(function (p) { return p.typ; }), ['ctrTitle', 'subTitle']);
  gleich('1: Titelfolie (Layout): ctrTitle und subTitle', phs(l1).map(function (p) { return p.typ; }), ['ctrTitle', 'subTitle']);
  gleich('1: Idx der Folie = Idx des Layouts (PowerPoint verbindet darüber)', phs(s1).map(function (p) { return p.idx; }), phs(l1).map(function (p) { return p.idx; }));
  pruefe('1: Titel und Untertitel stehen in den Platzhaltern', /<p:ph\b[^>]*ctrTitle[\s\S]*Haupttitel/.test(s1) && /<p:ph\b[^>]*subTitle[\s\S]*Untertitel/.test(s1));
  var s2 = dat['ppt/slides/slide2.xml'], l2 = layoutVon(dat, 2);
  gleich('2: Titel und Inhalt (Folie): title und Inhalt (ohne type = obj)', phs(s2).map(function (p) { return p.typ; }), ['title', null]);
  gleich('2: Titel und Inhalt (Layout)', phs(l2).map(function (p) { return p.typ; }), ['title', null]);
  gleich('2: Idx gleich', phs(s2).map(function (p) { return p.idx; }), phs(l2).map(function (p) { return p.idx; }));
  pruefe('2: Inhaltstext im Inhaltsplatzhalter', /<p:ph\b[^>]*\/>[\s\S]*?Inhaltstext/.test(s2.slice(s2.indexOf('Folientitel') + 5)));
  gleich('3: Nur Titel: ein Platzhalter title', phs(dat['ppt/slides/slide3.xml']).map(function (p) { return p.typ; }), ['title']);
  var s4 = dat['ppt/slides/slide4.xml'], l4 = layoutVon(dat, 4), i4 = phs(s4).map(function (p) { return p.idx; });
  gleich('4: Zwei Inhalte (Folie)', phs(s4).map(function (p) { return p.typ; }), ['title', null, null]);
  pruefe('4: Zwei Inhalte: verschiedene Idx, gleich dem Layout', i4[1] !== i4[2] && JSON.stringify(i4) === JSON.stringify(phs(l4).map(function (p) { return p.idx; })));
  pruefe('4: Links und Rechts in der richtigen Reihenfolge', s4.indexOf('Links') > 0 && s4.indexOf('Links') < s4.indexOf('Rechts'));
  gleich('5: Abschnitt: title', phs(dat['ppt/slides/slide5.xml']).map(function (p) { return p.typ; }), ['title']);
  gleich('6: Leere Folie mit freiem Text: kein Platzhalter', phs(dat['ppt/slides/slide6.xml']), []);
  /* kein Platzhalter-Typ «body» und kein «title» in der Titelfolie übrig */
  pruefe('1: kein Platzhalter mit type="title" oder "body" auf der Titelfolie', !/<p:ph\b[^>]*type="(title|body)"/.test(s1 + l1));
});

/* ---------- Füllung und Kontur ---------- */
function mitStil(stil, rolleInhalt) {
  var d = probe();
  var folie = d.seiten[1], r = rolleInhalt ? folie.rahmen[1] : null;
  if (!r) { r = L.neuerRahmen(20, 150, 100, 20, [L.neuerBlock('folientext', 'Freier Rahmen')]); folie.rahmen.push(r); }
  if (stil) r.stil = stil;
  return { d: d, r: r };
}
var STIL = { fuellung: '#FFE9A8', kontur: { farbe: '#9A4A22', breite: 2, art: 'gestrichelt' } };
var teil2 = erzeugen(mitStil(STIL, false).d).then(function (dat) {
  var s = dat['ppt/slides/slide2.xml'], x = sp(s, 'Freier Rahmen'), pr = spPr(x);
  pruefe('7: freier Textrahmen: Füllung a:solidFill FFE9A8 im spPr', /<a:solidFill><a:srgbClr val="FFE9A8"\/><\/a:solidFill>/.test(pr));
  pruefe('7: freier Textrahmen: Kontur a:ln w=25400 mit Farbe und Strich', /<a:ln w="25400"><a:solidFill><a:srgbClr val="9A4A22"\/><\/a:solidFill><a:prstDash val="dash"\/><\/a:ln>/.test(pr));
});
var teil3 = erzeugen(mitStil(STIL, true).d).then(function (dat) {
  var s = dat['ppt/slides/slide2.xml'], x = sp(s, 'Inhaltstext'), pr = spPr(x);
  pruefe('8: Inhalts-Platzhalter bleibt Platzhalter', /<p:ph\b/.test(x));
  pruefe('8: Platzhalter: Füllung', /<a:solidFill><a:srgbClr val="FFE9A8"\/><\/a:solidFill>/.test(pr));
  pruefe('8: Platzhalter: Kontur', /<a:ln w="25400"><a:solidFill><a:srgbClr val="9A4A22"\/><\/a:solidFill><a:prstDash val="dash"\/><\/a:ln>/.test(pr));
  pruefe('8: genau ein a:ln im spPr', (pr.match(/<a:ln\b/g) || []).length === 1);
});
/* nur Füllung / nur Kontur / gepunktet / Farbe @rolle */
var teil4 = Promise.all([
  erzeugen(mitStil({ fuellung: '#112233' }, false).d), erzeugen(mitStil({ kontur: { farbe: '#445566', breite: 1.5, art: 'voll' } }, false).d),
  erzeugen(mitStil({ kontur: { farbe: '#445566', breite: 1, art: 'gepunktet' } }, false).d), erzeugen(mitStil({ fuellung: '@akzent' }, false).d),
  erzeugen(mitStil({ kontur: { farbe: '#445566', breite: 0 } }, false).d)
]).then(function (t) {
  var pr = t.map(function (dat) { return spPr(sp(dat['ppt/slides/slide2.xml'], 'Freier Rahmen')); });
  pruefe('9: nur Füllung: solidFill 112233, keine Kontur-Farbe', /<a:srgbClr val="112233"/.test(pr[0]) && !/<a:ln[^>]*><a:solidFill>/.test(pr[0]));
  pruefe('9: nur Kontur: ln w=19050, Farbe 445566, durchgezogen, keine Füllfarbe', /<a:ln w="19050"><a:solidFill><a:srgbClr val="445566"\/>/.test(pr[1]) && !/<a:prstDash val="dash"/.test(pr[1]) && !/<a:solidFill><a:srgbClr val="445566"\/><\/a:solidFill><a:ln/.test(pr[1]));
  pruefe('9: gepunktet: sysDot', /<a:prstDash val="sysDot"\/>/.test(pr[2]));
  pruefe('9: Farbe @akzent wird aufgelöst (6 Hexstellen)', /<a:solidFill><a:srgbClr val="[0-9A-F]{6}"\/><\/a:solidFill>/.test(pr[3]));
  pruefe('9: Kontur mit Breite 0: keine Kontur', !/<a:ln w=/.test(pr[4]));
});
/* Ohne rahmen.stil gleiches XML (auch bei unbeachteten Stilwerten) */
var teil5 = Promise.all([erzeugen(mitStil(null, false).d), erzeugen(mitStil({ radius: 4, innen: 2, deckkraft: 0.8 }, false).d), erzeugen(mitStil({}, false).d)]).then(function (t) {
  var a = t[0]['ppt/slides/slide2.xml'], b = t[1]['ppt/slides/slide2.xml'], c = t[2]['ppt/slides/slide2.xml'];
  pruefe('10: ohne stil: spPr ohne Füllfarbe und ohne Kontur-Farbe', !/<a:solidFill>/.test(spPr(sp(a, 'Freier Rahmen'))) );
  pruefe('10: stil nur mit Ecken/Innenabstand/Deckkraft: Folien-XML gleich wie ohne stil', a === b);
  pruefe('10: leeres stil-Objekt: Folien-XML gleich wie ohne stil', a === c);
});
/* Rahmen aus mehreren Teilen (Absatz mit Linie) und stil: eine Rechteck-Form dahinter */
var teil6 = (function () {
  var m = mitStil(STIL, false), r = m.r;
  m.d.vorlagen.deko = Object.assign({}, m.d.vorlagen.folientext, { id: 'deko', linieUnten: { breite: 1, farbe: '#9A4A22', abstand: 1, stil: 'voll' } });
  r.bloecke.push(L.neuerBlock('deko', 'Absatz mit Linie'));
  return erzeugen(m.d).then(function (dat) {
    var s = dat['ppt/slides/slide2.xml'];
    pruefe('11: Rahmen mit mehreren Textfeldern (Linie am Absatz): Füllung und Kontur als Rechteck dahinter', /<a:prstGeom prst="rect">[\s\S]*?FFE9A8[\s\S]*?<a:ln w="25400">/.test(s.split('<p:sp>').filter(function (q) { return q.indexOf('<a:t>') < 0 && q.indexOf('FFE9A8') >= 0; })[0] || ''));
  });
})();

/* ---------- Import ---------- */
var kI = { console: console, setTimeout: setTimeout, TextDecoder: TextDecoder, TextEncoder: TextEncoder, Blob: global.Blob, atob: atob, btoa: btoa, URL: URL, navigator: {}, document: { createElement: function () { return {}; } } };
kI.window = kI; kI.self = kI; kI.globalThis = kI; vm.createContext(kI);
['jszip.min.js', 'pptxtojson.umd.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(LIB, f), 'utf8'), kI, { filename: f }); });
var ni = 0;
kI.LW = { ui: { el: function () { return {}; } }, befehl: function () {}, funktionEcht: function () {}, esc: String, neueId: function (p) { return p + (++ni); } };
vm.runInContext(fs.readFileSync(path.join(P, 'src/js/46-import-pptx.js'), 'utf8'), kI, { filename: '46-import-pptx.js' });
var I = kI.LW.pptxImport;
var NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
var EMU = 12700;
function textForm(id, name, x, y, b, h, sppr, body) {
  return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="' + name + '"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="' + x * EMU + '" y="' + y * EMU + '"/><a:ext cx="' + b * EMU + '" cy="' + h * EMU + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' + (sppr || '') +
    '</p:spPr><p:txBody>' + (body || '<a:bodyPr/>') + '<a:lstStyle/><a:p><a:r><a:rPr lang="de-CH"/><a:t>' + name + '</a:t></a:r></a:p></p:txBody></p:sp>';
}
function pptxDatei(inhalt) {
  var z = new kI.JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>' +
    '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>');
  z.file('ppt/presentation.xml', '<?xml version="1.0" encoding="UTF-8"?><p:presentation ' + NS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="' + 960 * EMU + '" cy="' + 540 * EMU + '"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>');
  z.file('ppt/_rels/presentation.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>');
  var leer = '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>';
  z.file('ppt/slideMasters/slideMaster1.xml', '<?xml version="1.0" encoding="UTF-8"?><p:sldMaster ' + NS + '>' + leer + '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>');
  z.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>');
  z.file('ppt/slideLayouts/slideLayout1.xml', '<?xml version="1.0" encoding="UTF-8"?><p:sldLayout ' + NS + '>' + leer + '</p:sldLayout>');
  z.file('ppt/slideLayouts/_rels/slideLayout1.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>');
  z.file('ppt/theme/theme1.xml', '<?xml version="1.0" encoding="UTF-8"?><a:theme ' + NS + ' name="T"><a:themeElements><a:clrScheme name="c"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="333333"/></a:dk2><a:lt2><a:srgbClr val="EEEEEE"/></a:lt2><a:accent1><a:srgbClr val="9A4A22"/></a:accent1><a:accent2><a:srgbClr val="4472C4"/></a:accent2><a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4><a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="f"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="x"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>');
  z.file('ppt/slides/slide1.xml', '<?xml version="1.0" encoding="UTF-8"?><p:sld ' + NS + '><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' + inhalt + '</p:spTree></p:cSld></p:sld>');
  z.file('ppt/slides/_rels/slide1.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>');
  return z.generateAsync({ type: 'arraybuffer' });
}
var FARBE = '<a:solidFill><a:srgbClr val="FFE9A8"/></a:solidFill><a:ln w="25400"><a:solidFill><a:srgbClr val="9A4A22"/></a:solidFill><a:prstDash val="dash"/></a:ln>';
var teil7 = pptxDatei(
  textForm(2, 'AutoText', 10, 10, 300, 50, '', '<a:bodyPr><a:normAutofit fontScale="70000" lnSpcReduction="20000"/></a:bodyPr>') +
  textForm(3, 'AutoLeer', 10, 80, 300, 50, '', '<a:bodyPr><a:normAutofit/></a:bodyPr>') +
  textForm(4, 'AutoForm', 10, 150, 300, 50, '', '<a:bodyPr><a:spAutoFit/></a:bodyPr>') +
  textForm(5, 'AutoNie', 10, 220, 300, 50, '', '<a:bodyPr><a:noAutofit/></a:bodyPr>') +
  textForm(6, 'AutoOhne', 10, 290, 300, 50, '', '<a:bodyPr/>')
).then(function (ab) {
  return kI.JSZip.loadAsync(ab).then(function (z) { return z.file('ppt/slides/slide1.xml').async('string'); });
}).then(function (xml) {
  pruefe('12: _autofitAusXml ist vorhanden', typeof I._autofitAusXml === 'function');
  if (typeof I._autofitAusXml !== 'function') return;
  gleich('12: normAutofit/spAutoFit je Form-Id', I._autofitAusXml(xml), { 2: 'text', 3: 'text', 4: 'form' });
});

var teil8 = pptxDatei(
  textForm(2, 'MitFarbe', 10, 10, 300, 50, FARBE) + textForm(3, 'NurFuellung', 10, 80, 300, 50, '<a:solidFill><a:srgbClr val="112233"/></a:solidFill>') +
  textForm(4, 'NurKontur', 10, 150, 300, 50, '<a:ln w="19050"><a:solidFill><a:srgbClr val="445566"/></a:solidFill></a:ln>') +
  textForm(5, 'Gepunktet', 10, 220, 300, 50, '<a:ln w="12700"><a:solidFill><a:srgbClr val="445566"/></a:solidFill><a:prstDash val="sysDot"/></a:ln>') +
  textForm(6, 'Ohne', 10, 290, 300, 50, '') + textForm(7, 'KeineFuell', 10, 360, 300, 50, '<a:noFill/><a:ln><a:noFill/></a:ln>')
).then(function (ab) { return kI.pptxtojson.parse(ab); }).then(function (j) {
  var byName = {}; j.slides[0].elements.forEach(function (e) { byName[e.name] = e; });
  pruefe('13: _stilAus ist vorhanden', typeof I._stilAus === 'function');
  if (typeof I._stilAus !== 'function') return;
  gleich('13: Füllung und gestrichelte Kontur', I._stilAus(byName.MitFarbe), { fuellung: '#FFE9A8', kontur: { farbe: '#9A4A22', breite: 2, art: 'gestrichelt' } });
  gleich('13: nur Füllung', I._stilAus(byName.NurFuellung), { fuellung: '#112233' });
  gleich('13: nur Kontur (1,5 pt, durchgezogen)', I._stilAus(byName.NurKontur), { kontur: { farbe: '#445566', breite: 1.5, art: 'voll' } });
  gleich('13: gepunktet', I._stilAus(byName.Gepunktet), { kontur: { farbe: '#445566', breite: 1, art: 'gepunktet' } });
  gleich('13: ohne Füllung und Kontur: null', I._stilAus(byName.Ohne), null);
  gleich('13: noFill: null', I._stilAus(byName.KeineFuell), null);
  gleich('13: Rückgabe leerer Eingabe', I._stilAus(null), null);
});

Promise.all([teil1, teil2, teil3, teil4, teil5, teil6, teil7, teil8]).then(function () {
  console.log((fehler ? fehler + ' Fehler, ' : '') + ok + ' bestanden' + (fehler ? '' : ' (Prüfungen)'));
  process.exit(fehler ? 1 : 0);
}, function (e) { console.log('FEHLER: bricht ab: ' + (e && e.stack || e)); process.exit(1); });
