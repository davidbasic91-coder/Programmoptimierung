/* test-word-runde14.js: Runde 14 (Word), ohne Browser. Aufruf: node material-bau/werkzeug/test-word-runde14.js   (aus dem Ordner des Lernwerkzeugs)
   Export (45-export-word.js, ganze Datei mit der Bibliothek docx aus neu/lib):
   - Textrahmen-Gestaltung: rahmen.stil.fuellung -> a:solidFill, rahmen.stil.kontur -> a:ln (w in EMU, Farbe); ohne stil dieselbe XML wie vorher
     (Vergleich mit einer älteren 45-export-word.js: Umgebungsvariable LW_ALT_45=<Pfad>; immer: ohne stil = mit leerem stil, und der bisherige Aufbau «a:noFill + a:ln/a:noFill»);
   - Hinweis «Objekte hängen am ersten Absatz»: bei nur verankerten Objekten weggelassen, sonst wie vorher;
   - Zip: kein leerer Ordnereintrag «word/» beim Ersetzen von Dateien (zipText), keine zip.file('word/…') ohne createFolders:false im Quelltext.
   Import (44-import-word.js, dokumentPlan mit einem kleinen XML-Ersatz für den Browser-DOM): leerer Absatz bekommt den Marker «le» (nicht: Abschnittsabsatz, Absatz mit
   Umbruch, Text oder Bild), Textfelder in einer Gruppe (wpg:wgp) werden je ein Rahmen mit eigener Lage (auch verschachtelt, mit Massstab chExt/ext), Füllung und Kontur
   (a:srgbClr) kommen als rahmen.stil zurück.
   NICHT geprüft (Browser, siehe STAND.md Runde 14): mammoth, blockBauen (leerer Absatz als Block), die ganze Rundreise, Word selbst. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..'), fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
function anz(s, re) { return (s.match(re) || []).length; }
function bibPfad(n) { var a = path.join(P, 'neu/lib', n), b = path.join(P, 'original/lib', n); return fs.existsSync(a) ? a : b; }
var JSZip = require(bibPfad('jszip.min.js'));
var PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

/* ---------- Export-Umgebung (wie test-word-anker.js) ---------- */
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
var neu = umgebung(path.join(P, 'src/js/45-export-word.js')), LW = neu.LW;
function bl(id, t) { return { id: id, typ: 'absatz', vorlage: 'standard', html: t, liste: null, ausrichtung: null }; }
function form(id, extra) { return Object.assign({ id: id, typ: 'form', form: 'rechteck', x: 40, y: 60, b: 30, h: 20 }, extra || {}); }
function textr(id, extra) { return Object.assign({ id: id, typ: 'text', x: 100, y: 100, b: 40, h: 15, bloecke: [bl('tx_' + id, 'Kasten')] }, extra || {}); }
function ausfuehren(U, d) {
  var kopie = U.LW.story && U.LW.story.kopie ? U.LW.story.kopie(d) : d;
  return U.LW.docxExport.erzeuge(kopie).then(function (blob) { return blob.arrayBuffer(); }).then(function (ab) { return JSZip.loadAsync(Buffer.from(ab)); })
    .then(function (z) { return z.file('word/document.xml').async('string'); })
    .then(function (x) { return { xml: x, meldungen: (U.LW.docxExport.meldungen || []).slice() }; });
}
function normal(x) { return x.replace(/<wp:docPr id="\d+"/g, '<wp:docPr id="0"'); }
var AUFGABEN = [];
function aufgabe(f) { AUFGABEN.push(f); }
function dokument(L, rahmen, story) {
  var d = L.neuesDokument('T', 'dokument');
  d.seiten[0].rahmen[0].bloecke = [bl('b1', 'Eins'), bl('b2', 'Zwei')];
  (rahmen || []).forEach(function (r) { d.seiten[0].rahmen.push(JSON.parse(JSON.stringify(r))); });
  if (story) L.story.hauptstoryBilden(d);
  return d;
}

