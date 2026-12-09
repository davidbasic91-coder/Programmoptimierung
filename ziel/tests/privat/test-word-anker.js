/* test-word-anker.js: EX-NF02, Word-Export: am Absatz verankerte Objekte (rahmen.anker) als wp:inline / wp:anchor am Absatz, ohne Browser.
   Aufruf: node material-bau/werkzeug/test-word-anker.js   (aus dem Ordner des Lernwerkzeugs; braucht neu/lib/docx.iife.js und neu/lib/jszip.min.js, sonst original/lib)
   Geprüft:
   - reine Planung: ankerPlan (welcher Absatz, welche Art, Rückfallgründe), ankerLage (Positionsangaben je Art), ankerZielPruefer;
   - ganze Datei (LW.docxExport.erzeuge auf word/document.xml): inline = wp:inline im Absatz vor dem Text; ueber = wp:anchor, positionV relativeFrom="paragraph" 0,
     positionH relativeFrom="column" 0, wrapTopAndBottom; eigen = positionH column dx, positionV paragraph dy; Textrahmen ebenso; Story (Fluss): Objekt einer Seite
     hängt am Absatz einer anderen Seite; Rückfall (Absatz fehlt, gruppiert) = Lage relativ zur Seite wie bisher mit Meldung;
   - Regression: ohne anker dieselbe Datei wie vorher. Vergleich mit einer älteren 45-export-word.js: Umgebungsvariable LW_ALT_45=<Pfad> (sonst nur Aufbau geprüft).
   Die Seite wird ohne DOM gebaut: HTML in Absätzen ist hier nur Text (Attrappe für template/saeubern). */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var P = path.resolve(__dirname, '..', '..'), fehler = 0, ok = 0;
function pruefe(name, bed) { if (bed) ok++; else { fehler++; console.log('FEHLER: ' + name); } }
function gleich(name, a, b) { var x = JSON.stringify(a), y = JSON.stringify(b); pruefe(name + (x === y ? '' : '\n   ist:  ' + x + '\n   soll: ' + y), x === y); }
function bibPfad(n) { var a = path.join(P, 'neu/lib', n), b = path.join(P, 'original/lib', n); return fs.existsSync(a) ? a : b; }
var JSZip = require(bibPfad('jszip.min.js'));
var PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

/* ---------- Umgebung (eine je Version von 45-export-word.js) ---------- */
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
  LW.objekte = { gewaehlteRahmen: function () { return []; }, finde: function () { return null; }, alsPng: function () { return Promise.resolve({ bytes: PNG, mime: 'image/png' }); } };   // nach dem Laden (13-objekte.js würde es ersetzen)
  lade(bibPfad('docx.iife.js'), true); vm.runInContext('globalThis.docx = docx;', k);
  var D = k.docx, PB = D.Packer.toBuffer.bind(D.Packer);
  function blob(b) { return { type: 'application/octet-stream', arrayBuffer: function () { return Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } }; }
  D.Packer.toBlob = function (x) { return PB(x).then(blob); };   // Node kennt toBlob nicht
  k.JSZip = { loadAsync: function (bl) {   // die Nachbearbeitung (Gruppen, Ketten, Stile) lädt JSZip im Fenster; hier: dieselbe Bibliothek mit Node-Ausgabe
    return bl.arrayBuffer().then(function (ab) { return JSZip.loadAsync(Buffer.from(ab)); }).then(function (z) {
      return { file: function (n, c) { return arguments.length > 1 ? z.file(n, c) : z.file(n); }, generateAsync: function () { return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }).then(blob); } };
    });
  } };
  lade(datei45, true);
  return { LW: LW, D: D, W: LW.docxExport.intern };
}
var neu = umgebung(path.join(P, 'src/js/45-export-word.js')), LW = neu.LW, D = neu.D, W = neu.W;
pruefe('Planung ist als intern vorhanden', typeof W.ankerPlan === 'function' && typeof W.ankerLage === 'function' && typeof W.ankerZielPruefer === 'function');
if (typeof W.ankerPlan !== 'function') { console.log('0 von 1 bestanden, 1 Fehler'); process.exit(1); }

