/* test-word-rueckweg.js: A12, Word hin und zurück, ohne Browser. Aufruf: node material-bau/werkzeug/test-word-rueckweg.js   (aus dem Ordner des Lernwerkzeugs; braucht neu/lib nach `sh pruefen.sh`)
   Umgebungsvariablen LW_SRC44 / LW_SRC45: andere Fassung der Quelle prüfen (zum Beispiel die vorherige, mit `git show HEAD:src/js/45-export-word.js`).
   Geprüft:
   1. Export: Titel, 7 Absätze und ein freies Bild (Rahmen typ 'bild', rolle 'frei'): das Bild steht als wp:anchor (relativ zur Seite) in einem Trägerabsatz am Anfang.
   2. Import (dokumentPlan mit einem kleinen XML-Ersatz für den Browser-DOM): der Anker wird als freier Bildrahmen geplant (Lage, Grösse, Bilddatei, Alt-Text), das w:drawing
      verschwindet aus dem Absatz, der Trägerabsatz bekommt nur den Marker «fb<k>» (kein Marker «le», kein Bild im Fliesstext); Bilder mit Bezug zur Spalte/zum Absatz
      bleiben wie bisher (kein Bildrahmen, das Bild bleibt im Absatz). mammoth (aus neu/lib, läuft auch in Node) sieht danach nur noch den Marker im Trägerabsatz.
   3. Bildrahmen anlegen: bildMedienAnlegen (Medium in die Ablage) und bilderSetzen (freier Bildrahmen auf der Seite des Absatzes, Lage und Grösse in mm).
   4. SVG im Word-Export: Bildblock und Bildrahmen mit SVG-Medium werden als PNG eingebettet (kein «[Bild fehlt]»).
   NICHT geprüft (braucht den Browser-DOM): blockBauen mit dem Marker (gelesen), die ganze Rundreise, Word selbst. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..'), fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
function anz(s, re) { return (s.match(re) || []).length; }
function bibPfad(n) { var a = path.join(P, 'neu/lib', n), b = path.join(P, 'original/lib', n); return fs.existsSync(a) ? a : b; }
var JSZip = require(bibPfad('jszip.min.js'));
var PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
var SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>';
var SRC44 = process.env.LW_SRC44 ? path.resolve(process.env.LW_SRC44) : path.join(P, 'src/js/44-import-word.js');
var SRC45 = process.env.LW_SRC45 ? path.resolve(process.env.LW_SRC45) : path.join(P, 'src/js/45-export-word.js');

/* ---------- Export-Umgebung (wie test-word-runde14.js) ---------- */
function umgebung(datei45) {
  var k = { console: { log: console.log, warn: function () {}, error: console.error }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, RegExp: RegExp, String: String, Promise: Promise,
    Map: Map, Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer, DataView: DataView, TextEncoder: TextEncoder, TextDecoder: TextDecoder, Buffer: Buffer, setTimeout: setTimeout, clearTimeout: clearTimeout,
    atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); },
    document: { addEventListener: function () {}, getElementById: function () { return null; }, querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      body: { appendChild: function () {}, classList: { add: function () {} } }, documentElement: { style: {} }, head: { appendChild: function () {} }, createDocumentFragment: function () { return { appendChild: function () {} }; },
      createElement: function () {
        var e = { content: { textContent: '', childNodes: [] }, style: {}, setAttribute: function () {}, appendChild: function () {} };
        Object.defineProperty(e, 'innerHTML', { set: function (h) { e.content.childNodes = h ? [{ nodeType: 3, nodeValue: String(h) }] : []; }, get: function () { return ''; } });
        return e;
      } },
    navigator: {}, addEventListener: function () {}, matchMedia: function () { return { matches: false, addEventListener: function () {} }; } };
  k.window = k; k.self = k; k.globalThis = k; vm.createContext(k);
  function lade(f, voll) { vm.runInContext(fs.readFileSync(voll ? f : path.join(P, 'src', 'js', f), 'utf8'), k, { filename: voll ? path.basename(f) : f }); }
  ['00-kern.js', '06-modell.js', '06b-story.js', '06c-kaskade.js'].forEach(function (f) { lade(f); });
  var LW = k.LW;
  function leerFn() { return function () {}; }
  LW.editor = new Proxy({}, { get: function (o, n) { return n in o ? o[n] : leerFn(); }, set: function (o, n, v) { o[n] = v; return true; } });
  LW.ui = new Proxy({ el: function () { return { appendChild: function () {}, setAttribute: function () {} }; } }, { get: function (o, n) { return n in o ? o[n] : leerFn(); } });
  LW.befehl = leerFn(); LW.funktionEcht = leerFn(); LW.an = leerFn(); LW.dateiname = function (n) { return n; };
  var reihe = JSON.parse(fs.readFileSync(path.join(P, 'src/REIHENFOLGE.json'), 'utf8')).filter(function (x) { return /^js\//.test(x); }).map(function (x) { return x.slice(3); });
  reihe.slice(4, reihe.indexOf('45-export-word.js')).forEach(function (f) { try { lade(f); } catch (e) { /* braucht DOM: für den Export nicht nötig */ } });
  LW.saeubern = function (h) { return h; };
  LW.objekte = { gewaehlteRahmen: function () { return []; }, finde: function () { return null; }, alsPng: function () { return Promise.resolve({ bytes: PNG, mime: 'image/png' }); } };
  lade(bibPfad('docx.iife.js'), true); vm.runInContext('globalThis.docx = docx;', k);
  var D = k.docx, PB = D.Packer.toBuffer.bind(D.Packer);
  function blob(b) { return { type: 'application/octet-stream', arrayBuffer: function () { return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } }; }
  D.Packer.toBlob = function (x) { return PB(x).then(blob); };
  k.JSZip = { loadAsync: function (bl) {
    return bl.arrayBuffer().then(function (ab) { return JSZip.loadAsync(Buffer.from(ab)); }).then(function (z) {
      return { file: function (n, c) { return arguments.length > 1 ? z.file.apply(z, arguments) : z.file(n); }, generateAsync: function () { return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }).then(blob); } };
    });
  } };
  lade(datei45, true);
  return { LW: LW, D: D, W: LW.docxExport.intern };
}