/* ---------- 1. Textrahmen-Gestaltung nach Word ---------- */
var TS = neu.W.textfeldStil;
pruefe('textfeldStil ist vorhanden', typeof TS === 'function');
var DOKU = LW.neuesDokument('T', 'dokument');
gleich('Stil: ohne stil = bisher (keine Füllung, Linie aus)', TS({ doc: DOKU }, textr('a')), { solidFill: null, outline: { type: 'noFill' } });
gleich('Stil: leeres stil = bisher', TS({ doc: DOKU }, textr('a', { stil: {} })), { solidFill: null, outline: { type: 'noFill' } });
gleich('Stil: Füllung', TS({ doc: DOKU }, textr('a', { stil: { fuellung: '#ffe699' } })), { solidFill: { type: 'rgb', value: 'FFE699' }, outline: { type: 'noFill' } });
gleich('Stil: Kontur 1,5 pt = 19050 EMU', TS({ doc: DOKU }, textr('a', { stil: { kontur: { breite: 1.5, farbe: '#C00000' } } })), { solidFill: null, outline: { width: 19050, type: 'solidFill', solidFillType: 'rgb', value: 'C00000' } });
gleich('Stil: Kontur ohne Breite oder ohne Farbe = keine Linie', [TS({ doc: DOKU }, textr('a', { stil: { kontur: { breite: 0, farbe: '#C00000' } } })).outline, TS({ doc: DOKU }, textr('a', { stil: { kontur: { breite: 2 } } })).outline], [{ type: 'noFill' }, { type: 'noFill' }]);
var rolle = LW.farbe(DOKU, '@akzent', null) || LW.farbe(DOKU, '@primaer', null);
if (rolle) gleich('Stil: Farbrolle wird aufgelöst', TS({ doc: DOKU }, textr('a', { stil: { fuellung: LW.farbe(DOKU, '@akzent', null) ? '@akzent' : '@primaer' } })).solidFill.value, rolle.replace('#', '').toUpperCase());
gleich('Stil: ungültige Farbe wird ignoriert', TS({ doc: DOKU }, textr('a', { stil: { fuellung: 'rot' } })).solidFill, null);

aufgabe(function () {
  var alt = process.env.LW_ALT_45 ? umgebung(path.resolve(process.env.LW_ALT_45)) : null;
  var voll = textr('t1', { stil: { fuellung: '#FFE699', kontur: { breite: 1.5, farbe: '#C00000' } } }), nurF = textr('t2', { stil: { fuellung: '#DDEEFF' } }), nurK = textr('t3', { stil: { kontur: { breite: 0.5, farbe: '#112233' } } });
  return ausfuehren(neu, dokument(LW, [voll])).then(function (e) {
    var sp = /<wps:spPr[\s\S]*?<\/wps:spPr>/.exec(e.xml);
    pruefe('1 Füllung und Kontur im wps:spPr', !!sp && sp[0].indexOf('<a:solidFill><a:srgbClr val="FFE699"/></a:solidFill><a:ln w="19050"><a:solidFill><a:srgbClr val="C00000"/></a:solidFill></a:ln>') > 0);
    pruefe('1 nur ein Textfeld, kein a:noFill im Feld', anz(e.xml, /<wps:wsp>/g) === 1 && sp[0].indexOf('<a:noFill/>') < 0);
    return ausfuehren(neu, dokument(LW, [nurF]));
  }).then(function (e) {
    pruefe('1 nur Füllung: a:solidFill, Linie aus', e.xml.indexOf('<a:solidFill><a:srgbClr val="DDEEFF"/></a:solidFill><a:ln><a:noFill/></a:ln>') > 0);
    return ausfuehren(neu, dokument(LW, [nurK]));
  }).then(function (e) {
    pruefe('1 nur Kontur: Füllung aus, a:ln w=6350', e.xml.indexOf('<a:noFill/><a:ln w="6350"><a:solidFill><a:srgbClr val="112233"/></a:solidFill></a:ln>') > 0);
    // Lage im Textfeld und Alt-Text bleiben
    pruefe('1 Textfeld mit Text und Namen «Textrahmen»', e.xml.indexOf('>Kasten</w:t>') > 0 && e.xml.indexOf('name="Textrahmen"') > 0);
    return ausfuehren(neu, dokument(LW, [textr('t0')]));
  }).then(function (ohne) {
    pruefe('1 ohne stil: wie bisher (a:noFill, a:ln/a:noFill)', ohne.xml.indexOf('<a:noFill/><a:ln><a:noFill/></a:ln>') > 0 && ohne.xml.indexOf('<a:solidFill>') < 0);
    return ausfuehren(neu, dokument(LW, [textr('t0', { stil: {} })])).then(function (leer) {
      pruefe('1 leeres stil: document.xml byte-gleich wie ohne stil', normal(leer.xml) === normal(ohne.xml));
      if (!alt) { console.log('Hinweis: LW_ALT_45 nicht gesetzt, Vergleich mit der älteren Fassung übersprungen'); return null; }
      return ausfuehren(alt, dokument(alt.LW, [textr('t0')])).then(function (a) {
        pruefe('1 ohne stil: document.xml byte-gleich wie die ältere Fassung (' + a.xml.length + ' Zeichen)', normal(a.xml) === normal(ohne.xml));
        gleich('1 ohne stil: gleiche Meldungen wie die ältere Fassung', ohne.meldungen, a.meldungen);
        return ausfuehren(alt, dokument(alt.LW, [textr('t0'), form('f1')], true)).then(function (a2) {
          return ausfuehren(neu, dokument(LW, [textr('t0'), form('f1')], true)).then(function (n2) {
            pruefe('1 Story mit freien Objekten ohne stil/anker: byte-gleich wie die ältere Fassung, gleiche Meldungen', normal(a2.xml) === normal(n2.xml) && JSON.stringify(a2.meldungen) === JSON.stringify(n2.meldungen));
          });
        });
      });
    });
  });
});