/* ---------- 1. Reine Planung ---------- */
var da = function (id) { return id === 'b1' || id === 'b2'; };
gleich('Plan: ohne anker null', W.ankerPlan({ id: 'r', typ: 'form' }, da, null), null);
gleich('Plan: inline', W.ankerPlan({ id: 'r', typ: 'form', anker: { block: 'b1', art: 'inline' } }, da, null), { art: 'inline', block: 'b1', dx: 0, dy: 0 });
gleich('Plan: ueber (dx/dy zählen nicht)', W.ankerPlan({ id: 'r', typ: 'bild', anker: { block: 'b2', art: 'ueber', dx: 9, dy: 9 } }, da, null).art, 'ueber');
gleich('Plan: eigen mit dx/dy', W.ankerPlan({ id: 'r', typ: 'form', anker: { block: 'b2', art: 'eigen', dx: 5, dy: -3 } }, da, null), { art: 'eigen', block: 'b2', dx: 5, dy: -3 });
gleich('Plan: Absatz nicht im Export = Rückfall', W.ankerPlan({ id: 'r', typ: 'form', anker: { block: 'weg', art: 'ueber' } }, da, null), { grund: 'absatz' });
gleich('Plan: gruppiert = Rückfall', W.ankerPlan({ id: 'r', typ: 'form', gruppe: 'g1', anker: { block: 'b1', art: 'inline' } }, da, null), { grund: 'gruppe' });
gleich('Plan: Kette = Rückfall', W.ankerPlan({ id: 'r', typ: 'text', story: 's1', anker: { block: 'b1', art: 'inline' } }, da, null), { grund: 'kette' });
gleich('Plan: Textrahmen mit Verzeichnis = Rückfall (am Seitenende)', W.ankerPlan({ id: 'r', typ: 'text', bloecke: [{ id: 'v', typ: 'verzeichnis' }], anker: { block: 'b1', art: 'ueber' } }, da, null), { grund: 'ende' });
var zp = W.ankerZielPruefer({ storyAbsaetze: { s1: true } }, { b1: true });
pruefe('Zielprüfer: Seite, Story, fremd', zp('b1') === true && zp('s1') === true && zp('x') === false && zp('toString') === false);

/* ---------- 2. Positionsangaben je Art (echte docx-Aufzählungen) ---------- */
var H = D.HorizontalPositionRelativeFrom, V = D.VerticalPositionRelativeFrom, T = D.TextWrappingType;
var cx = { umfluss: { rechteck: 0, obenUnten: 0, kontur: 0 } };
var rr = { id: 'r', typ: 'form', x: 50, y: 70, b: 30, h: 20 };
pruefe('Lage: inline = null (kein floating)', W.ankerLage(D, rr, { art: 'inline', block: 'b1', dx: 0, dy: 0 }, false, 5, cx, false) === null);
var lu = W.ankerLage(D, rr, { art: 'ueber', block: 'b1', dx: 7, dy: 7 }, true, 5, cx, true);
gleich('Lage: ueber', [lu.horizontalPosition, lu.verticalPosition, lu.behindDocument, lu.wrap.type, lu.margins.bottom], [{ relative: H.COLUMN, offset: 0 }, { relative: V.PARAGRAPH, offset: 0 }, false, T.TOP_AND_BOTTOM, 72000]);
var le = W.ankerLage(D, rr, { art: 'eigen', block: 'b1', dx: 5, dy: 3 }, false, 5, cx, false);
gleich('Lage: eigen (Spalte + dx, Absatz + dy, Umbruch wie bisher: keiner)', [le.horizontalPosition, le.verticalPosition, le.wrap.type], [{ relative: H.COLUMN, offset: 180000 }, { relative: V.PARAGRAPH, offset: 108000 }, T.NONE]);
var rum = Object.assign({}, rr, { umfluss: 'rechteck' });
var lm = W.ankerLage(D, rum, { art: 'eigen', block: 'b1', dx: 0, dy: 0 }, false, 5, cx, true);
gleich('Lage: eigen mit Umfluss wie bisher (Quadrat, Zähler)', [lm.wrap.type, cx.umfluss.rechteck], [T.SQUARE, 1]);
var lh = W.ankerLage(D, rr, { art: 'eigen', block: 'b1', dx: 0, dy: 0 }, true, 5, cx, false);
pruefe('Lage: eigen hinter dem Text bleibt hinter dem Text', lh.behindDocument === true);