var AUFGABEN = [];
function aufgabe(f) { AUFGABEN.push(f); }
var neu = umgebung(SRC45), LW = neu.LW;
function bl(id, t, v) { return { id: id, typ: 'absatz', vorlage: v || 'standard', html: t, liste: null, ausrichtung: null }; }
function medium(typ, daten) { return { id: 'm1', typ: typ, name: 'a', bpx: 10, hpx: 10, b64: Buffer.from(daten).toString('base64'), bytes: function () { return new Uint8Array(Buffer.from(daten)); } }; }
function dokument(L, extra) {
  var d = L.neuesDokument('T', 'dokument'), b = [bl('t0', 'Titel', 'titel')];
  for (var i = 1; i <= 7; i++) b.push(bl('p' + i, 'Absatz ' + i));
  d.seiten[0].rahmen[0].bloecke = b.concat((extra && extra.bloecke) || []);
  ((extra && extra.rahmen) || []).forEach(function (r) { d.seiten[0].rahmen.push(r); });
  return d;
}
function frei(extra) { return Object.assign({ id: 'img1', typ: 'bild', rolle: 'frei', medienId: 'm1', x: 120, y: 150, b: 50, h: 30, alt: 'Ein Bild', dekorativ: false }, extra || {}); }
function docx(U, d) { return U.LW.docxExport.erzeuge(d).then(function (b) { return b.arrayBuffer(); }).then(function (ab) { return Buffer.from(ab); }); }
function datei(buf, name) { return JSZip.loadAsync(buf).then(function (z) { return z.file(name).async('string'); }); }
function stub(U, typ, daten) {
  U.LW.medien = { hole: function () { return Promise.resolve(medium(typ, daten)); } };
  U.LW.objekte = { gewaehlteRahmen: function () { return []; }, finde: function () { return null; },
    alsPng: function (r) { var m = medium(typ, daten); return Promise.resolve({ bytes: m.bytes(), mime: m.typ }); },
    svgZuPng: function () { return Promise.resolve({ bytes: PNG, mime: 'image/png' }); } };
}