/* ---------- 2. Hinweis «Objekte hängen am ersten Absatz» ---------- */
function hinweis(e) { return e.meldungen.filter(function (m) { return /Der Haupttext fliesst in Word durch/.test(m); }); }
aufgabe(function () {
  return ausfuehren(neu, dokument(LW, [form('o1', { anker: { block: 'b1', art: 'inline' } }), form('o2', { anker: { block: 'b2', art: 'ueber' } })], true)).then(function (e) {
    var h = hinweis(e);
    pruefe('2 nur verankerte Objekte: Hinweis zum Fluss da, aber ohne «Objekte hängen am ersten Absatz»', h.length === 1 && h[0].indexOf('Objekte hängen') < 0 && /abweichen\.$/.test(h[0]));
    return ausfuehren(neu, dokument(LW, [form('o1', { anker: { block: 'b1', art: 'inline' } }), form('o2')], true));
  }).then(function (e) {
    var h = hinweis(e);
    pruefe('2 verankert und frei: Hinweis bleibt', h.length === 1 && h[0].indexOf('Objekte hängen am ersten Absatz, der auf ihrer Seite beginnt.') > 0);
    return ausfuehren(neu, dokument(LW, [textr('t1', { anker: { block: 'b1', art: 'ueber' } }), form('o2', { anker: { block: 'zzz', art: 'ueber' } })], true));
  }).then(function (e) {
    var h = hinweis(e);
    pruefe('2 Anker fällt zurück (Absatz fehlt): Objekt hängt doch an der Seite, Hinweis bleibt', h.length === 1 && h[0].indexOf('Objekte hängen am ersten Absatz') > 0);
    return ausfuehren(neu, dokument(LW, [], true));
  }).then(function (e) {
    var h = hinweis(e);
    pruefe('2 ohne Objekte: Hinweis wie bisher', h.length === 1 && h[0].indexOf('Objekte hängen am ersten Absatz') > 0);
  });
});