/* ---------- 3. Ganze Datei ---------- */
function bl(id, t) { return { id: id, typ: 'absatz', vorlage: 'standard', html: t, liste: null, ausrichtung: null }; }
function form(id, extra) { return Object.assign({ id: id, typ: 'form', form: 'rechteck', x: 40, y: 60, b: 30, h: 20 }, extra || {}); }
function dokument(L, rahmenExtra, bloecke) {
  var d = L.neuesDokument('T', 'dokument');
  d.seiten[0].rahmen[0].bloecke = bloecke || [bl('b1', 'Eins'), bl('b2', 'Zwei'), bl('b3', 'Drei')];
  (rahmenExtra || []).forEach(function (r) { d.seiten[0].rahmen.push(r); });
  return d;
}
function ausfuehren(U, d) {
  var kopie = U.LW.story && U.LW.story.kopie ? U.LW.story.kopie(d) : d;
  return U.LW.docxExport.erzeuge(kopie).then(function (blob) { return blob.arrayBuffer(); }).then(function (ab) { return JSZip.loadAsync(Buffer.from(ab)); })
    .then(function (z) { return z.file('word/document.xml').async('string'); })
    .then(function (x) { return { xml: x, meldungen: (U.LW.docxExport.meldungen || []).slice() }; });
}
/* oberste Absätze von w:body (Absätze in Textfeldern zählen nicht) */
function absaetze(xml) {
  var re = /<w:p(?=[ >\/])[^>]*>|<\/w:p>/g, t, tiefe = 0, von = 0, aus = [];
  while ((t = re.exec(xml))) {
    if (t[0] !== '</w:p>') { if (tiefe++ === 0) von = t.index; } else if (--tiefe === 0) aus.push(xml.slice(von, t.index + 6));
  }
  return aus;
}
function mit(ab, text) { return ab.filter(function (p) { return p.replace(/<w:txbxContent>[\s\S]*?<\/w:txbxContent>/g, '').indexOf('>' + text + '</w:t>') >= 0; })[0] || ''; }
function anz(s, re) { return (s.match(re) || []).length; }
var AUFGABEN = [];
function aufgabe(f) { AUFGABEN.push(f); }