/* ---------- 1. Export ---------- */
var EXPORT = null;
aufgabe(function () {
  stub(neu, 'image/png', PNG);
  return docx(neu, dokument(LW, { rahmen: [frei()] })).then(function (buf) {
    EXPORT = buf;
    return datei(buf, 'word/document.xml');
  }).then(function (x) {
    EXPORT_XML = x;
    var ab = x.match(/<w:p>[\s\S]*?<\/w:p>/g) || [];
    gleich('1 Export: Trägerabsatz + Titel + 7 Absätze', ab.length, 9);
    pruefe('1 Export: das freie Bild steht als wp:anchor im ersten Absatz, relativ zur Seite', ab[0].indexOf('<wp:anchor') > 0 && anz(x, /<wp:anchor/g) === 1 && /relativeFrom="page"><wp:posOffset>4320000/.test(ab[0]) && /relativeFrom="page"><wp:posOffset>5400000/.test(ab[0]));
    pruefe('1 Export: der Trägerabsatz hat keinen Text', !/<w:t[ >]/.test(ab[0]));
  });
});
var EXPORT_XML = '';

/* ---------- 2. Import: XML-Ersatz für den DOM ---------- */
function miniDom(xml) {
  var ns = [{ xml: 'http://www.w3.org/XML/1998/namespace' }], re = /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g, m, wurzel = null, kell = [];
  function el(qn, attrs, parent) {
    var map = {}, a, ar = /([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, nsm = {};
    while ((a = ar.exec(attrs))) { var v = a[2] !== undefined ? a[2] : a[3]; map[a[1]] = v; if (a[1] === 'xmlns') nsm[''] = v; else if (a[1].indexOf('xmlns:') === 0) nsm[a[1].slice(6)] = v; }
    var pre = qn.indexOf(':') > 0 ? qn.slice(0, qn.indexOf(':')) : '', e = { nodeType: 1, tagName: qn, localName: qn.slice(qn.indexOf(':') + 1), parentNode: parent || null, childNodes: [], children: [], attrs: map, nsDecl: nsm };
    e.namespaceURI = (function () { for (var n = e; n; n = n.parentNode) if (n.nsDecl && pre in n.nsDecl) return n.nsDecl[pre]; return null; })();
    Object.defineProperty(e, 'firstElementChild', { get: function () { return e.children[0] || null; } });
    Object.defineProperty(e, 'nextElementSibling', { get: function () { var s = e.parentNode ? e.parentNode.children : []; return s[s.indexOf(e) + 1] || null; } });
    Object.defineProperty(e, 'textContent', { get: function () { return e.childNodes.map(function (c) { return c.nodeType === 3 ? c.nodeValue : c.textContent; }).join(''); }, set: function (t) { e.childNodes = [{ nodeType: 3, nodeValue: String(t), parentNode: e }]; e.children = []; } });
    e.getAttribute = function (n) { return n in map ? map[n] : null; };
    e.getAttributeNS = function (u, n) { return null; };
    e.setAttributeNS = function (u, n, v) { map[n] = v; };
    e.getElementsByTagNameNS = function (u, ln) { var out = []; (function g(n) { n.children.forEach(function (c) { if (c.localName === ln && c.namespaceURI === u) out.push(c); g(c); }); })(e); return out; };
    e.insertBefore = function (k, ref) { var i = ref ? e.childNodes.indexOf(ref) : e.childNodes.length; if (i < 0) i = e.childNodes.length; e.childNodes.splice(i, 0, k); k.parentNode = e; e.children = e.childNodes.filter(function (c) { return c.nodeType === 1; }); return k; };
    e.appendChild = function (k) { return e.insertBefore(k, null); };
    e.removeChild = function (k) { var i = e.childNodes.indexOf(k); if (i >= 0) { e.childNodes.splice(i, 1); k.parentNode = null; e.children = e.childNodes.filter(function (c) { return c.nodeType === 1; }); } return k; };
    Object.defineProperty(e, 'nextSibling', { get: function () { var s = e.parentNode ? e.parentNode.childNodes : []; return s[s.indexOf(e) + 1] || null; } });
    return e;
  }
  while ((m = re.exec(xml))) {
    if (m[2] !== undefined) {
      if (m[1]) { kell.pop(); continue; }
      var e = el(m[2], m[3] || '', kell[kell.length - 1]);
      if (kell.length) { kell[kell.length - 1].childNodes.push(e); kell[kell.length - 1].children.push(e); } else wurzel = e;
      if (!m[4]) kell.push(e);
    } else if (m[5] !== undefined && kell.length) kell[kell.length - 1].childNodes.push({ nodeType: 3, nodeValue: m[5], parentNode: kell[kell.length - 1] });
  }
  var doc = { documentElement: wurzel, getElementsByTagName: function () { return []; }, getElementsByTagNameNS: function (u, ln) { var out = []; (function g(n) { n.children.forEach(function (c) { if (c.localName === ln && c.namespaceURI === u) out.push(c); g(c); }); })(wurzel); return out; },
    createElementNS: function (u, qn) { var e = el(qn, '', null); e.namespaceURI = u; return e; } };
  return doc;
}
function serial(n) { if (n.nodeType === 3) return n.nodeValue; return '<' + n.tagName + Object.keys(n.attrs).map(function (a) { return ' ' + a + '="' + n.attrs[a] + '"'; }).join('') + '>' + n.childNodes.map(serial).join('') + '</' + n.tagName + '>'; }

var kontext = { console: { log: console.log, warn: function () {}, error: function () {} }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array, Promise: Promise, Uint8Array: Uint8Array,
  document: { createElement: function () { return { content: { textContent: '' } }; }, head: { appendChild: function () {} } }, navigator: {}, setTimeout: setTimeout, clearTimeout: clearTimeout,
  DOMParser: function () { this.parseFromString = function (x) { return miniDom(x); }; }, XMLSerializer: function () { this.serializeToString = function (d) { return serial(d.documentElement); }; } };
kontext.window = kontext; vm.createContext(kontext);
['00-kern.js', '06-modell.js', '06b-story.js', '06c-kaskade.js', '10d-fluss.js'].forEach(function (f) {
  var p = path.join(P, 'src', 'js', f);
  if (fs.existsSync(p)) try { vm.runInContext(fs.readFileSync(p, 'utf8'), kontext, { filename: f }); } catch (e) { console.log('Laden ' + f + ': ' + e.message); }
});
var IL = kontext.LW;
IL.ui = IL.ui || {}; IL.ui.el = function () { return {}; }; IL.befehl = IL.befehl || function () {}; IL.funktionEcht = IL.funktionEcht || function () {}; IL.ladeSkript = IL.ladeSkript || function () { return Promise.resolve(); };
IL.saeubern = function (h) { return h; };
if (!IL.neuerBildrahmen) IL.neuerBildrahmen = function (medium, x, y, b) {   // wie 13-objekte.js (braucht dort den DOM)
  var v = medium.hpx && medium.bpx ? medium.hpx / medium.bpx : 0.75;
  return { id: IL.neueId('r'), typ: 'bild', platzhalter: null, rolle: 'frei', bloecke: [], x: x, y: y, b: b, h: Math.round(b * v * 100) / 100, medienId: medium.id, alt: '', dekorativ: false };
};
vm.runInContext(fs.readFileSync(SRC44, 'utf8'), kontext, { filename: '44-import-word.js' });
var T = IL.wordImport._t;
pruefe('Import: dokumentPlan ist vorhanden', !!T && typeof T.dokumentPlan === 'function');
if (!T || typeof T.dokumentPlan !== 'function') { console.log('0 von 1 bestanden, 1 Fehler'); process.exit(1); }
var STILE = { nachId: {}, liste: [] };

/* ---------- 2. Import: freies Bild aus dem Export wiedererkennen ---------- */
aufgabe(function () {
  var ersatz = typeof T.relsLesen === 'function' ? Promise.resolve() : Promise.resolve();
  return datei(EXPORT, 'word/_rels/document.xml.rels').then(function (rels) {
    var info = { rahmenZeichen: {}, numbering: null, rels: typeof T.relsLesen === 'function' ? T.relsLesen(rels) : {} };
    gleich('2 Beziehungen: ein Bild in media/', Object.keys(info.rels).length === 1 && /^media\//.test(info.rels[Object.keys(info.rels)[0]]), true);
    var r = T.dokumentPlan(EXPORT_XML, STILE, info);
    var bilder = r && r.bilder || [];
    gleich('2 Plan: ein freies Bild', bilder.length, 1);
    if (!bilder.length) return null;
    var b = bilder[0];
    gleich('2 Plan: Lage und Grösse in mm (120/150, 50 x 29,9)', [b.x, b.y, Math.round(b.b * 10) / 10, Math.round(b.h * 10) / 10], [120, 150, 50, 29.9]);
    pruefe('2 Plan: Bilddatei und Alt-Text', /^media\/.+\.png$/.test(b.pfad) && b.alt === 'Ein Bild');
    gleich('2 Plan: kein Textfeld', r.rahmen.length, 0);
    pruefe('2 Plan: das w:drawing ist aus dem Absatz genommen', r.xml && r.xml.indexOf('<w:drawing') < 0 && r.xml.indexOf('<wp:anchor') < 0);
    var ab = r.xml.match(/<w:p>[\s\S]*?<\/w:p>/g) || [];
    gleich('2 Plan: weiter neun Absätze (Träger, Titel, 7)', ab.length, 9);
    pruefe('2 Plan: Trägerabsatz trägt den Marker fb0, nicht «le»', /fb0/.test(ab[0]) && !/;le|le/.test(ab[0]));
    pruefe('2 Plan: die übrigen Absätze haben keinen Marker', ab.slice(1).every(function (x) { return !//.test(x); }));
    // mammoth: aus dem Trägerabsatz wird kein Bild mehr
    return JSZip.loadAsync(EXPORT).then(function (z) {
      z.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + r.xml);
      return z.generateAsync({ type: 'nodebuffer' });
    }).then(function (nb) {
      var m = require(bibPfad('mammoth.browser.min.js'));
      return m.convertToHtml({ arrayBuffer: nb.buffer.slice(nb.byteOffset, nb.byteOffset + nb.byteLength) });
    }).then(function (res) {
      pruefe('2 mammoth: kein Bild mehr im Fliesstext', res.value.indexOf('<img') < 0);
      var ps = res.value.match(/<p>[\s\S]*?<\/p>/g) || [];
      gleich('2 mammoth: neun Absätze, der erste nur mit dem Marker', [ps.length, /^<p>fb0<\/p>$/.test(ps[0] || '')], [9, true]);
    });
  });
});
// Bild mit Bezug zur Spalte oder zum Absatz: bleibt im Text (Stufe 1 = nur relativ zur Seite)
aufgabe(function () {
  var xml = EXPORT_XML.replace(/relativeFrom="page"/g, 'relativeFrom="column"');
  var r = T.dokumentPlan(xml, STILE, { rahmenZeichen: {}, numbering: null, rels: { rId7: 'media/image1.png' } });
  gleich('2 Bezug Spalte: kein Bildrahmen, Bild bleibt im Absatz', [(r && r.bilder || []).length, !r || !r.xml || r.xml.indexOf('wp:anchor') > 0], [0, true]);
  var r2 = T.dokumentPlan(EXPORT_XML, STILE, { rahmenZeichen: {}, numbering: null, rels: {} });
  gleich('2 Bilddatei fehlt in den Beziehungen: kein Bildrahmen', r2 && r2.bilder.length, 0);
  return null;
});

/* ---------- 3. Bildrahmen anlegen ---------- */
aufgabe(function () {
  if (typeof T.bilderSetzen !== 'function') { pruefe('3 bilderSetzen und bildMedienAnlegen sind vorhanden', false); return null; }
  var gespeichert = [];
  IL.medien = { ausBytes: function (bytes, mime, name) { return mime === 'application/octet-stream' ? Promise.reject(new Error('emf')) : Promise.resolve({ id: 'med' + gespeichert.length, typ: mime, b64: 'x', bpx: 100, hpx: 50 }); },
    speichere: function (med, docId) { gespeichert.push(docId); return Promise.resolve(med); } };
  var plan = { bilder: [
    { k: 0, ok: true, pfad: 'media/a.png', bytes: new Uint8Array([1]), x: 120, y: 150, b: 50, h: 29.9, alt: 'Ein Bild' },
    { k: 1, ok: true, pfad: 'media/b.emf', bytes: new Uint8Array([1]), x: 10, y: 10, b: 20, h: 20, alt: '' },
    { k: 2, ok: false, pfad: 'media/c.png', x: 10, y: 10, b: 20, h: 20, alt: '' }] };
  var ctx = {};
  return T.bildMedienAnlegen({ plan: plan }, 'dok1', ctx).then(function () {
    gleich('3 Medium nur für das lesbare Bild, im Dokument dok1', [gespeichert, !!plan.bilder[0].medium, !!plan.bilder[1].medium, !!plan.bilder[2].medium], [['dok1'], true, false, false]);
    gleich('3 Zähler: 1 übernommen, 2 fehlen', [ctx.bilderFrei, ctx.bilderFehl], [1, 2]);
    var d = IL.neuesDokument('T', 'dokument'); var s2 = IL.neueSeite(d, 'text'); d.seiten.push(s2);
    IL.story = { rahmenListe: function () { return [{ rahmen: 'rA', seite: { id: d.seiten[0].id } }, { rahmen: 'rB', seite: { id: s2.id } }]; },
      anteil: function (dd, rid) { return rid === 'rA' ? [{ id: 'p1' }] : [{ id: 'p7' }]; } };
    var n = T.bilderSetzen(d, plan.bilder, { b0: 'p7' }, { id: 'st' });
    gleich('3 ein Bildrahmen angelegt', n, 1);
    var fr = s2.rahmen[s2.rahmen.length - 1];
    gleich('3 Bildrahmen auf der Seite des Absatzes p7: frei, Lage, Grösse, Alt-Text', [fr.typ, fr.rolle, fr.x, fr.y, fr.b, fr.h, fr.alt, fr.medienId], ['bild', 'frei', 120, 150, 50, 29.9, 'Ein Bild', 'med0']);
    var n2 = T.bilderSetzen(d, plan.bilder, {}, null);
    pruefe('3 ohne Absatz-Zuordnung: Seite 1', n2 === 1 && d.seiten[0].rahmen[d.seiten[0].rahmen.length - 1].typ === 'bild');
  });
});

/* ---------- 4. SVG im Word-Export ---------- */
aufgabe(function () {
  stub(neu, 'image/svg+xml', SVG);
  var bild = { id: 'bb1', typ: 'bild', medienId: 'm1', alt: 'Skizze', dekorativ: false, b: 60, v: 1, ausrichtung: null };
  return docx(neu, dokument(LW, { bloecke: [bild] })).then(function (buf) { return datei(buf, 'word/document.xml').then(function (x) {
    pruefe('4 Bildblock mit SVG: kein «[Bild fehlt»', x.indexOf('[Bild fehlt') < 0);
    pruefe('4 Bildblock mit SVG: als Bild eingebettet (wp:inline mit a:blip)', anz(x, /<wp:inline/g) === 1 && anz(x, /<a:blip /g) === 1);
    return JSZip.loadAsync(buf);
  }); }).then(function (z) {
    pruefe('4 Bildblock mit SVG: in der .docx liegt ein PNG, kein SVG', Object.keys(z.files).some(function (n) { return /^word\/media\/.*\.png$/.test(n); }) && !Object.keys(z.files).some(function (n) { return /\.svg$/.test(n); }));
    return docx(neu, dokument(LW, { rahmen: [frei()] }));
  }).then(function (buf) { return datei(buf, 'word/document.xml'); }).then(function (x) {
    pruefe('4 freier Bildrahmen mit SVG: als verankertes PNG eingebettet', anz(x, /<wp:anchor/g) === 1 && anz(x, /<a:blip /g) === 1 && x.indexOf('[Bild fehlt') < 0);
  });
});

AUFGABEN.reduce(function (pr, f) { return pr.then(f); }, Promise.resolve()).then(function () {
  console.log(ok + ' Prüfungen bestanden, ' + fehler + ' Fehler');
  process.exit(fehler ? 1 : 0);
}, function (e) { console.log('FEHLER (Ausnahme):', e && e.stack || e); console.log(ok + ' Prüfungen bestanden, ' + (fehler + 1) + ' Fehler'); process.exit(1); });