/* ---------- 3. Zip ohne leeren Ordnereintrag ---------- */
aufgabe(function () {
  var z0 = new JSZip(); z0.file('word/document.xml', 'a', { createFolders: false }); z0.file('[Content_Types].xml', 'x');
  return z0.generateAsync({ type: 'nodebuffer' }).then(function (b) { return JSZip.loadAsync(b); }).then(function (z) {
    z.file('word/document.xml', 'b');
    var mit = Object.keys(z.files).filter(function (n) { return /\/$/.test(n); });
    pruefe('3 Kontrolle: zip.file ohne Option legt «word/» an (so entstand der Eintrag)', mit.indexOf('word/') >= 0);
    return JSZip.loadAsync(z0.generateAsync({ type: 'nodebuffer' }));
  }).then(function (z) {
    neu.W.zipText(z, 'word/document.xml', 'b');
    gleich('3 zipText: kein Ordnereintrag, Inhalt ersetzt', Object.keys(z.files).filter(function (n) { return /\/$/.test(n); }), []);
    return z.file('word/document.xml').async('string');
  }).then(function (t) {
    gleich('3 zipText: Inhalt', t, 'b');
    var q = fs.readFileSync(path.join(P, 'src/js/45-export-word.js'), 'utf8');
    var roh = (q.match(/zip\.file\('word\/[^']+', /g) || []).length;
    gleich('3 Quelltext: nur noch zipText schreibt in die .docx (kein zip.file mit Pfad und Inhalt)', roh, 0);
    return null;
  }).then(function () {
    // ganze Datei mit Gruppe (Nachbearbeitung schreibt document.xml neu): keine Ordnereinträge in der .docx
    return LW.docxExport.erzeuge(gruppenDok(LW)).then(function (b) { return b.arrayBuffer(); }).then(function (ab) { return JSZip.loadAsync(Buffer.from(ab)); }).then(function (z) {
      pruefe('3 Gruppe: ganze Datei hat <wpg:wgp>', true);
      gleich('3 Gruppe: keine leeren Ordnereinträge in der .docx', Object.keys(z.files).filter(function (n) { return /\/$/.test(n); }), []);
      return z.file('word/document.xml').async('string');
    }).then(function (x) {
      pruefe('3 Gruppe: beide Textfelder stehen in der Gruppe (wpg:wgp)', anz(x, /<wpg:wgp>/g) === 1 && anz(x, /<wps:txbx>/g) === 2);
    });
  });
});
function gruppenDok(L) {
  var d = dokument(L, [textr('g1', { gruppe: 'g1', x: 30, y: 100, b: 60, h: 30, bloecke: [bl('ga', 'Feld A')] }), textr('g2', { gruppe: 'g1', x: 100, y: 120, b: 60, h: 30, bloecke: [bl('gb', 'Feld B')] })]);
  d.seiten[0].gruppen = { g1: { id: 'g1', eltern: null, drehung: 0, spiegelH: false, spiegelV: false } };
  return d;
}

/* ---------- 4. Import: kleiner XML-Ersatz für den DOM ---------- */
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

var kontext = { console: { log: console.log, warn: function () {}, error: function () {} }, Date: Date, Math: Math, JSON: JSON, Object: Object, Array: Array,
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
vm.runInContext(fs.readFileSync(path.join(P, 'src', 'js', '44-import-word.js'), 'utf8'), kontext, { filename: '44-import-word.js' });
var T = IL.wordImport._t;
pruefe('Import: dokumentPlan ist vorhanden', !!T && typeof T.dokumentPlan === 'function');
if (!T || typeof T.dokumentPlan !== 'function') { console.log('0 von 1 bestanden, 1 Fehler'); process.exit(1); }

var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"';
function w(inhalt) { return '<?xml version="1.0"?><w:document ' + NS + '><w:body>' + inhalt + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>'; }
function p(inner, ppr) { return '<w:p>' + (ppr ? '<w:pPr>' + ppr + '</w:pPr>' : '') + inner + '</w:p>'; }
function lauf(t) { return '<w:r><w:t xml:space="preserve">' + t + '</w:t></w:r>'; }
var STILE = { nachId: {}, liste: [] }, INFO = function () { return { rahmenZeichen: {}, numbering: null }; };
var MARK = 'le';

// 4a. leere Absätze
(function () {
  var xml = w(p(lauf('Eins')) + p('', '<w:pStyle w:val="Normal"/>') + p(lauf('  ')) + p('<w:r><w:br/></w:r>') + p('', '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>') +
    p('<w:r><w:drawing><wp:inline/></w:drawing></w:r>') + p('<w:r><w:tab/></w:r>') + p('<w:bookmarkStart w:id="0" w:name="x"/><w:bookmarkEnd w:id="0"/>') + p(lauf('Zwei')));
  var r = T.dokumentPlan(xml, STILE, INFO());
  pruefe('4a Plan liefert XML (es wurde markiert)', !!r && !!r.xml);
  var ab = r.xml.match(/<w:p>[\s\S]*?<\/w:p>/g) || [];
  gleich('4a neun Absätze', ab.length, 9);
  var marke = ab.map(function (x) { return x.indexOf(MARK) >= 0; });
  gleich('4a Marker «le»: nur an den wirklich leeren Absätzen (leer, nur Leerraum, nur Textmarke)', marke, [false, true, true, false, false, false, false, true, false]);
  gleich('4a absatzLeer direkt (leer / Text / Umbruch / Bild)', [T.absatzLeer(miniDom(w(p('')) ).documentElement.children[0].children[0]), T.absatzLeer(miniDom(w(p(lauf('x')))).documentElement.children[0].children[0]),
    T.absatzLeer(miniDom(w(p('<w:r><w:br/></w:r>'))).documentElement.children[0].children[0]), T.absatzLeer(miniDom(w(p('<w:r><w:drawing/></w:r>'))).documentElement.children[0].children[0])], [true, false, false, false]);
  var r2 = T.dokumentPlan(w(p(lauf('Eins')) + p(lauf('Zwei'))), STILE, INFO());
  pruefe('4a ohne leeren Absatz und ohne Besonderheit: nichts markiert (xml = null)', r2.xml === null);
})();

// 4b. Textfelder in einer Gruppe
function wsp(id, x, y, cx, cy, text, sp) { return '<wps:wsp><wps:cNvPr id="' + id + '" name="T"/><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' + (sp || '<a:noFill/>') + '</wps:spPr><wps:txbx><w:txbxContent><w:p><w:r><w:t>' + text + '</w:t></w:r></w:p></w:txbxContent></wps:txbx><wps:bodyPr/></wps:wsp>'; }
function anker(inner, ax, ay, cx, cy) {
  return '<w:r><w:drawing><wp:anchor><wp:positionH relativeFrom="page"><wp:posOffset>' + ax + '</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>' + ay + '</wp:posOffset></wp:positionV><wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
    '<a:graphic><a:graphicData>' + inner + '</a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>';
}
function gxf(tag, x, y, cx, cy, chx, chy, ccx, ccy) { return '<wpg:' + tag + 'Pr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + cx + '" cy="' + cy + '"/><a:chOff x="' + chx + '" y="' + chy + '"/><a:chExt cx="' + ccx + '" cy="' + ccy + '"/></a:xfrm></wpg:' + tag + 'Pr>'; }
(function () {
  // Gruppe wie vom Export: off 0, ext = chExt; Kind A links oben, Kind B versetzt
  var gr = '<wpg:wgp><wpg:cNvGrpSpPr/>' + gxf('grpSp', 0, 0, 4682175, 1796325, 0, 0, 4682175, 1796325) + wsp(1, 0, 0, 2162175, 1076325, 'Feld A') + wsp(2, 2520000, 720000, 2162175, 1076325, 'Feld B') + '</wpg:wgp>';
  var r = T.dokumentPlan(w(p(anker(gr, 1080000, 3600000, 4682175, 1796325))), STILE, INFO());
  gleich('4b zwei Textfelder aus einer Gruppe', r.rahmen.length, 2);
  var f = r.rahmen.map(function (q) { return [q.ok === true || !!q.ok, Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10, Math.round(q.b * 10) / 10, Math.round(q.h * 10) / 10, q.absaetze.length]; });
  gleich('4b Lage und Grösse in mm (Anker 30/100 mm; Kind B um 70/20 mm versetzt; 60,1 x 29,9 mm)', f, [[true, 30, 100, 130.1, 49.9, 1].map(function (x, i) { return i === 3 ? 60.1 : i === 4 ? 29.9 : x; }), [true, 100, 120, 60.1, 29.9, 1]]);
  gleich('4b Texte', r.rahmen.map(function (q) { return q.absaetze.length && true; }), [true, true]);
  // Gruppe mit Massstab (ext = halbes chExt) und verschachtelt
  var inner = '<wpg:grpSp><wpg:cNvPr id="5" name="Gruppe"/><wpg:cNvGrpSpPr/>' + gxf('grpSp', 360000, 0, 720000, 360000, 0, 0, 1440000, 720000) + wsp(3, 720000, 360000, 720000, 360000, 'Innen') + '</wpg:grpSp>';
  var g2 = '<wpg:wgp><wpg:cNvGrpSpPr/>' + gxf('grpSp', 0, 0, 3600000, 1800000, 0, 0, 3600000, 1800000) + inner + wsp(4, 0, 0, 360000, 360000, 'Aussen') + '</wpg:wgp>';
  var r3 = T.dokumentPlan(w(p(anker(g2, 3600000, 7200000, 3600000, 1800000))), STILE, INFO());
  gleich('4b verschachtelt: zwei Rahmen', r3.rahmen.length, 2);
  // Innen: Kind (720000,360000, 720000x360000) in Gruppe mit Massstab 0,5 und Versatz 360000 -> x = 360000 + 720000*0,5 = 720000, y = 360000*0,5 = 180000, b = 360000, h = 180000; Anker 100 mm / 200 mm
  gleich('4b verschachtelt mit Massstab (mm)', [r3.rahmen[0].x, r3.rahmen[0].y, r3.rahmen[0].b, r3.rahmen[0].h], [100 + 20, 200 + 5, 10, 5]);
  gleich('4b Aussen (mm)', [r3.rahmen[1].x, r3.rahmen[1].y, r3.rahmen[1].b, r3.rahmen[1].h], [100, 200, 10, 10]);
  // ohne Gruppe: wie bisher ein Rahmen mit der Lage des Ankers
  var r4 = T.dokumentPlan(w(p(anker(wsp(9, 0, 0, 100, 100, 'Solo'), 720000, 1080000, 1440000, 720000))), STILE, INFO());
  gleich('4b ohne Gruppe: ein Rahmen, Lage des Ankers (mm)', [r4.rahmen.length, r4.rahmen[0].x, r4.rahmen[0].y, r4.rahmen[0].b, r4.rahmen[0].h], [1, 20, 30, 40, 20]);
})();

// 4c. Füllung und Kontur kommen als rahmen.stil zurück
(function () {
  var sp = '<a:prstGeom prst="rect"/><a:solidFill><a:srgbClr val="ffe699"/></a:solidFill><a:ln w="19050"><a:solidFill><a:srgbClr val="C00000"/></a:solidFill><a:prstDash val="dash"/></a:ln>';
  var r = T.dokumentPlan(w(p(anker(wsp(1, 0, 0, 100, 100, 'Mit', sp), 720000, 1080000, 1440000, 720000))), STILE, INFO());
  gleich('4c Füllung, Kontur 1,5 pt, gestrichelt', r.rahmen[0].stil, { fuellung: '#FFE699', kontur: { breite: 1.5, farbe: '#C00000', art: 'gestrichelt' } });
  var r2 = T.dokumentPlan(w(p(anker(wsp(1, 0, 0, 100, 100, 'Ohne', '<a:noFill/><a:ln><a:noFill/></a:ln>'), 720000, 1080000, 1440000, 720000))), STILE, INFO());
  pruefe('4c noFill / a:ln noFill: kein stil', r2.rahmen[0].stil === undefined);
  var r3 = T.dokumentPlan(w(p(anker(wsp(1, 0, 0, 100, 100, 'Schema', '<a:solidFill><a:schemeClr val="accent1"/></a:solidFill>'), 720000, 1080000, 1440000, 720000))), STILE, INFO());
  pruefe('4c Designfarbe (schemeClr): nicht übernommen, kein stil', r3.rahmen[0].stil === undefined);
  var r4 = T.dokumentPlan(w(p(anker(wsp(1, 0, 0, 100, 100, 'Nur Linie', '<a:noFill/><a:ln w="6350"><a:solidFill><a:srgbClr val="112233"/></a:solidFill></a:ln>'), 720000, 1080000, 1440000, 720000))), STILE, INFO());
  gleich('4c nur Kontur', r4.rahmen[0].stil, { kontur: { breite: 0.5, farbe: '#112233' } });
})();

AUFGABEN.reduce(function (pr, f) { return pr.then(f); }, Promise.resolve()).then(function () {
  console.log(ok + ' Prüfungen bestanden, ' + fehler + ' Fehler');
  process.exit(fehler ? 1 : 0);
}, function (e) { console.log('FEHLER (Ausnahme):', e && e.stack || e); console.log(ok + ' Prüfungen bestanden, ' + (fehler + 1) + ' Fehler'); process.exit(1); });