// 3a. Seite ohne Textfluss: inline, ueber, eigen, frei, Textrahmen
aufgabe(function () {
  var d = dokument(LW, [
    form('o_in', { anker: { block: 'b1', art: 'inline' } }),
    form('o_ue', { anker: { block: 'b2', art: 'ueber' } }),
    form('o_ei', { anker: { block: 'b3', art: 'eigen', dx: 5, dy: 3 } }),
    form('o_fr'),
    { id: 't_in', typ: 'text', x: 100, y: 100, b: 40, h: 15, bloecke: [bl('tx', 'Kasten')], anker: { block: 'b3', art: 'ueber' } }
  ]);
  return ausfuehren(neu, d).then(function (e) {
    var ab = absaetze(e.xml), p1 = mit(ab, 'Eins'), p2 = mit(ab, 'Zwei'), p3 = mit(ab, 'Drei');
    pruefe('3a inline: wp:inline im Absatz «Eins», kein wp:anchor', p1.indexOf('<wp:inline') >= 0 && p1.indexOf('<wp:anchor') < 0);
    pruefe('3a inline: Objekt steht vor dem Text', p1.indexOf('<wp:inline') < p1.indexOf('>Eins</w:t>'));
    pruefe('3a ueber: wp:anchor im Absatz «Zwei», positionV paragraph 0, positionH column 0, wrapTopAndBottom',
      p2.indexOf('<wp:anchor') >= 0 && p2.indexOf('<wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset>') >= 0 && p2.indexOf('<wp:positionH relativeFrom="column"><wp:posOffset>0</wp:posOffset>') >= 0 && p2.indexOf('<wp:wrapTopAndBottom') >= 0);
    pruefe('3a eigen: Absatz «Drei», positionH column 180000 (5 mm), positionV paragraph 108000 (3 mm), wrapNone',
      p3.indexOf('<wp:positionH relativeFrom="column"><wp:posOffset>180000</wp:posOffset>') >= 0 && p3.indexOf('<wp:positionV relativeFrom="paragraph"><wp:posOffset>108000</wp:posOffset>') >= 0 && p3.indexOf('<wp:wrapNone') >= 0);
    pruefe('3a Textrahmen «ueber» am Absatz «Drei»: wps im anchor mit wrapTopAndBottom', anz(p3, /<wp:anchor /g) === 2 && p3.indexOf('<wps:wsp>') >= 0 && anz(p3, /<wp:wrapTopAndBottom/g) === 1);
    var erste = ab.filter(function (p) { return p.indexOf('relativeFrom="page"') >= 0; });
    pruefe('3a freies Objekt: nur ein Absatz mit Seitenlage, davor die anderen Absätze nicht', erste.length === 1 && anz(erste[0], /<w:drawing>/g) === 1 && erste[0].indexOf('>Eins</w:t>') < 0);
    pruefe('3a Zahlen: 1 inline, 4 Anker, 1 Absatz mit Seitenlage (die 2 Seitenbezüge je H/V nur beim freien Objekt)', anz(e.xml, /<wp:inline/g) === 1 && anz(e.xml, /<wp:anchor /g) === 4 && anz(e.xml, /relativeFrom="page"/g) === 2);
    pruefe('3a keine Rückfall-Meldung', !e.meldungen.some(function (m) { return /verankert/.test(m); }));
  });
});
// 3b. Rückfall: Absatz fehlt, gruppiert, Kette fehlt nicht nötig
aufgabe(function () {
  var d = dokument(LW, [
    form('o_weg', { anker: { block: 'nix', art: 'ueber' } }),
    form('g1', { gruppe: 'gr', anker: { block: 'b1', art: 'inline' } }), form('g2', { gruppe: 'gr', x: 70 })
  ]);
  d.seiten[0].gruppen = { gr: { id: 'gr', eltern: null, drehung: 0 } };
  return ausfuehren(neu, d).then(function (e) {
    var ab = absaetze(e.xml);
    pruefe('3b Rückfall: nichts am Absatz, alle Anker mit Seitenlage im ersten Absatz', anz(e.xml, /relativeFrom="paragraph"/g) === 0 && anz(e.xml, /<wp:inline/g) === 0 && anz(ab[0], /<w:drawing>/g) >= 1 && ab[0].indexOf('>Eins</w:t>') < 0);
    pruefe('3b Meldung: Absatz', e.meldungen.some(function (m) { return /am Absatz verankertes Objekt \(Seite 1\)/.test(m) && /Absatz steht in Word nicht im Text/.test(m); }));
    pruefe('3b Meldung: gruppiert', e.meldungen.some(function (m) { return /gruppierte Objekte bleiben in Word an der Seite/.test(m); }));
  });
});
// 3c. Textfluss (Story): Objekt auf Seite 1 hängt am Absatz von Seite 2; Objekt ohne Anker bleibt am ersten Absatz seiner Seite
aufgabe(function () {
  var d = LW.neuesDokument('T', 'dokument');
  function haupt(id, bls) { return { id: id, typ: 'text', rolle: 'haupt', x: 25, y: 20, b: 160, h: 250, bloecke: bls }; }
  d.seiten[0].rahmen = [haupt('h1', [bl('a1', 'Alpha'), bl('a2', 'Beta')])];
  d.seiten.push({ id: 'p2', notizen: '', rahmen: [haupt('h2', [bl('c1', 'Gamma'), bl('c2', 'Delta')])] });
  LW.story.hauptstoryBilden(d);
  d.seiten[0].rahmen.push(form('s_ue', { anker: { block: 'c2', art: 'ueber' } }), form('s_fr1'));
  d.seiten[1].rahmen.push(form('s_in', { anker: { block: 'a2', art: 'inline' } }), form('s_fr2'));
  return ausfuehren(neu, d).then(function (e) {
    if (process.env.LW_DEBUG) fs.writeFileSync('/tmp/claude-0/-home-user-lernwerkzeug/74c18dec-35a4-5bf2-8824-b291d4dd57ff/scratchpad/x/c.xml', e.xml);
    var ab = absaetze(e.xml), pa = mit(ab, 'Alpha'), pb = mit(ab, 'Beta'), pg = mit(ab, 'Gamma'), pd = mit(ab, 'Delta');
    pruefe('3c Story: «ueber» (Seite 1) am Absatz «Delta» (Seite 2)', pd.indexOf('<wp:anchor') >= 0 && pd.indexOf('relativeFrom="paragraph"') >= 0 && pd.indexOf('<wp:wrapTopAndBottom') >= 0);
    pruefe('3c Story: «inline» (Seite 2) am Absatz «Beta» (Seite 1)', pb.indexOf('<wp:inline') >= 0 && pb.indexOf('<wp:inline') < pb.indexOf('>Beta</w:t>'));
    pruefe('3c Story: je genau ein Objekt mit Absatzlage, die zwei freien Objekte mit Seitenlage (4 Bezüge) und nicht am inline-Absatz',
      anz(e.xml, /relativeFrom="paragraph"/g) === 1 && anz(e.xml, /<wp:inline/g) === 1 && anz(e.xml, /relativeFrom="page"/g) === 4 && pb.indexOf('relativeFrom="page"') < 0);
    pruefe('3c Story: keine Rückfall-Meldung', !e.meldungen.some(function (m) { return /am Absatz verankert/.test(m); }));
  });
});

/* ---------- 4. Regression: ohne anker dieselbe Datei wie vorher ---------- */
function regressionDok(L) {
  var d = L.neuesDokument('T', 'dokument');
  d.seiten[0].rahmen[0].bloecke = [bl('b1', 'Eins'), bl('b2', 'Zwei')];
  d.seiten[0].rahmen.push(form('o1'), form('o2', { x: 10, y: 10 }), { id: 't1', typ: 'text', x: 100, y: 100, b: 40, h: 15, bloecke: [bl('tx', 'Kasten')] });
  d.seiten.push({ id: 'p2', notizen: '', rahmen: [{ id: 'h2', typ: 'text', rolle: 'haupt', x: 25, y: 20, b: 165, h: 257, bloecke: [bl('b3', 'Drei')] }, form('o3')] });
  return d;
}
function normal(x) { return x.replace(/<wp:docPr id="\d+"/g, '<wp:docPr id="0"'); }   // docx zählt die Objekt-Nummern über alle Dateien einer Sitzung
function regressionStory(L) {
  var d = L.neuesDokument('T', 'dokument');
  function haupt(id, bls) { return { id: id, typ: 'text', rolle: 'haupt', x: 25, y: 20, b: 160, h: 250, bloecke: bls }; }
  d.seiten[0].rahmen = [haupt('h1', [bl('a1', 'Alpha'), bl('a2', 'Beta')]), form('f1'), { id: 't1', typ: 'text', x: 100, y: 100, b: 40, h: 15, bloecke: [bl('tx', 'Kasten')] }];
  d.seiten.push({ id: 'p2', notizen: '', rahmen: [haupt('h2', [bl('c1', 'Gamma'), bl('c2', 'Delta')]), form('f2')] });
  L.story.hauptstoryBilden(d);
  return d;
}
aufgabe(function () {
  var alt = process.env.LW_ALT_45 ? umgebung(path.resolve(process.env.LW_ALT_45)) : null;
  return ausfuehren(neu, regressionStory(LW)).then(function (e) {
    pruefe('4 Story ohne anker: keine Absatzlage, keine Meldung zu Verankerung', anz(e.xml, /relativeFrom="paragraph"/g) === 0 && anz(e.xml, /<wp:inline/g) === 0 && !e.meldungen.some(function (m) { return /am Absatz verankert/.test(m); }));
    if (!alt) return null;
    return ausfuehren(alt, regressionStory(alt.LW)).then(function (a) {
      pruefe('4 Story: gleiche word/document.xml wie die ältere Fassung (' + a.xml.length + ' Zeichen)', normal(a.xml) === normal(e.xml));
      gleich('4 Story: gleiche Meldungen wie die ältere Fassung', e.meldungen, a.meldungen);
    });
  });
});
aufgabe(function () {
  var alt = process.env.LW_ALT_45 ? umgebung(path.resolve(process.env.LW_ALT_45)) : null;
  return ausfuehren(neu, regressionDok(LW)).then(function (e) {
    var ab = absaetze(e.xml);
    pruefe('4 ohne anker: alle Objekte mit Seitenlage (3 Bilder + 1 Textfeld), keine Absatzlage, kein inline', anz(e.xml, /relativeFrom="paragraph"/g) === 0 && anz(e.xml, /<wp:inline/g) === 0 && anz(e.xml, /<wp:anchor /g) === 4 && anz(e.xml, /relativeFrom="page"/g) === 8);
    pruefe('4 ohne anker: Anker im Absatz vor dem ersten Inhalt, keine Meldung zu Verankerung', anz(ab[0], /<w:drawing>/g) === 3 && ab[0].indexOf('>Eins</w:t>') < 0 && !e.meldungen.some(function (m) { return /verankert/.test(m); }));
    if (!alt) { console.log('Hinweis: LW_ALT_45 nicht gesetzt, Vergleich mit der älteren Fassung übersprungen'); return null; }
    return ausfuehren(alt, regressionDok(alt.LW)).then(function (a) {
      if (process.env.LW_DEBUG) { fs.writeFileSync('/tmp/claude-0/-home-user-lernwerkzeug/74c18dec-35a4-5bf2-8824-b291d4dd57ff/scratchpad/x/neu.xml', e.xml); fs.writeFileSync('/tmp/claude-0/-home-user-lernwerkzeug/74c18dec-35a4-5bf2-8824-b291d4dd57ff/scratchpad/x/alt.xml', a.xml); }
      pruefe('4 gleiche word/document.xml wie die ältere Fassung (' + a.xml.length + ' Zeichen, Objekt-Nummern ausgenommen)', normal(a.xml) === normal(e.xml));
      gleich('4 gleiche Meldungen wie die ältere Fassung', e.meldungen, a.meldungen);
    });
  });
});

AUFGABEN.reduce(function (p, f) { return p.then(f); }, Promise.resolve()).then(function () {
  console.log(ok + ' Prüfungen bestanden, ' + fehler + ' Fehler');
  process.exit(fehler ? 1 : 0);
}, function (e) { console.log('FEHLER (Ausnahme):', e && e.stack || e); console.log(ok + ' Prüfungen bestanden, ' + (fehler + 1) + ' Fehler'); process.exit(1); });
