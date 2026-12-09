/* == 48-lp-import.js: Lernpfad-Dossier (HTML aus dem Lernpfad-Generator) in das Studio-Modell übernehmen. Paket A der Lernpfad-Neubauten. ==
   Herkunft: JavaScript-Port des Python-Importers aus Davids eigenem Basic Skills Studio (dienst/import_html/: grund, text, design, legacy, verweise,
   rahmen_ls205, rahmen_frei, seiten, importer, bericht; die Bausteinarten in 48-lp-import-arten.js). Eigener Code von David, übernommen mit Erlaubnis (27.11.2026).
   Schnittstelle (LERNPFAD-SPEZ.md):
     LW.lpImport.lies(htmlText, dateiname, opt?) -> Promise<{ doc, assets, bericht, css, geduldet }>
        doc     = Studio-Modell (gleiche Schlüssel, IDs, Werte wie die .bsdoc des Python-Imports; nur doc.id ist neu und zufällig)
        assets  = { 'sha256-<hex>.<ext>': { mime, b64 } } (Bilder und Symbole) plus 'design.css' { mime:'text/css', b64 } (das Dossier-CSS ohne Datenbilder)
        bericht = wie Python erstelle_bericht (Zählungen, geduldete Stellen, Legacy-Anteil ...), LW.lpImport.textBericht(bericht) gibt den Text für David
        opt     = { duldsam: true (Standard), docId }
     LW.lpImport.liesSync(...) macht dasselbe ohne Promise (SHA-256 ist hier selbst geschrieben und läuft gleichzeitig; lies() ist nur die asynchrone Hülle,
     damit Aufrufer `await` nutzen können, auch falls das Hashen später auf crypto.subtle umgestellt wird).
     LW.lpImport.istLernpfad(htmlText) -> true, wenn das HTML Dossier-Seiten (section.page mit Daumenregister/Fussleiste) enthält.
   Abweichungen von Python (bewusst): (1) eigener kleiner HTML-Leser statt DOMParser, weil html_legacy den Quelltext Byte für Byte aus der Datei kopiert (Positionen)
   und die Bausteine nur dann gleich sind; er folgt Pythons html.parser. (2) Das Generator-Skript fehlt im Browser: alle Symbole werden «eigen-<hash>» (wie der
   Referenzlauf). (3) design ist immer «eigen» (das Blatt von LS 2.05 liegt nicht vor). (4) regeln.version = LW.lpImport.REGELN_VERSION. (5) Die Fundstelle
   («stelle») der geduldeten Orte ist hier der Name der JS-Funktion statt «datei.py:zeile». (6) Ein JS-Laufzeitfehler (TypeError) in einem Kernparser zählt im duldsamen
   Modus wie ein Verlust (der Baustein wird starr übernommen), in Python wäre es ein Absturz. == */
(function () {
  'use strict';
  var LW = window.LW;
  var H = LW.lpImport = {};
  var X = {};   // gemeinsame Hilfen für 48-lp-import-arten.js
  H.REGELN_VERSION = 1;

  /* ================= grund.py: Fehler, Hilfen ================= */
  class Verlust extends Error { constructor(m) { super(m); this.name = 'Verlust'; } }
  class BildFehler extends Verlust { constructor(grund, src, daten) { super(grund); this.grund = grund; this.src = src === undefined ? null : src; this.daten = daten === undefined ? null : daten; } }
  class KeineSeiten extends Verlust {}
  class SelektorFehler extends Error {}
  var KEIN_DOSSIER = 'Keine Dossier-Seiten erkannt. Ist das ein Basic-Skills-Dossier?';
  function V(m) { return new Verlust(m); }

  function pyStr(s) { return "'" + String(s) + "'"; }
  function pyListe(a) { return '[' + a.map(pyStr).join(', ') + ']'; }
  function lstripHash(s) { return String(s).replace(/^#+/, ''); }
  function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function trim(s) { return String(s).replace(/^[\s\u001c-\u001f\u0085]+|[\s\u001c-\u001f\u0085]+$/g, ''); }
  function werte(a) { return a == null; }
  function eq(a, b) {
    if (a == null && b == null) return true;
    if (a == null || b == null) return false;
    if (typeof a !== typeof b) return false;
    if (typeof a !== 'object') return a === b;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (!eq(a[i], b[i])) return false; return true; }
    var ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (var j = 0; j < ka.length; j++) { if (!hat(b, ka[j]) || !eq(a[ka[j]], b[ka[j]])) return false; }
    return true;
  }
  function kopie(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function zaehle(a) { var z = {}; a.forEach(function (x) { z[x] = (z[x] || 0) + 1; }); return z; }

  /* ================= dom.py: kleiner HTML-Baum mit Quelltext-Positionen (nach Pythons html.parser) ================= */
  var VOID = { br: 1, img: 1, hr: 1, input: 1, meta: 1, link: 1, source: 1, col: 1, wbr: 1, area: 1, base: 1, embed: 1, param: 1, track: 1 };
  function Node(tag, attrs, parent, text) {
    this.tag = tag; this.attrs = attrs || {}; this.parent = parent || null; this.text = text === undefined ? null : text;
    this.children = []; this.start = null; this.startEnde = null; this.ende = null;
  }
  Object.defineProperty(Node.prototype, 'cls', { get: function () { var c = this.attrs['class']; return c ? String(c).split(/\s+/).filter(Boolean) : []; } });
  Node.prototype.elems = function () { return this.children.filter(function (c) { return c.tag !== '#text'; }); };
  Node.prototype.iter = function () { var out = []; (function r(n) { out.push(n); for (var i = 0; i < n.children.length; i++) r(n.children[i]); })(this); return out; };
  Node.prototype.alltext = function () { if (this.tag === '#text') return this.text; var s = ''; for (var i = 0; i < this.children.length; i++) s += this.children[i].alltext(); return s; };
  Node.prototype.name = function () { return this.tag + this.cls.map(function (c) { return '.' + c; }).join(''); };

  var _ta = null;
  function entities(s) {
    if (s.indexOf('&') < 0) return s;
    if (!_ta) _ta = document.createElement('textarea');
    _ta.innerHTML = s; return _ta.value;
  }
  function escapeHtml(s, quote) {
    s = String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return quote ? s.replace(/"/g, '&quot;').replace(/'/g, '&#x27;') : s;
  }
  var RE_TAGFIND = /([a-zA-Z][^\t\n\r\f />\x00]*)(?:\s|\/(?!>))*/y;
  var RE_LOCATE = /<[a-zA-Z][^\t\n\r\f />\x00]*(?:[\s/]*(?:(?<=['"\s/])[^\s/>][^\s/=>]*(?:\s*=+\s*(?:'[^']*'|"[^"]*"|(?!['"])[^>\s]*)\s*)?(?:\s|\/(?!>))*)*)?\s*/y;
  var RE_ATTR = /((?<=['"\s/])[^\s/>][^\s/=>]*)(\s*=+\s*('[^']*'|"[^"]*"|(?!['"])[^>\s]*))?(?:\s|\/(?!>))*/y;
  var RE_ENDTAG = /<\/\s*([a-zA-Z][-.a-zA-Z0-9:_]*)\s*>/y;

  function parse(q) {
    var root = new Node('#root', {}, null), cur = root, i = 0, n = q.length;
    function daten(s, roh) { if (s !== '') cur.children.push(new Node('#text', {}, cur, roh ? s : entities(s))); }
    function startTag(i) {
      RE_LOCATE.lastIndex = i; var m = RE_LOCATE.exec(q);
      if (!m) return -1;
      var j = m.index + m[0].length, nx = q.charAt(j), endpos;
      if (nx === '>') endpos = j + 1;
      else if (nx === '/' && q.charAt(j + 1) === '>') endpos = j + 2;
      else return -1;
      var roh = q.slice(i, endpos);
      RE_TAGFIND.lastIndex = i + 1; var tm = RE_TAGFIND.exec(q);
      var k = tm.index + tm[0].length, tag = tm[1].toLowerCase(), attrs = {};
      while (k < endpos) {
        RE_ATTR.lastIndex = k; var am = RE_ATTR.exec(q);
        if (!am) break;
        var wert = am[2] ? am[3] : null;
        if (wert != null && wert.length >= 2 && (wert.charAt(0) === "'" || wert.charAt(0) === '"') && wert.charAt(0) === wert.charAt(wert.length - 1)) wert = wert.slice(1, -1);
        if (wert) wert = entities(wert);
        attrs[am[1].toLowerCase()] = wert;
        k = am.index + am[0].length;
      }
      var rest = trim(q.slice(k, endpos));
      if (rest !== '>' && rest !== '/>') { daten(roh); return endpos; }
      var nd = new Node(tag, attrs, cur); nd.start = i; nd.startEnde = endpos;
      cur.children.push(nd);
      if (rest === '/>') { nd.ende = endpos; return endpos; }
      if (VOID[tag]) nd.ende = endpos; else cur = nd;
      if (tag === 'script' || tag === 'style') {
        var re = new RegExp('</' + tag + '(?=[\\s/>])', 'i'); re.lastIndex = 0;
        var mm = re.exec(q.slice(endpos));
        var stop = mm ? endpos + mm.index : n;
        daten(q.slice(endpos, stop), true);
        return stop;
      }
      return endpos;
    }
    function endTag(i) {
      RE_ENDTAG.lastIndex = i; var m = RE_ENDTAG.exec(q), name, gt;
      if (m) { name = m[1].toLowerCase(); gt = i + m[0].length; }
      else {
        RE_TAGFIND.lastIndex = i + 2; var nm = RE_TAGFIND.exec(q);
        if (!nm) { var e = q.indexOf('>', i + 2); return e < 0 ? n : e + 1; }
        name = nm[1].toLowerCase(); var g = q.indexOf('>', nm.index + nm[0].length); gt = g < 0 ? n : g + 1;
      }
      var c = cur;
      while (c && c.tag !== name) c = c.parent;
      if (c && c.parent) { c.ende = q.indexOf('>', i) + 1; cur = c.parent; }
      return gt;
    }
    while (i < n) {
      var j = q.indexOf('<', i);
      if (j < 0) { daten(q.slice(i)); break; }
      if (j > i) daten(q.slice(i, j));
      i = j;
      var c1 = q.charAt(i + 1), k;
      if (/[a-zA-Z]/.test(c1)) {
        k = startTag(i);
        if (k < 0) { daten('<'); i++; } else i = k;
      } else if (c1 === '/') {
        i = endTag(i);
      } else if (q.startsWith('<!--', i)) {
        var e = q.indexOf('-->', i + 4); i = e < 0 ? n : e + 3;
      } else if (c1 === '!' || c1 === '?') {
        var e2 = q.indexOf('>', i + 2); i = e2 < 0 ? n : e2 + 1;
      } else { daten('<'); i++; }
    }
    return root;
  }
  function serialisiere(nd) {
    if (nd.tag === '#text') return escapeHtml(nd.text, false);
    var a = '';
    Object.keys(nd.attrs).forEach(function (k) { var v = nd.attrs[k]; a += v != null ? ' ' + k + '="' + escapeHtml(v, true) + '"' : ' ' + k; });
    if (VOID[nd.tag]) return '<' + nd.tag + a + '>';
    return '<' + nd.tag + a + '>' + nd.children.map(serialisiere).join('') + '</' + nd.tag + '>';
  }
  function leer(nd) { return nd.tag === '#text' && !trim(nd.text); }
  function kinder(nd) { return nd.children.filter(function (c) { return !leer(c); }); }

  // kleiner Selektor-Leser (Tag und Klassen, Nachfahr ' ' und Kind '>')
  function teileSel(sel) {
    var out = [], kombi = '', puffer = '', s = trim(sel);
    for (var i = 0; i < s.length; i++) {
      var z = s.charAt(i);
      if (z === ' ' || z === '>') {
        if (puffer) { out.push([kombi, puffer]); puffer = ''; kombi = ' '; }
        if (z === '>') kombi = '>';
      } else puffer += z;
    }
    if (puffer) out.push([kombi, puffer]);
    return out;
  }
  function passtCompound(nd, compound) {
    if (nd.tag === '#text' || nd.tag === '#root') return false;
    var st = compound.split('.'), tag = st[0], kl = st.slice(1).filter(Boolean);
    if (/[#\[:*,+~]/.test(compound)) throw new SelektorFehler('selector part not supported: ' + pyStr(compound));
    var c = nd.cls;
    return (!tag || nd.tag === tag) && kl.every(function (k) { return c.indexOf(k) >= 0; });
  }
  function passt(nd, sel, grenze) {
    var teile = teileSel(sel);
    function rueck(knoten, i) {
      var kombi = teile[i][0], compound = teile[i][1];
      if (!passtCompound(knoten, compound)) return false;
      if (i === 0) return true;
      var vor = knoten.parent;
      if (kombi === '>') return vor != null && vor !== grenze && rueck(vor, i - 1);
      while (vor != null && vor !== grenze) { if (rueck(vor, i - 1)) return true; vor = vor.parent; }
      return false;
    }
    return rueck(nd, teile.length - 1);
  }
  function treffer(wurzel, sel, grenze) {
    return wurzel.iter().filter(function (x) { return x.tag !== '#text' && x.tag !== '#root' && passt(x, sel, grenze); });
  }

  /* ================= grund.py ================= */
  function erwarte(nd, muster) {
    var ks = kinder(nd), ist = ks.map(function (k) { return k.name(); });
    var ok = ist.length === muster.length && ist.every(function (s, i) { return s === muster[i] || s.indexOf(muster[i] + '.') === 0; });
    if (!ok) throw V("unerwarteter Inhalt in <" + nd.tag + " class='" + nd.cls.join(' ') + "'>: " + pyListe(ist) + ' (erwartet ' + pyListe(muster) + ')');
    return ks;
  }
  function nurAttrs(nd, erlaubt) {
    var fremd = Object.keys(nd.attrs).filter(function (a) { return erlaubt.indexOf(a) < 0; });
    if (fremd.length) throw V('nicht übernommene Attribute ' + pyListe(fremd.sort()) + " an <" + nd.tag + " class='" + nd.cls.join(' ') + "'>");
  }
  function nurText(nd) {
    var all = nd.iter();
    for (var i = 0; i < all.length; i++) if (all[i] !== nd && all[i].tag !== '#text') throw V('erwartet reinen Text in <' + nd.tag + '>, gefunden <' + all[i].tag + '>');
    return nd.alltext();
  }
  function mm(v) {
    v = trim(v);
    if (v === '0') return 0;
    var m = /^(\d*\.?\d+)mm$/.exec(v);
    if (!m) throw V('Wert «' + v + '» ist nicht in mm');
    return parseFloat(m[1]);
  }
  function pt(v) {
    var m = /^(\d*\.?\d+)pt$/.exec(trim(v));
    if (!m) throw V('Wert «' + v + '» ist nicht in pt');
    return parseFloat(m[1]);
  }
  function bytesVon(b64) {
    var s = atob(b64), u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function bildAusSrc(src) {
    var m = /^data:image\/[\w.+-]+;base64,([\s\S]*)$/.exec(src);
    if (!m) throw new BildFehler('Bild ohne eingebettete Daten (nötig: data:…;base64)', src);
    var s = m[1].replace(/[^A-Za-z0-9+\/=]/g, '');
    if (s.length % 4 !== 0 || /=[^=]/.test(s)) throw new BildFehler('Die eingebetteten Bilddaten (base64) sind nicht lesbar', src);
    try { return bytesVon(s); } catch (e) { throw new BildFehler('Die eingebetteten Bilddaten (base64) sind nicht lesbar', src); }
  }

  /* ---------- SHA-256 (gleichzeitig; zur Kontrolle gegen crypto.subtle im Test) ---------- */
  var SK = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  function sha256hex(d) {
    var l = d.length, n = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(n);
    b.set(d); b[l] = 0x80;
    var dv = new DataView(b.buffer); dv.setUint32(n - 8, Math.floor(l / 0x20000000), false); dv.setUint32(n - 4, (l << 3) >>> 0, false);
    var h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), w = new Uint32Array(64);
    for (var o = 0; o < n; o += 64) {
      for (var i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4, false);
      for (i = 16; i < 64; i++) {
        var a = w[i - 15], c = w[i - 2];
        var s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3), s1 = ((c >>> 17) | (c << 15)) ^ ((c >>> 19) | (c << 13)) ^ (c >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var A = h[0], B = h[1], C = h[2], D = h[3], E = h[4], F = h[5], G = h[6], Hh = h[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((E >>> 6) | (E << 26)) ^ ((E >>> 11) | (E << 21)) ^ ((E >>> 25) | (E << 7)), ch = (E & F) ^ (~E & G);
        var t1 = (Hh + S1 + ch + SK[i] + w[i]) | 0;
        var S0 = ((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10)), mj = (A & B) ^ (A & C) ^ (B & C);
        var t2 = (S0 + mj) | 0;
        Hh = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
      }
      h[0] = (h[0] + A) | 0; h[1] = (h[1] + B) | 0; h[2] = (h[2] + C) | 0; h[3] = (h[3] + D) | 0; h[4] = (h[4] + E) | 0; h[5] = (h[5] + F) | 0; h[6] = (h[6] + G) | 0; h[7] = (h[7] + Hh) | 0;
    }
    var s = ''; for (var k = 0; k < 8; k++) s += ('00000000' + h[k].toString(16)).slice(-8);
    return s;
  }
  H.sha256 = sha256hex;
  var UTF8 = new TextEncoder();
  function utf8(s) { return UTF8.encode(s); }
  function latin1(d, von, bis) { var s = '', e = Math.min(bis, d.length); for (var i = von; i < e; i += 0x4000) s += String.fromCharCode.apply(null, d.subarray(i, Math.min(i + 0x4000, e))); return s; }
  function b64Von(d) { var s = ''; for (var i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000)); return btoa(s); }
  function startet(d, s) { for (var i = 0; i < s.length; i++) if (d[i] !== s.charCodeAt(i)) return false; return true; }

  /* ================= design.py: CSS-Sperre und Datenbilder des CSS ================= */
  var CSS_MAX = 500000;
  var CSS_ESCAPE = /\\(?:([0-9a-fA-F]{1,6})[ \t\n\r\f]?|([^\n]))/g;
  var CSS_KOMMENTAR = /\/\*[\s\S]*?\*\//g;
  var URL_BEGINN = /(?:\burl|\bsrc)\(/ig;
  var BILD_NAME = /^sha256-[0-9a-f]{64}\.(?:jpg|png|gif|webp|svg)$/;
  var DATA_BILD = /^data:image\/(?:png|jpeg|gif|webp|svg\+xml)[;,]/i;
  var VERBOTEN = ['@import', 'expression(', 'image-set(', 'behavior:', '-moz-binding', 'attr(', 'javascript:', 'vbscript:'];
  function cssEscape(m, hexa, zeichen) {
    if (hexa === undefined) return zeichen;
    var n = parseInt(hexa, 16);
    return n > 0 && n <= 0x10FFFF && !(n >= 0xD800 && n <= 0xDFFF) ? String.fromCodePoint(n) : '\uFFFD';
  }
  function cssVarianten(css) { return [css.replace(CSS_KOMMENTAR, ''), css].map(function (t) { return t.replace(CSS_ESCAPE, cssEscape).toLowerCase(); }); }
  function urlZiel(text, start) {
    var ende = text.indexOf(')', start), roh = ende < 0 ? text.slice(start) : text.slice(start, ende);
    return roh.replace(/[\x00-\x20]+/g, '').replace(/^['"]+|['"]+$/g, '');
  }
  function cssBefund(css, bilderOk) {
    var vs = cssVarianten(css);
    for (var v = 0; v < vs.length; v++) {
      var text = vs[v];
      for (var w = 0; w < VERBOTEN.length; w++) if (text.indexOf(VERBOTEN[w]) >= 0) return VERBOTEN[w];
      URL_BEGINN.lastIndex = 0; var m;
      while ((m = URL_BEGINN.exec(text))) {
        var ziel = urlZiel(text, m.index + m[0].length);
        if (ziel.charAt(0) === '#' || DATA_BILD.test(ziel) || (bilderOk && BILD_NAME.test(ziel))) continue;
        return m[0] + ziel.slice(0, 60);
      }
    }
    return null;
  }
  function endungDesign(d) {
    if (startet(d, '\xff\xd8\xff')) return 'jpg';
    if (startet(d, '\x89PNG\r\n\x1a\n')) return 'png';
    if (startet(d, 'GIF87a') || startet(d, 'GIF89a')) return 'gif';
    if (startet(d, 'RIFF') && latin1(d, 8, 12) === 'WEBP') return 'webp';
    var i = 0; while (i < d.length && (d[i] === 32 || (d[i] >= 9 && d[i] <= 13))) i++;
    if (latin1(d, i, i + 4) === '<svg') return 'svg';
    return null;
  }
  function pruefeDesign(styleText) {
    var zaehler = { bilder: 0, unveraendert: 0 }, dateien = new Map();
    var css = styleText.replace(/url\(\s*(["']?)data:([^;,"')\s]+);base64,([^"')]*)\1\s*\)/g, function (all, q, mime, daten) {
      var d = null, s = daten.replace(/\s+/g, '');
      if (/^[A-Za-z0-9+\/]*={0,2}$/.test(s) && s.length % 4 === 0) { try { d = bytesVon(s); } catch (e) { d = null; } }
      var endung = d && d.length ? endungDesign(d) : null;
      if (endung == null) { zaehler.unveraendert++; return all; }
      var name = 'sha256-' + sha256hex(d) + '.' + endung;
      dateien.set(name, d); zaehler.bilder++;
      return 'url(' + name + ')';
    });
    if (css.length > CSS_MAX) throw V('Design: Das CSS des Dossiers ist mit ' + css.length + ' Zeichen zu gross (Grenze ' + CSS_MAX + ')');
    var grund = cssBefund(css, true);
    if (grund) throw V('Design: Das CSS des Dossiers enthält ' + pyStr(grund) + ' (Import, fremde oder relative Adresse, expression oder Ähnliches); es wird nicht übernommen');
    return { art: 'eigen', zaehler: { bilder: zaehler.bilder, unveraendert: zaehler.unveraendert, zeichen: css.length }, css: css, dateien: dateien };
  }

  /* ================= importer.py: Bilder (Assets), Symbole, Kontext ================= */
  var ERLAUBTE_BILDER = 'erlaubt: JPEG, PNG, GIF, WebP, SVG';
  function istSvg(d) {
    var s = latin1(d, 0, Math.min(d.length, 1 << 20)), rest = s.charCodeAt(0) === 0xef && s.charCodeAt(1) === 0xbb && s.charCodeAt(2) === 0xbf ? s.slice(3) : s;
    for (var i = 0; i < 32; i++) {
      rest = rest.replace(/^[ \t\n\r\x0b\x0c]+/, '');
      if (rest.slice(0, 4) === '<svg') return true;
      if (rest.slice(0, 5) === '<?xml') { var e = rest.indexOf('?>'); rest = e >= 0 ? rest.slice(e + 2) : ''; }
      else if (rest.slice(0, 4) === '<!--') { var e2 = rest.indexOf('-->'); rest = e2 >= 0 ? rest.slice(e2 + 3) : ''; }
      else if (rest.slice(0, 9).toUpperCase() === '<!DOCTYPE') {
        var g = rest.indexOf('>'), kopf = rest.slice(0, g >= 0 ? g : rest.length);
        if (kopf.indexOf('[') >= 0) return false;
        rest = g >= 0 ? rest.slice(g + 1) : '';
      } else return false;
    }
    return false;
  }
  function fremdesFormat(d) {
    if (startet(d, 'BM') && d.length >= 14) return 'BMP';
    if (startet(d, 'II*\x00') || startet(d, 'MM\x00*')) return 'TIFF';
    if (startet(d, '\x00\x00\x01\x00')) return 'ICO';
    if (latin1(d, 4, 8) === 'ftyp') return 'HEIC/AVIF';
    return null;
  }
  var MIME = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
  function Assets() { this.dateien = new Map(); }
  Assets.prototype.add = function (d) {
    var endung;
    if (startet(d, '\xff\xd8\xff')) endung = 'jpg';
    else if (startet(d, '\x89PNG\r\n\x1a\n')) endung = 'png';
    else if (startet(d, 'GIF87a') || startet(d, 'GIF89a')) endung = 'gif';
    else if (startet(d, 'RIFF') && latin1(d, 8, 12) === 'WEBP') endung = 'webp';
    else if (istSvg(d)) endung = 'svg';
    else {
      var fremd = fremdesFormat(d);
      if (fremd) throw new BildFehler(fremd + ' wird nicht unterstützt (' + ERLAUBTE_BILDER + ')', null, d);
      throw new BildFehler('Bildtyp aus den Bytes nicht erkennbar (' + ERLAUBTE_BILDER + ')', null, d);
    }
    var name = 'sha256-' + sha256hex(d) + '.' + endung;
    this.dateien.set(name, d);
    return name;
  };
  var EIGENE_SYMBOL_TEILE = ['path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'g'];

  function Kontext(quelle, assets, reihenfolge, icons) {
    this.quelle = quelle; this.assets = assets; this.reihenfolge = reihenfolge; this.icons = icons;
    this.nummern = Object.create(null);
    reihenfolge.forEach(function (pid, i) { this.nummern[pid] = i + 1; }, this);
    this.gedruckt = Object.create(null);
    this.nennungenUmgewandelt = []; this.nennungenText = [];
    this.eigeneSymbole = new Map();
    this.duldsam = false; this.geduldet = []; this.seitenregelnNichtAnwendbar = 0;
    this.verweiseRechnen = false; this.verweiseFremd = [];
    this.auswahlGruppen = null; this.legacyStile = new Map(); this.bIstBlock = false; this.designArt = null;
    this.rahmenArt = 'ls205'; this.rahmenGrund = null; this.zonenIds = null; this.zonen = null; this.cssRegeln = null; this.stationen = null; this.lzlistAbstand = '0';
  }
  Kontext.prototype.seiteId = function (alt) {
    if (!(alt in this.nummern)) throw V('Verweis auf unbekannte Seite #' + alt);
    return 'p_' + alt;
  };
  Kontext.prototype.symbol = function (svg) {
    var kl = svg.cls;
    if (svg.tag !== 'svg' || kl.indexOf('ic') < 0 || kl.some(function (c) { return c !== 'ic'; })) throw V("erwartet svg.ic, gefunden <" + svg.tag + " class='" + kl.join(' ') + "'>");
    nurAttrs(svg, ['class', 'viewbox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']);
    var inner = svg.children.map(serialisiere).join('');
    var innerGen = inner.replace(/><\/(path|circle|rect|line|polyline|polygon|ellipse)>/g, '/>');
    var name = hat(this.icons, innerGen) ? this.icons[innerGen] : null;
    if (name == null) {
      var tags = {};
      svg.iter().forEach(function (c) { if (c !== svg && !(c.tag === '#text' && !trim(c.text))) tags[c.tag] = 1; });
      var fremd = Object.keys(tags).filter(function (t) { return EIGENE_SYMBOL_TEILE.indexOf(t) < 0; }).sort();
      if (fremd.length || !trim(innerGen)) throw V('unbekanntes Symbol mit Element(en) ' + pyListe(fremd) + ': ' + innerGen.slice(0, 60));
      name = 'eigen-' + sha256hex(utf8(innerGen)).slice(0, 10);
      if (!this.eigeneSymbole.has(name)) this.eigeneSymbole.set(name, innerGen);
    }
    var a = svg.attrs;
    ['viewbox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'].forEach(function (k) { if (!hat(a, k)) throw new Error("KeyError: '" + k + "'"); });
    /* SEC-04: Werte der Wurzel als Attributwert maskiert (ein «"» bricht nicht aus); SONST-02 (#8): das ganze Symbol durch die gemeinsame
       Positivliste (LW.svgBereinige, 00-kern.js), damit auch an Kindelementen keine Ereignisse und keine fremden Adressen bleiben. */
    var w = function (k) { return String(a[k]).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var roh = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + w('viewbox') + '" fill="' + w('fill') + '" stroke="' + w('stroke') + '" stroke-width="' + w('stroke-width') +
      '" stroke-linecap="' + w('stroke-linecap') + '" stroke-linejoin="' + w('stroke-linejoin') + '">' + innerGen + '</svg>';
    var sauber = LW.svgBereinige(roh);
    if (sauber === null) throw V('Symbol ist kein gültiges SVG: ' + innerGen.slice(0, 60));
    var datei = sauber + '\n';
    return { quelle: 'dossier', name: name, asset: this.assets.add(utf8(datei)) };
  };

  /* ================= text.py: Textläufe ================= */
  var WEISS = /[ \t\n\r\f]+/g;
  var WB_V = '(?<![\\p{L}\\p{N}_])', WB_N = '(?![\\p{L}\\p{N}_])';
  var NENNUNG = new RegExp(WB_V + '([AWL])([0-9]+)' + WB_N, 'gu');
  var ORDNUNG = new RegExp('(?<![0-9.])([0-9]+)\\.(?= Arbeitsauftrag' + WB_N + ')', 'gu');

  function textStr(s) { return { absaetze: [{ laeufe: s ? [{ text: s }] : [] }] }; }
  function gleich(a, b) { return hat(a, 'text') && hat(b, 'text') && eq(a.marken, b.marken) && eq(a.vorlage, b.vorlage); }
  function bildSymbol(nd, k) {
    nurAttrs(nd, ['class', 'src', 'alt']);
    if (nd.cls[0] !== 'sym' || nd.cls.length < 1) throw V("Inline-Bild <img class='" + nd.cls.join(' ') + "'> ist kein Symbolbild");
    if (nd.attrs.alt) throw V("Symbolbild mit Alternativtext «" + nd.attrs.alt + "»");
    var asset = k.assets.add(bildAusSrc(nd.attrs.src || ''));
    if (!/\.svg$/.test(asset)) throw V('Symbolbild ist kein SVG (' + asset + ')');
    return { symbol: { quelle: 'dossier', name: 'sym-' + asset.slice(7, 19), asset: asset }, klasse: nd.cls.slice(1).join(' ') };
  }
  function laeufe(nodes, k, marken, vorlage) {
    var out = [];
    function add(l) { if (out.length && gleich(out[out.length - 1], l)) out[out.length - 1].text += l.text; else out.push(l); }
    function textlauf(s) {
      var l = { text: s };
      if (marken && Object.keys(marken).length) l.marken = Object.assign({}, marken);
      if (vorlage) l.vorlage = vorlage;
      return l;
    }
    function ein(ls) { ls.forEach(function (l) { if (hat(l, 'text')) add(l); else out.push(l); }); }
    nodes.forEach(function (nd) {
      if (nd.tag === '#text') {
        var s = nd.text.replace(WEISS, ' ');
        if (s) add(textlauf(s));
      } else if (nd.tag === 'b' || nd.tag === 'strong') {
        nurAttrs(nd, []);
        var fett = Object.assign({}, marken || {}, { fett: true });
        if (nd.tag === 'b' && k.bIstBlock) fett.block = true;
        ein(laeufe(nd.children, k, fett, vorlage));
      } else if (nd.tag === 'small') {
        nurAttrs(nd, []);
        ein(laeufe(nd.children, k, marken, 'klein'));
      } else if (nd.tag === 'br') {
        nurAttrs(nd, []);
        add(textlauf('\n'));
      } else if (nd.tag === 'a' && eq(nd.cls, ['pl'])) {
        nurAttrs(nd, ['class', 'href']);
        var ziel = lstripHash(nd.attrs.href), t = nd.alltext(), m = /^(\d+)(?:–(\d+))?$/.exec(t);
        if (!m) throw V('Seitenverweis mit Text «' + t + '»');
        if (parseInt(m[1], 10) !== k.nummern[ziel]) throw V('Verweis auf ' + ziel + ' zeigt ' + m[1] + ', die Seite hat ' + (k.nummern[ziel] === undefined ? 'None' : k.nummern[ziel]));
        var verweis = { seite: k.seiteId(ziel) };
        if (m[2]) {
          var nr = parseInt(m[2], 10);
          if (!(nr >= 1 && nr <= k.reihenfolge.length)) throw V('Seitenbereich bis ' + nr + ': Seite gibt es nicht');
          verweis.bis = 'p_' + k.reihenfolge[nr - 1];
        }
        out.push({ verweis: verweis });
      } else if (nd.tag === 'svg') {
        out.push({ symbol: k.symbol(nd) });
      } else if (nd.tag === 'img' && nd.cls[0] === 'sym') {
        out.push(bildSymbol(nd, k));
      } else throw V("Inline-Element <" + nd.tag + " class='" + nd.cls.join(' ') + "'> hat keinen Lauf-Typ");
    });
    return out;
  }
  function text(nodes, k) {
    if (nodes instanceof Node) nodes = nodes.children;
    return { absaetze: [{ laeufe: laeufe(nodes, k) }] };
  }
  function nummerLauf(lauf, ziel, form) {
    var n = { nummer: { form: form } };
    if (ziel) n.nummer = { seite: ziel, form: form };
    if (lauf.marken && Object.keys(lauf.marken).length) n.marken = Object.assign({}, lauf.marken);
    return n;
  }
  function teileLauf(ls, i, von, bis, neu) {
    var lauf = ls[i], vorher = lauf.text.slice(0, von), nachher = lauf.text.slice(bis), ersatz = [];
    if (vorher) ersatz.push(Object.assign({}, lauf, { text: vorher }));
    ersatz.push(neu);
    if (nachher) ersatz.push(Object.assign({}, lauf, { text: nachher }));
    ls.splice.apply(ls, [i, 1].concat(ersatz));
  }
  function nennungZuNummer(ls, bisIndex, zielAlt, eigeneAlt, k, ort, nurOrdnung) {
    var gedruckt = k.gedruckt[zielAlt], i = bisIndex - 1;
    while (i >= 0 && hat(ls[i], 'text')) {
      if (ls[i].marken && hat(ls[i].marken, 'groesse')) return false;
      var s = ls[i].text, re = nurOrdnung ? ORDNUNG : NENNUNG, ms = [], m;
      re.lastIndex = 0;
      while ((m = re.exec(s))) ms.push(m);
      if (ms.length) {
        m = ms[ms.length - 1];
        var genannt = !nurOrdnung ? m[0] : null;
        var passtZiel = gedruckt !== undefined && (!nurOrdnung ? genannt === gedruckt : (gedruckt.slice(1) === m[1] && gedruckt.charAt(0) === 'A'));
        if (!passtZiel) {
          k.nennungenText.push({ ort: ort, text: m[0], ziel: 'p_' + zielAlt, gedruckt_am_ziel: gedruckt === undefined ? null : gedruckt });
          return false;
        }
        var ziel = zielAlt === eigeneAlt ? null : 'p_' + zielAlt, form = nurOrdnung ? 'ordnung' : 'kuerzel';
        teileLauf(ls, i, m.index, m.index + m[0].length, nummerLauf(ls[i], ziel, form));
        k.nennungenUmgewandelt.push({ ort: ort, text: m[0], ziel: 'p_' + zielAlt });
        return true;
      }
      i--;
    }
    return false;
  }
  function nummernBeiVerweisen(t, eigeneAlt, k, ort) {
    t.absaetze.forEach(function (absatz) {
      var ls = absatz.laeufe, i = 0;
      while (i < ls.length) {
        if (hat(ls[i], 'verweis')) {
          var vorher = ls.length;
          nennungZuNummer(ls, i, ls[i].verweis.seite.slice(2), eigeneAlt, k, ort);
          i += ls.length - vorher;
        }
        i++;
      }
    });
    return t;
  }
  function nummerAmEnde(t, zielAlt, eigeneAlt, k, ort, ordnung) {
    var ls = t.absaetze.length ? t.absaetze[0].laeufe : [];
    nennungZuNummer(ls, ls.length, zielAlt, eigeneAlt, k, ort, !!ordnung);
    return t;
  }
  function texteIn(w, out) {
    out = out || [];
    if (Array.isArray(w)) w.forEach(function (v) { texteIn(v, out); });
    else if (w && typeof w === 'object') {
      if (hat(w, 'absaetze')) out.push(w);
      else Object.keys(w).forEach(function (key) { texteIn(w[key], out); });
    }
    return out;
  }
  function nummernBeiVerweisenImBlock(b, pid, k, ort) {
    if (b.art === 'html_legacy') return;
    texteIn(b.props).forEach(function (t) { nummernBeiVerweisen(t, pid, k, ort); });
  }
  function klartext(t) { var s = ''; (t.absaetze || []).forEach(function (a) { (a.laeufe || []).forEach(function (l) { s += l.text || ''; }); }); return s; }

  /* ================= legacy.py: starre Bausteine (html_legacy), Sicherheitssperre ================= */
  var GEFAEHRLICHE_TAGS = ['script', 'iframe', 'object', 'embed', 'foreignobject', 'link', 'base', 'meta', 'form'];
  var ADRESS_ATTRIBUTE = ['src', 'srcset', 'poster', 'data', 'action', 'formaction', 'background', 'xlink:href', 'ping'];
  var SCHEMA_ATTRIBUTE = ['href', 'xlink:href', 'src', 'srcset', 'action', 'formaction', 'data', 'poster', 'background', 'ping', 'cite', 'longdesc', 'codebase', 'manifest', 'lowsrc', 'dynsrc'];
  var ANIMATION_WERTE = ['values', 'to', 'from', 'by'];
  var TEXT_ATTRIBUTE = ['alt', 'title', 'label', 'placeholder', 'summary', 'aria-label', 'aria-description', 'content'];
  var FREMD = /^[a-z][a-z0-9+.\-]*:|^\/\//i;
  var FREMDE_BILDFORMATE = ['bmp', 'x-ms-bmp', 'tiff', 'x-icon', 'vnd.microsoft.icon', 'heic', 'heif', 'avif'];
  function ohneSteuer(w) { return w.replace(/[\x00-\x20]/g, ''); }
  function fremd(w) { var s = ohneSteuer(w); return FREMD.test(s) && s.toLowerCase().indexOf('data:') !== 0; }
  function schemaProblem(wert) {
    var w = ohneSteuer(wert).toLowerCase();
    if (w.indexOf('javascript:') === 0 || w.indexOf('vbscript:') === 0) return w.split(':')[0] + ':-Adresse';
    if (w.indexOf('data:') === 0 && !DATA_BILD.test(w)) {
      var art = /^data:image\/([\w.+-]+)/.exec(w);
      if (art && FREMDE_BILDFORMATE.indexOf(art[1]) >= 0) return 'Bildformat ' + art[1].toUpperCase() + ' wird nicht unterstützt (erlaubt: JPEG, PNG, GIF, WebP, SVG)';
      return 'data:-Adresse, die kein Bild ist';
    }
    return null;
  }
  function pruefeSicher(nd) {
    nd.iter().forEach(function (x) {
      if (x.tag === '#text') return;
      if (GEFAEHRLICHE_TAGS.indexOf(x.tag) >= 0) throw V('Sicherheit: <' + x.tag + '> in <' + nd.name() + '> wird nicht übernommen');
      if (x.tag === 'style' && cssBefund(x.alltext(), false) !== null) throw V('Sicherheit: <style> mit fremder Adresse, @import oder Ähnlichem in <' + nd.name() + '>');
      Object.keys(x.attrs).forEach(function (name) {
        var wert = x.attrs[name] || '';
        var letzter = name.split(':').pop();
        if (letzter.indexOf('on') === 0) throw V('Sicherheit: Ereignis-Attribut ' + name + ' an <' + x.tag + '> in <' + nd.name() + '>');
        if (SCHEMA_ATTRIBUTE.indexOf(name) >= 0 || ((x.tag === 'animate' || x.tag === 'set') && ANIMATION_WERTE.indexOf(name) >= 0)) {
          (ANIMATION_WERTE.indexOf(name) >= 0 ? wert.split(';') : [wert]).forEach(function (teil) {
            var problem = schemaProblem(teil);
            if (problem && problem.indexOf('Bildformat') === 0) throw new BildFehler(problem, teil);
            if (problem) throw V('Sicherheit: ' + problem + ' in ' + name + ' an <' + x.tag + '> in <' + nd.name() + '>');
          });
        }
        if ((x.tag === 'animate' || x.tag === 'set') && ['href', 'xlink:href'].indexOf(ohneSteuer(x.attrs.attributename || '').toLowerCase()) >= 0)
          throw V('Sicherheit: <' + x.tag + '> verändert eine Adresse (attributeName=' + x.attrs.attributename + ') in <' + nd.name() + '>');
        if (['action', 'formaction', 'ping'].indexOf(name) >= 0 && ['', '#'].indexOf(ohneSteuer(wert)) < 0)
          throw V('Sicherheit: ' + name + ' an <' + x.tag + '> in <' + nd.name() + '> (Formulare und Ping-Adressen gehören nicht ins Dossier)');
        if (ADRESS_ATTRIBUTE.indexOf(name) >= 0 && fremd(wert)) throw V('Sicherheit: fremde Adresse in ' + name + ' an <' + x.tag + '> in <' + nd.name() + '>');
        if (name === 'href' && x.tag !== 'a' && fremd(wert)) throw V('Sicherheit: fremde Adresse in href an <' + x.tag + '> in <' + nd.name() + '>');
        if (TEXT_ATTRIBUTE.indexOf(name) < 0 && name.indexOf('aria-') !== 0 && (name === 'style' || wert.toLowerCase().indexOf('url') >= 0 || wert.indexOf('\\') >= 0)) {
          var grund = cssBefund(wert, false);
          if (grund) throw V('Sicherheit: ' + pyStr(grund) + ' im Attribut ' + name + ' von <' + x.tag + '> in <' + nd.name() + '> (erlaubt ist nur url(#…) im selben Dokument)');
        }
      });
    });
  }
  var STEUER = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
  var R_NAME = '[^ \\t\\n\\r"\'<>/=]+';
  var R_WERT = '(?:"[^"<>]*"|\'[^\'<>]*\'|[^ \\t\\n\\r"\'<>=`]+)';
  var R_START = new RegExp('<([A-Za-z][A-Za-z0-9:._-]*)((?:[ \\t\\n\\r]+' + R_NAME + '(?:[ \\t\\n\\r]*=[ \\t\\n\\r]*' + R_WERT + ')?)*)[ \\t\\n\\r]*/?>', 'y');
  var R_ATTR = new RegExp('(' + R_NAME + ')(?:[ \\t\\n\\r]*=[ \\t\\n\\r]*(' + R_WERT + '))?', 'g');
  var R_ENDE = /<\/[A-Za-z][A-Za-z0-9:._-]*[ \t\n\r]*>/y;
  function pruefeRoh(roh, quelle, ab, pid) {
    function fehler(i, was) {
      var pos = ab + i, zeile = quelle.slice(0, pos).split('\n').length, spalte = pos - (quelle.lastIndexOf('\n', pos - 1) + 1) + 1;
      return V('Sicherheit (Seite ' + pid + ', Zeile ' + zeile + ', Spalte ' + spalte + '): ' + was + '; der Quelltext wird nicht übernommen');
    }
    var m = STEUER.exec(roh);
    if (m) throw fehler(m.index, 'Steuerzeichen U+' + ('0000' + m[0].charCodeAt(0).toString(16).toUpperCase()).slice(-4) + ' im Quelltext');
    var i = 0;
    for (;;) {
      i = roh.indexOf('<', i);
      if (i < 0) return;
      var nxt = roh.charAt(i + 1);
      if (nxt === '!' || nxt === '?') throw fehler(i, '«<' + nxt + '» (Kommentar, CDATA, Doctype oder Anweisung) kann ein Browser anders lesen');
      if (nxt === '/') {
        R_ENDE.lastIndex = i; var me = R_ENDE.exec(roh);
        if (!me) throw fehler(i, 'Endtag in unklarer Form');
        i = i + me[0].length;
      } else if (/[A-Za-z]/.test(nxt)) {
        R_START.lastIndex = i; var ms = R_START.exec(roh);
        if (!ms) throw fehler(i, 'Start-Tag «' + roh.slice(i, i + 40) + '» nicht in der eindeutigen Form (Trenner «/», Anführung, «<» oder «>» im Wert)');
        if (GEFAEHRLICHE_TAGS.indexOf(ms[1].toLowerCase()) >= 0) throw fehler(i, '<' + ms[1] + '> wird nicht übernommen');
        R_ATTR.lastIndex = 0; var a;
        while ((a = R_ATTR.exec(ms[2]))) { if (a[1].toLowerCase().split(':').pop().indexOf('on') === 0) throw fehler(i, 'Ereignis-Attribut ' + a[1]); }
        i = i + ms[0].length;
      } else i++;
    }
  }
  function gruppe(k, radio) {
    if (!k.auswahlGruppen) k.auswahlGruppen = new Map();
    var name = radio.attrs.name, key = name ? 'name:' + name : 'start:' + radio.start;
    if (!k.auswahlGruppen.has(key)) k.auswahlGruppen.set(key, 'g_' + (k.auswahlGruppen.size + 1));
    return k.auswahlGruppen.get(key);
  }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function legacy(seite, nd) {
    var k = seite.k;
    if (nd.start == null || nd.ende == null) throw V('Quelltext von <' + nd.name() + '> nicht abgrenzbar');
    if (k.duldsam) { pruefeSicher(nd); pruefeRoh(k.quelle.slice(nd.start, nd.ende), k.quelle, nd.start, seite.pid); }
    var bid = seite.bid('legacy'), felder = [], aend = [];
    nd.iter().forEach(function (x) {
      var typ = (x.attrs.type || '').toLowerCase(), fid;
      if (x.tag === 'textarea' || (x.tag === 'input' && typ === 'checkbox')) {
        fid = 'f_' + (felder.length + 1);
        felder.push({ id: fid, typ: x.tag === 'textarea' ? 'text' : 'kaestchen' });
        var pos = x.start + 1 + x.tag.length; aend.push([pos, pos, ' data-feld-id="' + fid + '"']);
      } else if (x.tag === 'input' && typ === 'radio') {
        fid = 'f_' + (felder.length + 1);
        var g = gruppe(k, x);
        felder.push({ id: fid, typ: 'auswahl', gruppe: g });
        var pos2 = x.start + 1 + x.tag.length; aend.push([pos2, pos2, ' data-feld-id="' + fid + '" data-gruppe="' + g + '"']);
      }
      if (x.tag === 'a' && (x.attrs.href || '').indexOf('#') === 0) {
        var alt = x.attrs.href.slice(1);
        if (alt in k.nummern) {
          var tagtext = k.quelle.slice(x.start, x.startEnde), m = new RegExp('\\bhref="#' + escRe(alt) + '"').exec(tagtext);
          if (!m) throw V('href nicht in der erwarteten Form');
          aend.push([x.start + m.index, x.start + m.index + m[0].length, 'href="#p_' + alt + '"']);
        }
      }
      if (x.tag === 'img' && (x.attrs.src || '').indexOf('data:') === 0) {
        var asset = k.assets.add(bildAusSrc(x.attrs.src)), tt = k.quelle.slice(x.start, x.startEnde), m2 = /\bsrc="data:[^"]*"/.exec(tt);
        if (!m2) throw V('Bild-src nicht in der erwarteten Form');
        aend.push([x.start + m2.index, x.start + m2.index + m2[0].length, 'data-asset="' + asset + '"']);
      }
    });
    var jeElement = new Map();
    (k.legacyStile.get(nd) || []).forEach(function (p) { if (!jeElement.has(p[0])) jeElement.set(p[0], []); jeElement.get(p[0]).push(p[1]); });
    jeElement.forEach(function (stile, x) {
      var stil = stile.join(';'), tagtext = k.quelle.slice(x.start, x.startEnde), m = /\bstyle="([^"]*)"/.exec(tagtext);
      if (m) {
        var alt = m[1].replace(/;+$/, '');
        aend.push([x.start + m.index, x.start + m.index + m[0].length, alt ? 'style="' + alt + ';' + stil + '"' : 'style="' + stil + '"']);
      } else { var pos = x.start + 1 + x.tag.length; aend.push([pos, pos, ' style="' + stil + '"']); }
    });
    var roh = k.quelle.slice(nd.start, nd.ende);
    aend.map(function (a, i) { return [a, i]; }).sort(function (p, q) { return q[0][0] - p[0][0] || p[1] - q[1]; }).forEach(function (p) {
      var a = p[0]; roh = roh.slice(0, a[0] - nd.start) + a[2] + roh.slice(a[1] - nd.start);
    });
    var b = { id: bid, art: 'html_legacy', props: { html: roh } };
    if (felder.length) b.felder = felder;
    b.herkunft_klasse = nd.name();
    return b;
  }

  /* ================= verweise.py: a.pl im starren HTML markieren (data-seite) ================= */
  var V_ATTR = '[^\\s"\'<>/=]+(?:\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s"\'>]+))?';
  var V_SKIP = '<!--[\\s\\S]*?-->|<script\\b[\\s\\S]*?<\\/script\\s*>|<style\\b[\\s\\S]*?</style\\s*>';
  var V_TAG = '<a(?=[\\s/>])(?:\\s+|/)*(?:' + V_ATTR + '(?:\\s+|/)*)*>';
  var V_ATTR_RE = /(?<name>[^\s"'<>\/=]+)(?:(?<eq>\s*=\s*)(?<val>"[^"]*"|'[^']*'|[^\s"'>]+))?/g;
  var V_BEREICH = /\s*(\d+)(\s*[\u2013-]\s*)(\d+)\s*<\/a\s*>/iy;
  var V_ZEILE = /(?<vor>(?:(?!<\/a\s*>)[\s\S])*?)<b(?<battr>\s*)>\s*\d+\s*<\/b>(?<nach>\s*<\/a\s*>)/iy;
  function markiere(html, seitenIds, nummern) {
    var fremdZiele = [], vonNummer = {};
    if (nummern) Object.keys(nummern).forEach(function (s) { var n = nummern[s]; (vonNummer[n] = vonNummer[n] || []).push(s); });
    var token = new RegExp('(?<skip>' + V_SKIP + ')|(?<tag>' + V_TAG + ')', 'gi'), aus = [], pos = 0, m;
    function zeile(mm, tag, ziel) {
      V_ZEILE.lastIndex = mm.index + mm[0].length;
      var z = V_ZEILE.exec(html);
      if (!z) return [tag, mm.index + mm[0].length];
      var ende = mm.index + mm[0].length, b0 = ende + z.groups.vor.length, stelle = b0 + 2;   // b0 = Anfang von «<b», stelle = Anfang der Attribute
      return [tag + html.slice(ende, b0) + '<b data-seitenzahl-von="p_' + ziel + '"' + html.slice(stelle, z.index + z[0].length), z.index + z[0].length];
    }
    function ersetze(mm) {
      if (mm.groups.skip !== undefined) return [mm[0], mm.index + mm[0].length];
      var tag = mm.groups.tag, ende = mm.index + mm[0].length, klassen = [], href = null, a;
      V_ATTR_RE.lastIndex = 2;
      while ((a = V_ATTR_RE.exec(tag))) {
        var name = a.groups.name.toLowerCase(), wert = a.groups.val;
        if (wert === undefined) continue;
        var roh = '"\''.indexOf(wert.charAt(0)) >= 0 ? wert.slice(1, -1) : wert;
        if (name === 'class') klassen = roh.split(/\s+/).filter(Boolean);
        else if (name === 'href' && href === null) href = [a, roh];
      }
      if (href === null || href[1].charAt(0) !== '#') return [tag, ende];
      var ziel = href[1].slice(1);
      if (klassen.indexOf('pl') < 0) {
        if (nummern && klassen.indexOf('tr') >= 0 && seitenIds.has(ziel)) return zeile(mm, tag, ziel);
        return [tag, ende];
      }
      if (!seitenIds.has(ziel)) { fremdZiele.push(ziel); return [tag, ende]; }
      var at = href[0], q = '"\''.indexOf(at.groups.val.charAt(0)) >= 0 ? at.groups.val.charAt(0) : '"';
      var neu = 'data-seite' + at.groups.eq + q + 'p_' + ziel + q, zusatz = '';
      if (nummern) {
        V_BEREICH.lastIndex = ende; var b = V_BEREICH.exec(html);
        if (b && nummern[ziel] === parseInt(b[1], 10)) {
          var enden = vonNummer[parseInt(b[3], 10)] || [];
          if (enden.length === 1) zusatz = ' data-bis=' + q + 'p_' + enden[0] + q;
        }
      }
      return [tag.slice(0, at.index) + neu + zusatz + tag.slice(at.index + at[0].length), ende];
    }
    while ((m = token.exec(html))) {
      if (m.index < pos) continue;
      aus.push(html.slice(pos, m.index));
      var r = ersetze(m);
      aus.push(r[0]); pos = r[1];
    }
    aus.push(html.slice(pos));
    return [aus.join(''), fremdZiele];
  }

  /* ================= rahmen_ls205.py: Daumenregister, Fussleiste, Inhaltsverzeichnis (Form von LS 2.05) ================= */
  var ZONEN_IDS = ['z_start', 'z_teil1', 'z_teil2', 'z_wissen', 'z_nach', 'z_loesungen'];
  var ZONEN_TITEL = ['Start', 'Teil 1', 'Teil 2', 'Wissen+', 'Nachschlagen', 'Lösungen'];
  var JETZT = { 'Sie sind hier': 'hier', 'Wissen dazu': 'wissen', 'Überblick': 'ueberblick' };
  function pyInt(s) { s = trim(s); if (!/^[+-]?\d+$/.test(s)) throw new Error("ValueError: invalid literal for int(): '" + s + "'"); return parseInt(s, 10); }
  function zonenIds(titel) { return eq(titel, ZONEN_TITEL) ? ZONEN_IDS.slice() : titel.map(function (_, i) { return 'z_' + i; }); }
  function ersterMit(nd, kl) { var l = nd.elems().filter(function (c) { return eq(c.cls, [kl]); }); return l.length ? l[0] : null; }

  function liesRahmen(sections, k) {
    var titel = null, zoneVon = {}, tabs = {}, stationen = {}, fuss = {}, rahmen = {}, namenQuelle = {};
    sections.forEach(function (s) {
      var pid = s.attrs.id, th = ersterMit(s, 'thumbs'), f2 = ersterMit(s, 'faden2');
      if (th === null && f2 === null) { zoneVon[pid] = null; return; }
      if (th === null || f2 === null) throw V('Seite ' + pid + ': Daumenregister und Fussleiste nur halb vorhanden');
      var links = th.elems();
      links.forEach(function (a, i) {
        if (a.tag !== 'a' || a.cls.some(function (c) { return c !== 'on' && c !== 'k' + i; })) throw V('Seite ' + pid + ': Reiter ' + i + ' hat die Form ' + a.name());
      });
      if (titel === null) {
        titel = links.map(nurText);
        if (titel.length !== ZONEN_IDS.length) throw V(titel.length + ' Reiter, erwartet ' + ZONEN_IDS.length);
      } else if (!eq(links.map(nurText), titel)) throw V('Seite ' + pid + ': Reiter-Titel weichen ab');
      var on = []; links.forEach(function (a, i) { if (a.cls.indexOf('on') >= 0) on.push(i); });
      if (on.length !== 1) throw V('Seite ' + pid + ': nicht genau ein aktiver Reiter');
      var zid = ZONEN_IDS[on[0]]; zoneVon[pid] = zid;
      var rc = erwarte(f2, ['div.row', 'div.cap2']), row = rc[0], cap2 = rc[1];
      var rt = erwarte(row, ['div.tabs', 'div.track2', 'div.pnr2']), tabsdiv = rt[0], track = rt[1], pnr = rt[2];
      erwarte(tabsdiv, kinder(tabsdiv).map(function () { return 'div.tab'; })).forEach(function (tab) {
        var bs = erwarte(tab, ['b', 'small']), name = nurText(bs[0]).replace(/✓ /g, '');
        var ix = titel.indexOf(name); if (ix < 0) throw new Error('ValueError: ' + name + ' is not in list');
        tabs[ZONEN_IDS[ix]] = { datum: textStr(nurText(bs[1])) };
      });
      var info = {};
      if (track.cls.indexOf('zone') >= 0) {
        var t3 = erwarte(track, ['svg', 'b', 'span']);
        fuss[zid] = { symbol: k.symbol(t3[0]), titel: text(t3[1], k), text: text(t3[2], k) };
      } else {
        if (!stationen[zid]) stationen[zid] = [];
        var liste = stationen[zid];
        erwarte(track, kinder(track).map(function () { return 'div.sn'; })).forEach(function (sn, j) {
          var dn = erwarte(sn, ['span.d', 'span.nm', 'span.pg']), nm = dn[1], pg = dn[2];
          if (liste.length <= j) { liste.push({ name: text(nm, k) }); namenQuelle[zid + '|' + j] = pid; }
          else if (!eq(text(nm, k), liste[j].name)) throw V('Seite ' + pid + ': Stationsname ' + j + ' weicht ab');
          if (sn.cls.indexOf('br') >= 0) liste[j].bruecke = true;
          var a = pg.elems().filter(function (x) { return x.tag === 'a'; });
          if (a.length) {
            var ziel = k.seiteId(lstripHash(a[0].attrs.href));
            if (hat(liste[j], 'seite') && liste[j].seite !== ziel) throw V('Station ' + j + ' zeigt auf verschiedene Seiten');
            liste[j].seite = ziel;
          }
          if (sn.cls.indexOf('now') >= 0) {
            info.station = j;
            var jt = nurText(pg); if (!hat(JETZT, jt)) throw new Error("KeyError: '" + jt + "'");
            info.jetzt = JETZT[jt];
          }
        });
      }
      var caps = erwarte(cap2, ['span'].concat(kinder(cap2).length === 2 ? ['span.nx'] : []));
      var wo = kinder(caps[0]);
      if (wo.length) {
        if (nurText(wo[0]) !== 'Sie sind hier: ' || wo[1].tag !== 'b' || wo.length !== 2) throw V('Seite ' + pid + ': «Sie sind hier» in unerwarteter Form');
        info.wo = pid in k.gedruckt ? nummerAmEnde(text(wo[1], k), pid, pid, k, pid + '/rahmen/wo') : text(wo[1], k);
      }
      if (caps.length === 2) {
        var kk = kinder(caps[1]), t0 = kk[0], b = kk[1], rest = kk.slice(2);
        if (nurText(t0) !== 'als Nächstes: ' || b.tag !== 'b') throw V('Seite ' + pid + ': «als Nächstes» in unerwarteter Form');
        var weiter = { text: text(b, k) }, a2 = rest.filter(function (x) { return x.tag === 'a'; });
        if (a2.length) {
          var zielAlt = lstripHash(a2[0].attrs.href);
          weiter.seite = k.seiteId(zielAlt);
          if (pyInt(nurText(a2[0])) !== k.nummern[zielAlt]) throw V('Seite ' + pid + ': Seitenzahl bei «als Nächstes» stimmt nicht');
          nummerAmEnde(weiter.text, zielAlt, pid, k, pid + '/rahmen/weiter');
        }
        info.weiter = weiter;
      }
      if (pyInt(nurText(pnr)) !== k.nummern[pid]) throw V('Seitennummer von ' + pid + ' weicht ab');
      rahmen[pid] = info;
    });
    if (titel === null) throw new KeineSeiten(KEIN_DOSSIER);
    var zonen = [];
    ZONEN_IDS.forEach(function (zid, i) {
      var z = { id: zid, titel: titel[i] };
      if (hat(tabs, zid)) {
        (stationen[zid] || []).forEach(function (st, j) { if (hat(st, 'seite')) nummerAmEnde(st.name, st.seite.slice(2), namenQuelle[zid + '|' + j], k, zid + '/station/' + j); });
        z.teil = { datum: tabs[zid].datum, stationen: stationen[zid] || [] };
      }
      if (hat(fuss, zid)) z.fuss = fuss[zid];
      zonen.push(z);
    });
    return [zonen, zoneVon, rahmen];
  }
  function liesToc(tocSection, k) {
    var out = {};
    tocSection.iter().forEach(function (nd) {
      if (nd.tag === 'div' && nd.cls.indexOf('tr') >= 0) {
        var t3 = erwarte(nd, ['span', 'i', 'b']), sp = t3[0], i_ = t3[1], b = t3[2];
        if (kinder(i_).length) throw V('Punktlinie im Inhaltsverzeichnis ist nicht leer');
        var a = erwarte(b, ['a.pl'])[0], ziel = lstripHash(a.attrs.href);
        if (pyInt(nurText(a)) !== k.nummern[ziel]) throw V('Inhaltsverzeichnis: Seitenzahl zu ' + ziel + ' stimmt nicht');
        var titel = text(sp, k);
        nummerAmEnde(titel, ziel, ziel, k, 'toc/' + ziel);
        nummerAmEnde(titel, ziel, ziel, k, 'toc/' + ziel, true);
        var ebene = parseInt(nd.cls.filter(function (c) { return /^l\d$/.test(c); })[0].slice(1), 10);
        if (hat(out, ziel)) throw V('Inhaltsverzeichnis nennt ' + ziel + ' doppelt');
        out[ziel] = { titel: titel, ebene: ebene };
      }
    });
    return out;
  }

  /* ================= rahmen_frei.py: freier Rahmen (HTML je Seite) ================= */
  function frameAusgabe(nd, k) {
    if (nd.tag === '#text') return escapeHtml(nd.text, false);
    if (nd.tag === 'div' && nd.cls.indexOf('pnr2') >= 0) return '<div class="pnr2" data-seitenzahl></div>';
    var attrs = '';
    Object.keys(nd.attrs).forEach(function (name) {
      var wert = nd.attrs[name];
      if (nd.tag === 'a' && name === 'href' && wert && wert.charAt(0) === '#' && (wert.slice(1) in k.nummern)) { name = 'data-seite'; wert = 'p_' + wert.slice(1); }
      attrs += wert != null ? ' ' + name + '="' + escapeHtml(wert, true) + '"' : ' ' + name;
    });
    if (VOID[nd.tag]) return '<' + nd.tag + attrs + '>';
    return '<' + nd.tag + attrs + '>' + nd.children.map(function (c) { return frameAusgabe(c, k); }).join('') + '</' + nd.tag + '>';
  }
  function halb(pid) { return V('Seite ' + pid + ': Daumenregister und Fussleiste nur halb vorhanden'); }
  function uebernimm(section, k) {
    var th = ersterMit(section, 'thumbs'), f2 = ersterMit(section, 'faden2');
    if (th === null || f2 === null) throw halb(section.attrs.id || '?');
    return { art: 'frei', register: frameAusgabe(th, k), fuss: frameAusgabe(f2, k) };
  }
  function liesFrei(sections, k) {
    var titel = null, zoneVon = {}, rahmen = {}, onJeSeite = {};
    sections.forEach(function (s) {
      var pid = s.attrs.id, th = ersterMit(s, 'thumbs'), f2 = ersterMit(s, 'faden2');
      if (th === null && f2 === null) { zoneVon[pid] = null; return; }
      if (th === null || f2 === null) throw halb(pid);
      var links = th.elems(), gelesen = links.map(function (a) { return trim(a.alltext()); });
      if (titel === null) titel = gelesen; else if (!eq(gelesen, titel)) throw V('Seite ' + pid + ': Reiter-Titel weichen ab');
      var on = []; links.forEach(function (a, i) { if (a.cls.indexOf('on') >= 0) on.push(i); });
      if (on.length > 1) throw V('Seite ' + pid + ': mehr als ein aktiver Reiter');
      onJeSeite[pid] = on.length ? on[0] : null;
      rahmen[pid] = uebernimm(s, k);
    });
    if (titel === null) throw new KeineSeiten(KEIN_DOSSIER);
    var ids = zonenIds(titel);
    Object.keys(onJeSeite).forEach(function (pid) { var i = onJeSeite[pid]; zoneVon[pid] = i !== null ? ids[i] : null; });
    var zv = {}; sections.forEach(function (s) { zv[s.attrs.id] = zoneVon[s.attrs.id]; });
    return [ids.map(function (z, i) { return { id: z, titel: titel[i] }; }), zv, rahmen];
  }
  function liesRahmenOderFrei(sections, k) {
    sections.forEach(function (s) { var th = ersterMit(s, 'thumbs'), f2 = ersterMit(s, 'faden2'); if ((th === null) !== (f2 === null)) throw halb(s.attrs.id); });
    var merk = [new Map(k.assets.dateien), k.nennungenUmgewandelt.slice(), k.nennungenText.slice()], r;
    try {
      r = liesRahmen(sections, k);
      k.rahmenArt = 'ls205'; k.rahmenGrund = null;
    } catch (e) {
      if (e instanceof KeineSeiten) throw e;
      k.assets.dateien = merk[0]; k.nennungenUmgewandelt = merk[1]; k.nennungenText = merk[2];
      r = liesFrei(sections, k);
      k.rahmenArt = 'frei';
      var t = String(e.message).replace(/\s+/g, ' ').trim();
      k.rahmenGrund = 'Seitenrahmen weicht von LS 2.05 ab (' + (e instanceof Verlust ? t : e.name + ': ' + t) + '): Rahmen je Seite unverändert übernommen';
    }
    k.zonenIds = r[0].map(function (z) { return z.id; });
    return r;
  }

  /* ================= seiten.py: Seiten, Seitenregeln, Kernparser ================= */
  var VORLAGEN = {
    'Titelseite': 'titelseite', 'Landkarte · Advance Organizer': 'landkarte', 'Inhaltsverzeichnis': 'inhaltsverzeichnis', 'Kapitel 1': 'kapitel',
    'Teil 1 · Auftakt': 'auftakt', 'Teil 2 · Auftakt': 'auftakt', 'Praxissituation': 'praxissituation', 'Wegweiser': 'wegweiser', 'Einstieg': 'auftrag',
    'Auftrag': 'auftrag', 'Wissen': 'wissen', 'Weiterführendes Wissen': 'wissen', 'Ergebnissicherung': 'ergebnissicherung', 'Lerncheck': 'lerncheck',
    'Nachschlagen': 'nachschlagen', 'Zusammenfassung': 'zusammenfassung', 'Glossar': 'glossar', 'Literatur und Quellen': 'literatur', 'Lösung · Anhang': 'loesung'
  };
  var ZAEHLT = { 'Auftrag': 'auftrag', 'Wissen': 'wissen', 'Weiterführendes Wissen': 'wissen', 'Lösung · Anhang': 'loesung' };
  var ZAEHLT_ABGELEITET = ['Auftrag', 'Wissen'];
  var REGELN_WERTE = {
    'steps|.steps li|margin-bottom': 'schrittabstand_mm', 'ticktable|table.tick|margin-bottom': 'abstand_mm.nach', 'table|table.fill|margin-bottom': 'abstand_mm.nach',
    'table|.fill.f3 td|height': 'zeilenhoehe_mm', 'table|.fill.f4 td|height': 'zeilenhoehe_mm', 'goto|.goto|margin-top': 'abstand_mm.vor',
    'end|.cbl|margin-bottom': 'eintragabstand_mm', 'end|.end>div|padding': 'innen_mm', 'end|.end>div|font-size': 'schriftgroesse_pt', 'paragraph|p|margin-bottom': 'abstand_mm.nach',
    'lzbar|.lzlist .lzbar|margin-bottom': 'abstand_mm.nach', 'lzbar|.lzlist .lzbar|padding': 'innen_mm', 'table|table td|padding-top': 'zellinnen_mm.oben', 'table|table td|padding-bottom': 'zellinnen_mm.unten'
  };
  var REGELN_LEGACY = ['p|margin-bottom', 'table td|padding-top', 'table td|padding-bottom'];
  var FREIE_VORLAGE = 'frei';
  var BAND_ARTEN = [['EINSTIEG', 'Einstieg'], ['AUFTRAG', 'Auftrag'], ['ERGEBNISSICHERUNG', 'Ergebnissicherung'], ['LERNCHECK', 'Lerncheck'], ['LÖSUNG', 'Lösung · Anhang'], ['MEHR WISSEN', 'Weiterführendes Wissen'], ['WISSEN', 'Wissen']];
  var ID_ARTEN = [[/^(?:toc[a-z]*)$/, 'Inhaltsverzeichnis'], [/^(?:karte\d*)$/, 'Landkarte · Advance Organizer'], [/^(?:k\d+[a-z]*)$/, 'Kapitel 1'], [/^(?:t\d+p\d*[a-z]*)$/, 'Praxissituation'], [/^(?:t\d+w\d+)$/, 'Wegweiser'], [/^(?:nach)$/, 'Nachschlagen']];

  function leiteSeitenartAb(s, ks) {
    var pid = s.attrs.id || '', klassen = s.cls.filter(function (c) { return c !== 'page'; });
    if (eq(klassen, ['cover'])) return ['Titelseite', 'titelseite'];
    if (klassen.length) return [null, FREIE_VORLAGE];
    var band = ks.filter(function (x) { return x.tag === 'div' && x.cls[0] === 'band'; })[0] || null;
    var tag = band ? (band.elems().filter(function (x) { return eq(x.cls, ['tag']); })[0] || null) : null;
    var kopf = tag ? tag.alltext().split(/\s+/).filter(Boolean).join(' ').toUpperCase() : '';
    var label = null;
    if (kopf === 'NACHSCHLAGEN') label = /^glossar\d*$/.test(pid) ? 'Glossar' : pid === 'lit' ? 'Literatur und Quellen' : 'Nachschlagen';
    else if (kopf) { var f = BAND_ARTEN.filter(function (p) { return kopf.indexOf(p[0]) === 0; })[0]; label = f ? f[1] : null; }
    else if (band === null) {
      var t = /^t(\d)o$/.exec(pid);
      if (t) return ['Teil ' + t[1] + ' · Auftakt', 'auftakt'];
      var g = ID_ARTEN.filter(function (p) { return p[0].test(pid); })[0]; label = g ? g[1] : null;
    }
    if (label === null) return [null, FREIE_VORLAGE];
    return [label, VORLAGEN[label]];
  }
  function cssRegeln(css) {
    var out = [], re = /([^{}]+)\{([^{}]*)\}/g, m;
    while ((m = re.exec(css))) {
      m[1].split(',').forEach(function (teil) {
        m[2].split(';').forEach(function (d) {
          var i = d.indexOf(':');
          if (i >= 0) out.push([trim(teil), trim(d.slice(0, i)), trim(d.slice(i + 1))]);
        });
      });
    }
    return out;
  }
  function seitenRegeln(regeln, pid, melde) {
    var out = [];
    regeln.forEach(function (r) {
      var sel = r[0], p = r[1], v = r[2];
      if (sel.indexOf('#' + pid + ' ') === 0 || sel === '#' + pid) {
        var rest = trim(sel.slice(pid.length + 1));
        if (!rest) {
          var t = 'Regel für die ganze Seite #' + pid + ' {' + p + ':' + v + '} hat keinen Wert im Format';
          if (!melde) throw V(t);
          melde(t, 'seitenRegeln'); return;
        }
        out.push([rest, p, v]);
      }
    });
    return out;
  }
  function letzterWert(regeln, sel, eig) { var w = null; regeln.forEach(function (r) { if (r[0] === sel && r[1] === eig) w = r[2]; }); return w; }
  function setzeWert(props, key, wert) {
    if (key === 'innen_mm') {
      var t = trim(wert).split(/\s+/).filter(Boolean).map(mm), o, r, u, l;
      if (t.length === 1) { o = r = u = l = t[0]; }
      else if (t.length === 2) { o = t[0]; r = t[1]; u = t[0]; l = t[1]; }
      else if (t.length === 3) { o = t[0]; r = t[1]; u = t[2]; l = t[1]; }
      else { if (t.length < 4) throw new Error('ValueError: not enough values to unpack'); o = t[0]; r = t[1]; u = t[2]; l = t[3]; }
      props.innen_mm = { oben: o, rechts: r, unten: u, links: l };
    } else if (key === 'schriftgroesse_pt') props.schriftgroesse_pt = pt(wert);
    else if (key.indexOf('.') >= 0) { var ab = key.split('.'); if (!props[ab[0]]) props[ab[0]] = {}; props[ab[0]][ab[1]] = mm(wert); }
    else props[key] = mm(wert);
  }
  function stelleVon(e) {
    var zeilen = String(e && e.stack || '').split('\n').slice(1), skip = ['V', 'new Verlust', 'new BildFehler', 'erwarte', 'nurAttrs', 'nurText', 'mm', 'pt', 'Object.<anonymous>'];
    for (var i = 0; i < zeilen.length; i++) { var m = /at (?:async )?([^\s(]+)/.exec(zeilen[i]); if (m && skip.indexOf(m[1]) < 0) return '48-lp-import: ' + m[1].replace(/^(?:Seite\.|Object\.)/, ''); }
    return '48-lp-import';
  }

  function Seite(k, section) { this.k = k; this.section = section; this.pid = section.attrs.id; this.zaehler = {}; }
  Seite.prototype.bid = function (art) { this.zaehler[art] = (this.zaehler[art] || 0) + 1; var n = this.zaehler[art]; return 'b_' + this.pid + art + (n === 1 ? '' : n); };
  Seite.prototype.ort = function (b) { return this.pid + '/' + b; };
  var arten = null;   // { artVon(nd), PARSER } aus 48-lp-import-arten.js
  Seite.artVon = function (nd) {
    var c = nd.cls;
    if (nd.tag === 'img') return 'image';
    if (['h1', 'h2', 'h3'].indexOf(nd.tag) >= 0) return 'heading';
    if (nd.tag === 'div' && c[0] === 'band') return 'band';
    if (nd.tag === 'div' && c[0] === 'lzbar') return 'lzbar';
    if (nd.tag === 'div' && eq(c, ['lzlist'])) return 'lzlist';
    if (nd.tag === 'div' && eq(c, ['meta'])) return 'meta';
    if (nd.tag === 'ol' && eq(c, ['steps'])) return 'steps';
    if (nd.tag === 'table' && c[0] === 'fill') return 'table';
    if (nd.tag === 'table' && c[0] === 'tick') return 'ticktable';
    if (nd.tag === 'div' && eq(c, ['end'])) return 'end';
    if (nd.tag === 'div' && (eq(c, ['notes']) || eq(c, ['notes', 'nt']))) return 'notes';
    if (nd.tag === 'div' && eq(c, ['goto'])) return 'goto';
    if (nd.tag === 'div' && eq(c, ['toc'])) return 'inhaltsverzeichnis';
    return arten.artVon(nd);
  };
  var EIGENE_ARTEN = ['image', 'heading', 'band', 'lzbar', 'meta', 'steps', 'table', 'ticktable', 'end', 'notes', 'goto', 'inhaltsverzeichnis'];
  function parserFuer(art) { if (hat(arten.PARSER, art)) return arten.PARSER[art]; throw V('kein Parser für die Art ' + art); }
  Seite.prototype.bloecke = function (nd) {
    var art = Seite.artVon(nd), b;
    try {
      if (art === null) return [[this.legacy(nd), nd]];
      if (art === 'lzlist') {
        nurAttrs(nd, ['class']);
        var self = this;
        return erwarte(nd, kinder(nd).map(function () { return 'div.lzbar'; })).map(function (x) { return [self.lzbar(x), x]; });
      }
      b = EIGENE_ARTEN.indexOf(art) >= 0 ? this[art](nd) : parserFuer(art)(this, nd);
    } catch (e) {
      if (e instanceof Verlust) { var neu = V('Seite ' + this.pid + ', <' + nd.name() + '>: ' + e.message); neu.ursache = e; neu.stelle = e.stelle || stelleVon(e); throw neu; }
      throw e;
    }
    var liste = Array.isArray(b) ? b : [b], self2 = this;
    liste.forEach(function (x) { nummernBeiVerweisenImBlock(x, self2.pid, self2.k, self2.ort(x.id)); });
    return liste.map(function (x) { return [x, nd]; });
  };
  Seite.prototype.image = function (nd) {
    if (!eq(nd.cls, []) && !eq(nd.cls, ['slp'])) throw V('Bild mit Klasse ' + pyListe(nd.cls));
    nurAttrs(nd, ['src', 'alt', 'class']);
    var props = { bild: { asset: this.k.assets.add(bildAusSrc(nd.attrs.src)) }, alt: nd.attrs.alt || '' };
    if (nd.cls.length) props.variante = nd.cls.slice();
    return { id: this.bid('bild'), art: 'image', props: props };
  };
  Seite.prototype.heading = function (nd) {
    nurAttrs(nd, ['style']);
    var props = { ebene: parseInt(nd.tag.charAt(1), 10), text: text(nd, this.k) }, stil = nd.attrs.style;
    if (stil !== undefined) {
      var m = /^margin-top:([^;]+);?$/.exec(trim(stil));
      if (!m) throw V('Überschrift mit Stil «' + stil + '»');
      props.abstand_mm = { vor: mm(m[1]) };
    }
    return { id: this.bid('h'), art: 'heading', props: props };
  };
  Seite.prototype.band = function (nd) {
    nurAttrs(nd, ['class']);
    var variante = nd.cls.filter(function (x) { return x !== 'band'; });
    if (variante.length !== 1 || ['a', 'wi', 'lo'].indexOf(variante[0]) < 0) throw V('Band-Variante ' + pyListe(variante));
    var ks = kinder(nd), muster = ['span.bico', 'span.tag', 'span.ti'].concat(ks.length === 4 ? ['span.ref'] : []);
    var teile = erwarte(nd, muster);
    teile.forEach(function (t) { nurAttrs(t, ['class']); });
    var svg = erwarte(teile[0], ['svg'])[0], tag = text(teile[1], this.k);
    if (this.pid in this.k.gedruckt) nummerAmEnde(tag, this.pid, this.pid, this.k, this.pid + '/band/tag');
    var props = { variante: variante[0], tag: tag, titel: text(teile[2], this.k), symbole: { symbol: this.k.symbol(svg) } };
    if (teile.length === 4) props.ref = text(teile[3], this.k);
    return { id: this.bid('band'), art: 'band', props: props };
  };
  Seite.prototype.lzbar = function (nd) {
    nurAttrs(nd, ['class']);
    if (nd.cls.some(function (c) { return c !== 'lzbar' && c !== 'muted'; })) throw V('Lernziel-Leiste mit Klasse ' + pyListe(nd.cls));
    var t3 = erwarte(nd, ['span.lzn', 'span.k', 'span.lzt']), lzn = t3[0], kk = t3[1], lzt = t3[2];
    var sb = erwarte(lzn, ['svg', 'b']), svg = sb[0], b = sb[1];
    var nr = /^LZ (\d+)$/.exec(nurText(b)), ks = /^K(\d)$/.exec(nurText(kk));
    if (!nr || !ks) throw V('Nummer oder K-Stufe nicht in der erwarteten Form');
    var props = { nummer: parseInt(nr[1], 10), k: parseInt(ks[1], 10), text: text(lzt, this.k), symbole: { symbol: this.k.symbol(svg) } };
    if (nd.cls.indexOf('muted') >= 0) props.gedaempft = true;
    if (nd.parent && eq(nd.parent.cls, ['lzlist'])) props.abstand_mm = { nach: mm(this.k.lzlistAbstand) };
    return { id: this.bid('lz'), art: 'lzbar', props: props };
  };
  Seite.prototype.meta = function (nd) {
    nurAttrs(nd, ['class']);
    var props = { zeit: null, sozialform: null, hilfsmittel: null, beschriftungen: {}, symbole: {} }, k = this.k;
    var felder = erwarte(nd, ['div', 'div', 'div']);
    ['zeit', 'sozialform', 'hilfsmittel'].forEach(function (schluessel, i) {
      var feld = felder[i], svg, span, liesSymbol;
      nurAttrs(feld, []);
      if (kinder(feld).length && kinder(feld)[0].tag === 'img') {
        var p = erwarte(feld, ['img', 'span']); svg = p[0]; span = p[1];
        liesSymbol = function (x) { return bildSymbol(x, k).symbol; };
      } else {
        var p2 = erwarte(feld, ['svg', 'span']); svg = p2[0]; span = p2[1];
        liesSymbol = function (x) { return k.symbol(x); };
      }
      nurAttrs(span, []);
      var small = kinder(span)[0];
      if (small.tag !== 'small') throw V('Metafeld ohne Beschriftung');
      var rest = span.children.slice(span.children.indexOf(small) + 1);
      props.beschriftungen[schluessel] = text(small, k);
      props[schluessel] = text(rest, k);
      props.symbole[schluessel] = liesSymbol(svg);
    });
    return { id: this.bid('meta'), art: 'meta', props: props };
  };
  Seite.prototype.steps = function (nd) {
    nurAttrs(nd, ['class']);
    var schritte = [], k = this.k;
    kinder(nd).forEach(function (li) {
      if (li.tag !== 'li') throw V('Kind von ol.steps ist kein li');
      nurAttrs(li, []);
      var span = erwarte(li, ['span'])[0];
      nurAttrs(span, []);
      schritte.push(text(span, k));
    });
    return { id: this.bid('steps'), art: 'steps', props: { schritte: schritte } };
  };
  function istRadio(inp) { return (inp.attrs.type || '').toLowerCase() === 'radio'; }
  Seite.prototype.table = function (nd) {
    nurAttrs(nd, ['class', 'style']);
    var variante = nd.cls.filter(function (x) { return x !== 'fill'; }), hoehe = null, k = this.k;
    if (hat(nd.attrs, 'style')) {
      var rh = /^--rh:(\d*\.?\d+)mm$/.exec(nd.attrs.style);
      if (!rh || !(variante.indexOf('g3') >= 0 || variante.indexOf('g4') >= 0)) throw V('Tabelle mit Stil «' + nd.attrs.style + '»');
      hoehe = parseFloat(rh[1]);
    }
    var zeilen = [], felder = [], kopf = 0;
    kinder(nd).forEach(function (tr, r) {
      if (tr.tag !== 'tr') throw V('Kind der Tabelle ist kein tr');
      nurAttrs(tr, []);
      var zellen = [], alleTh = kinder(tr).every(function (x) { return x.tag === 'th'; });
      if (alleTh && r !== kopf) throw V('Kopfzeile nach einer Inhaltszeile');
      kinder(tr).forEach(function (td, c) {
        var fid;
        if (td.tag === 'th') {
          if (!alleTh) throw V('th in einer Inhaltszeile');
          nurAttrs(td, []);
          zellen.push({ text: text(td, k) });
        } else if (td.tag === 'td' && eq(td.cls, ['tfc'])) {
          nurAttrs(td, ['class']);
          erwarte(td, ['textarea.tf']);
          fid = hoehe !== null ? 'f_' + (felder.length + 1) : 'f_r' + r + 'c' + (c + 1);
          felder.push({ id: fid, typ: 'text' });
          zellen.push({ text: null, feld: fid });
        } else if (td.tag === 'td' && eq(td.cls, ['cbc'])) {
          nurAttrs(td, ['class']);
          var rb = erwarte(td, ['input.cb'])[0];
          if (!istRadio(rb)) throw V('Kästchen in einer Tabellenzelle');
          fid = hoehe !== null ? 'f_' + (felder.length + 1) : 'f_r' + r + 'c' + (c + 1);
          felder.push({ id: fid, typ: 'auswahl', gruppe: gruppe(k, rb) });
          zellen.push({ text: null, feld: fid });
        } else if (td.tag === 'td') {
          nurAttrs(td, []);
          zellen.push({ text: text(td, k) });
        } else throw V('Tabellenzelle <' + td.tag + '>');
      });
      if (alleTh) kopf++;
      zeilen.push({ zellen: zellen });
    });
    var breite = {}; zeilen.forEach(function (z) { breite[z.zellen.length] = 1; });
    if (Object.keys(breite).length !== 1) throw V('Zeilen mit verschieden vielen Zellen');
    var props = { stil: 'fill', variante: variante, kopfzeilen: kopf, spalten: zeilen[0].zellen.map(function () { return { breite: null }; }), zeilen: zeilen };
    if (hoehe !== null) props.zeilenhoehe_mm = hoehe;
    return { id: this.bid('fill'), art: 'table', props: props, felder: felder };
  };
  Seite.prototype.ticktable = function (nd) {
    nurAttrs(nd, ['class']);
    var variante = nd.cls.filter(function (x) { return x !== 'tick'; }), trs = kinder(nd), k = this.k;
    nurAttrs(trs[0], []);
    var kopf = [];
    erwarte(trs[0], kinder(trs[0]).map(function () { return 'th'; })).forEach(function (th) { nurAttrs(th, []); kopf.push(text(th, k)); });
    var zeilen = [], felder = [];
    trs.slice(1).forEach(function (tr, i0) {
      var r = i0 + 1;
      if (tr.tag !== 'tr') throw V('Kind der Tabelle ist kein tr');
      nurAttrs(tr, []);
      var tds = kinder(tr);
      if (tds[0].tag !== 'td' || tds.length !== kopf.length) throw V('Zeile der Ankreuztabelle passt nicht zum Kopf');
      nurAttrs(tds[0], []);
      var ids = [];
      tds.slice(1).forEach(function (td, c0) {
        var c = c0 + 1;
        if (!eq(td.cls, ['cbc'])) throw V('Zelle ohne Kästchen');
        nurAttrs(td, ['class']);
        var cb = erwarte(td, ['input.cb'])[0], fid = 'f_r' + r + 'c' + c;
        if (istRadio(cb)) felder.push({ id: fid, typ: 'auswahl', gruppe: gruppe(k, cb) });
        else felder.push({ id: fid, typ: 'kaestchen' });
        ids.push(fid);
      });
      zeilen.push({ text: text(tds[0], k), felder: ids });
    });
    return { id: this.bid('tick'), art: 'ticktable', props: { variante: variante, kopf: kopf, zeilen: zeilen }, felder: felder };
  };
  Seite.prototype.end = function (nd) {
    var k = this.k, alt = k.bIstBlock;
    k.bIstBlock = k.designArt === 'eigen';
    try { return this._end(nd); } finally { k.bIstBlock = alt; }
  };
  Seite.prototype._end = function (nd) {
    var k = this.k;
    nurAttrs(nd, ['class']);
    var p = erwarte(nd, ['div.fw', 'div.sf']), fw = p[0], sf = p[1];
    nurAttrs(fw, ['class']); nurAttrs(sf, ['class']);
    var kids = kinder(fw);
    if (kids[0].tag !== 'b') throw V('Fertig-Kasten ohne Beschriftung');
    nurAttrs(kids[0], []);
    var fertig = [], felder = [];
    kids.slice(1).forEach(function (label, i0) {
      var i = i0 + 1;
      if (label.tag !== 'label' || !eq(label.cls, ['cbl'])) throw V('Eintrag ist kein label.cbl');
      nurAttrs(label, ['class']);
      var cs = erwarte(label, ['input.cb', 'span']), span = cs[1];
      nurAttrs(span, []);
      var fid = 'f_k' + i;
      felder.push({ id: fid, typ: 'kaestchen' });
      fertig.push({ text: text(span, k), feld: fid });
    });
    var sk = kinder(sf), bSf = sk[0], hilfe = sk[sk.length - 1];
    if (bSf.tag !== 'b' || !eq(hilfe.cls, ['help']) || sk.length < 2) throw V('Aufbau «Schneller fertig» / «Hilfe»');
    nurAttrs(bSf, []); nurAttrs(hilfe, ['class']);
    var mitte = sf.children.slice(sf.children.indexOf(bSf) + 1, sf.children.indexOf(hilfe));
    var bH = hilfe.children[0], hilfeRest = hilfe.children.slice(1);
    if (bH.tag !== 'b' || !eq(bH.attrs, { style: 'display:inline' })) throw V('Beschriftung «Hilfe»');
    if (!hilfeRest.length || hilfeRest[0].tag !== '#text' || hilfeRest[0].text.charAt(0) !== ' ') throw V('Hilfe-Text beginnt nicht mit dem Leerzeichen der Vorlage');
    hilfeRest = [new Node('#text', {}, hilfe, hilfeRest[0].text.slice(1))].concat(hilfeRest.slice(1));
    var props = { beschriftungen: { fertig: text(kids[0], k), schneller: text(bSf, k), hilfe: text(bH.children, k) }, fertig: fertig, schneller: text(mitte, k), hilfe: text(hilfeRest, k) };
    return { id: this.bid('end'), art: 'end', props: props, felder: felder };
  };
  Seite.prototype.notes = function (nd) {
    nurAttrs(nd, ['class', 'style']);
    var nt = eq(nd.cls, ['notes', 'nt']), hoehe = (nt ? /^--nh:(\d*\.?\d+)mm$/ : /^height:(\d*\.?\d+)mm$/).exec(nd.attrs.style || '');
    if (!hoehe) throw V('Notizfeld ohne Höhe in mm');
    var st = erwarte(nd, ['span', 'textarea.tf']), span = st[0];
    nurAttrs(span, []);
    var fid = nt ? 'f_1' : 'f_n1';
    return { id: this.bid('notes'), art: 'notes', props: { beschriftung: text(span, this.k), hoehe_mm: parseFloat(hoehe[1]), feld: fid }, felder: [{ id: fid, typ: 'text' }] };
  };
  Seite.prototype.goto = function (nd) {
    nurAttrs(nd, ['class', 'style']);
    var ks = nd.children.filter(function (x) { return !(x.tag === '#text' && !trim(x.text)); }), props;
    if (ks.length === 1 && ks[0].tag === 'span' && !Object.keys(ks[0].attrs).length) props = { text: text(ks[0], this.k), variante: 'einzeln' };
    else props = { text: text(nd, this.k) };
    var stil = nd.attrs.style;
    if (stil !== undefined) {
      if (stil !== 'color:var(--m)') throw V('goto mit Stil «' + stil + '»');
      props.ton = 'm';
    }
    return { id: this.bid('goto'), art: 'goto', props: props };
  };
  Seite.prototype.inhaltsverzeichnis = function (nd) {
    nurAttrs(nd, ['class']);
    var ebenen = [];
    kinder(nd).forEach(function (tr) {
      if (tr.tag !== 'div' || tr.cls.indexOf('tr') < 0) throw V('Zeile des Inhaltsverzeichnisses ist kein div.tr');
      ebenen.push(parseInt(tr.cls.filter(function (c) { return /^l\d$/.test(c); })[0].slice(1), 10));
    });
    return { id: this.bid('toc'), art: 'inhaltsverzeichnis', props: { ebenen: Math.max.apply(null, ebenen) } };
  };
  Seite.prototype.legacy = function (nd) {
    var b = legacy(this, nd), k = this.k;
    if (k.verweiseRechnen) {
      var ids = new Set(), nr = {};
      Object.keys(k.nummern).forEach(function (i) { ids.add('p_' + i); nr['p_' + i] = k.nummern[i]; });
      var r = markiere(b.props.html, ids, nr);
      b.props.html = r[0].replace(/data-(seite|bis|seitenzahl-von)=(["'])p_p_/g, 'data-$1=$2p_');
      if (r[1].length) b._verweise_fremd = r[1];
    }
    return b;
  };

  function wendeSeitenregelnAn(seite, paare, regeln, duldsam) {
    var k = seite.k, angewandt = [];
    function dulde(t, stelle) { k.geduldet.push({ seite: 'p_' + seite.pid, stelle: stelle, text: t }); k.seitenregelnNichtAnwendbar++; }
    seitenRegeln(regeln, seite.pid, duldsam ? dulde : null).forEach(function (rg) {
      var sel = rg[0], eig = rg[1], wert = rg[2], regel = sel + ' {' + eig + ':' + wert + '}', getroffen = false, aktionen = [], problem = null;
      for (var pi = 0; pi < paare.length; pi++) {
        var b = paare[pi][0], nd = paare[pi][1], hits;
        try { hits = treffer(nd, sel, seite.section); }
        catch (e) {
          if (!(e instanceof SelektorFehler)) throw e;
          if (!duldsam) throw e;
          problem = ['Seitenregel #' + seite.pid + ' ' + regel + ': ' + e.message, 'passtCompound']; break;
        }
        if (!hits.length) continue;
        getroffen = true;
        if (b.art === 'html_legacy') {
          if (REGELN_LEGACY.indexOf(sel + '|' + eig) < 0) {
            var t1 = 'Seitenregel #' + seite.pid + ' ' + regel + ' trifft einen frei gestalteten Baustein; dafür gibt es keine Übernahme';
            if (!duldsam) throw V(t1);
            problem = [t1, 'wendeSeitenregelnAn']; break;
          }
          aktionen.push(['legacy', b, nd, hits]);
        } else {
          var schluessel = REGELN_WERTE[b.art + '|' + sel + '|' + eig];
          if (schluessel === undefined) {
            var t2 = 'Seitenregel #' + seite.pid + ' ' + regel + ' hat keinen Wert im Format (Baustein ' + b.id + ', Art ' + b.art + ')';
            if (!duldsam) throw V(t2);
            problem = [t2, 'wendeSeitenregelnAn']; break;
          }
          aktionen.push(['wert', b, nd, schluessel]);
        }
      }
      if (problem === null && !getroffen) {
        var t3 = 'Seitenregel #' + seite.pid + ' ' + regel + ' trifft keinen Baustein';
        if (!duldsam) throw V(t3);
        problem = [t3, 'wendeSeitenregelnAn'];
      }
      if (problem === null && duldsam) {
        try { aktionen.forEach(function (a) { if (a[0] === 'wert') setzeWert({}, a[3], wert); }); }
        catch (e) { if (!(e instanceof Verlust)) throw e; problem = ['Seitenregel #' + seite.pid + ' ' + regel + ': ' + e.message, stelleVon(e)]; }
      }
      if (problem !== null) { dulde(problem[0], problem[1]); return; }
      aktionen.forEach(function (a) {
        var art_ = a[0], b = a[1], nd = a[2], was = a[3];
        if (art_ === 'legacy') {
          if (!k.legacyStile.has(nd)) k.legacyStile.set(nd, []);
          was.forEach(function (x) { k.legacyStile.get(nd).push([x, eig + ':' + wert]); });
          angewandt.push({ seite: seite.pid, regel: regel, baustein: b.id, als: 'style an ' + was.length + ' Element(en) im frei gestalteten HTML' });
        } else {
          setzeWert(b.props, was, wert);
          angewandt.push({ seite: seite.pid, regel: regel, baustein: b.id, als: was });
        }
      });
    });
    return angewandt;
  }

  function stand(k, seite) {
    return { umgewandelt: k.nennungenUmgewandelt.length, text: k.nennungenText.length, assets: new Set(k.assets.dateien.keys()), symbole: new Set(k.eigeneSymbole.keys()),
      gruppen: k.auswahlGruppen ? new Map(k.auswahlGruppen) : null, zaehler: seite ? Object.assign({}, seite.zaehler) : null };
  }
  function zurueck(k, st, seite) {
    k.nennungenUmgewandelt.length = st.umgewandelt; k.nennungenText.length = st.text;
    Array.from(k.assets.dateien.keys()).forEach(function (n) { if (!st.assets.has(n)) k.assets.dateien.delete(n); });
    Array.from(k.eigeneSymbole.keys()).forEach(function (n) { if (!st.symbole.has(n)) k.eigeneSymbole.delete(n); });
    k.auswahlGruppen = st.gruppen;
    if (seite && st.zaehler) seite.zaehler = st.zaehler;
  }
  function fuerVerlust(e) { return e instanceof Verlust || e instanceof TypeError || e instanceof RangeError || e instanceof SelektorFehler; }
  function bloeckeDuldsam(seite, nd) {
    var k = seite.k, st = stand(k, seite);
    try { return seite.bloecke(nd); }
    catch (e) {
      if (!fuerVerlust(e)) throw e;
      if (Seite.artVon(nd) === null) throw e;
      zurueck(k, st, seite);
      k.geduldet.push({ seite: 'p_' + seite.pid, stelle: e.stelle || stelleVon(e), text: e.message });
      return [[seite.legacy(nd), nd]];
    }
  }
  function bildeSeiten(sections, k, regeln, zoneVon, rahmen, tocs, duldsam) {
    var seiten = [], angewandt = [], legacyKlassen = [];
    sections.forEach(function (s) {
      var pid = s.attrs.id;
      nurAttrs(s, ['class', 'id']);
      var ks = kinder(s), abgeleitet = !(ks.length && eq(ks[0].cls, ['page-label'])), label, vorlage, rest;
      if (abgeleitet) {
        rest = ks;
        var lv = leiteSeitenartAb(s, ks); label = lv[0]; vorlage = lv[1];
      } else {
        rest = ks.slice(1);
        label = nurText(ks[0]);
        var klassen = s.cls.filter(function (c) { return c !== 'page'; });
        vorlage = hat(VORLAGEN, label) ? VORLAGEN[label] : undefined;
        var fehler = null;
        if (vorlage === undefined) fehler = 'Seite ' + pid + ': Seitentyp «' + label + '» hat keine Seitenvorlage';
        else if (!(klassen.length === 0 || eq(klassen, ['cover'])) || eq(klassen, ['cover']) !== (vorlage === 'titelseite')) fehler = 'Seite ' + pid + ': Klasse ' + pyListe(s.cls) + ' passt nicht zur Vorlage';
        if (fehler !== null) {
          if (!duldsam) throw V(fehler);
          k.geduldet.push({ seite: 'p_' + pid, stelle: 'bildeSeiten', text: fehler + '; Seite wird «frei»' });
          vorlage = FREIE_VORLAGE; abgeleitet = true;
        }
      }
      var so = new Seite(k, s), paare = [];
      rest.forEach(function (nd) {
        if (eq(nd.cls, ['thumbs']) || eq(nd.cls, ['faden2'])) return;
        (duldsam ? bloeckeDuldsam(so, nd) : so.bloecke(nd)).forEach(function (p) { paare.push(p); });
      });
      try { wendeSeitenregelnAn(so, paare, regeln, duldsam).forEach(function (a) { angewandt.push(a); }); }
      catch (e) { if (e instanceof Verlust) throw V('Seite ' + pid + ': ' + e.message); throw e; }
      var bausteine = [];
      paare.forEach(function (p) {
        var b = p[0], nd = p[1];
        if (b.art === 'html_legacy' && k.legacyStile.has(nd)) {
          so.zaehler.legacy -= 1;
          var altId = b.id; b = so.legacy(nd); b.id = altId;
        }
        bausteine.push(b);
      });
      bausteine.forEach(function (b) {
        if (b.art === 'html_legacy') {
          (b._verweise_fremd || []).forEach(function (z) { k.verweiseFremd.push({ seite: 'p_' + pid, ziel: z }); });
          delete b._verweise_fremd;
          legacyKlassen.push({ seite: pid, nummer: k.nummern[pid], klasse: b.herkunft_klasse, baustein: b.id });
          delete b.herkunft_klasse;
        }
      });
      var seite = { id: 'p_' + pid, vorlage: vorlage, modus: 'auto', zone: zoneVon[pid], label: label, toc: hat(tocs, pid) ? tocs[pid] : null, bausteine: bausteine };
      if (label !== null && hat(ZAEHLT, label) && (!abgeleitet || ZAEHLT_ABGELEITET.indexOf(label) >= 0)) seite.zaehlt = ZAEHLT[label];
      var band = bausteine.filter(function (b) { return b.art === 'band'; })[0], ref = band ? (band.props.ref || null) : null;
      var istWissen = !abgeleitet ? (label !== null && ZAEHLT[label] === 'wissen') : ZAEHLT_ABGELEITET.indexOf(label) >= 0;
      if (istWissen && ref !== null && klartext(ref) === 'Fortsetzung') seite.fortsetzung = true;
      if (label === 'Zusammenfassung' && !abgeleitet) {
        var ziele = [];
        (ref || { absaetze: [] }).absaetze.forEach(function (a) { a.laeufe.forEach(function (l) { if (hat(l, 'verweis')) ziele.push(l.verweis.seite); }); });
        if (ziele.length !== 1) throw V('Seite ' + pid + ': Zusammenfassung ohne eindeutigen Verweis auf ihre Wissenseinheit');
        seite.zu = ziele[0];
      }
      if (hat(rahmen, pid)) seite.rahmen = rahmen[pid];
      seiten.push(seite);
    });
    return [seiten, angewandt, legacyKlassen];
  }

  /* ================= bericht.py ================= */
  var GRENZE = 0.15, SOLL = { seiten: 66, text: 51, kaestchen: 55, verweise: 413 }, FESTE_SEITE = /\bS(?:\.|eite[n]?)\s*\d+/g;
  function artenZaehlung(doc) { var z = {}; doc.seiten.forEach(function (s) { s.bausteine.forEach(function (b) { z[b.art] = (z[b.art] || 0) + 1; }); }); return z; }
  function sortiertSchluessel(o) { var r = {}; Object.keys(o).sort().forEach(function (k) { r[k] = o[k]; }); return r; }
  function legacyAnteil(doc) {
    var a = artenZaehlung(doc), alle = 0; Object.keys(a).forEach(function (k) { alle += a[k]; });
    var leg = a.html_legacy || 0, nenner = alle - (a.heading || 0) - (a.paragraph || 0), haupt = alle ? leg / alle : 0, streng = nenner ? leg / nenner : 0;
    return { legacy: leg, alle: alle, streng_nenner: nenner, hauptzahl: haupt, strenge_zahl: streng, ueber_grenze: haupt > GRENZE || streng > GRENZE };
  }
  function legacyJeSeite(doc) {
    var aus = [];
    doc.seiten.forEach(function (s, i) {
      var bs = s.bausteine || [], n = bs.filter(function (b) { return b.art === 'html_legacy'; }).length;
      if (n) aus.push({ seite: i + 1, id: s.id, titel: s.label || s.titel || '', legacy: n, bausteine: bs.length });
    });
    return aus;
  }
  function freiGestaltet(doc) {
    var je = [];
    doc.seiten.forEach(function (s, i) {
      var bs = s.bausteine || [], frei = bs.filter(function (b) { return b.art === 'html_legacy'; }).length;
      je.push({ seite: i + 1, id: s.id, titel: s.label || s.titel || '', kern: bs.length - frei, frei: frei });
    });
    var frei = 0, kern = 0; je.forEach(function (x) { frei += x.frei; kern += x.kern; });
    var alle = frei + kern;
    return { kern: alle - frei, frei: frei, alle: alle, anteil: alle ? frei / alle : 0, je_seite: je };
  }
  function zaehleFelder(doc) {
    var z = { text: 0, kaestchen: 0 };
    doc.seiten.forEach(function (s) { (s.bausteine || []).forEach(function (b) { (b.felder || []).forEach(function (f) { if (f && (f.typ === 'text' || f.typ === 'kaestchen')) z[f.typ]++; }); }); });
    return z;
  }
  function erstelleBericht(doc, legacyKlassen, seitenregeln, k, geduldet, soll) {
    soll = Object.assign({}, SOLL, soll || {});
    var arten_ = artenZaehlung(doc), felder = zaehleFelder(doc), legacyFelder = {}, bausteineAlle = 0;
    Object.keys(arten_).forEach(function (a) { bausteineAlle += arten_[a]; });
    var laeufeVerweis = 0, legacyLinks = 0, tocZeilen = 0, weiterLinks = 0, feste = [], noch = {};
    doc.seiten.forEach(function (s, si) {
      if (s.toc) tocZeilen++;
      if (s.rahmen && s.rahmen.weiter && s.rahmen.weiter.seite) weiterLinks++;
      s.bausteine.forEach(function (b) {
        if (b.art === 'html_legacy') {
          (b.felder || []).forEach(function (f) { legacyFelder[f.typ] = (legacyFelder[f.typ] || 0) + 1; });
          legacyLinks += (b.props.html.match(/<a class="pl" /g) || []).length;
          var re = /<a class="pl" href="#([^"]+)">([^<]*)<\/a>/g, m;
          while ((m = re.exec(b.props.html))) feste.push({ seite: si + 1, baustein: b.id, text: m[2], ziel: m[1], art: 'Verweis im frei gestalteten HTML (Zahl fest)' });
          return;
        }
        texteIn(b.props).forEach(function (t) {
          t.absaetze.forEach(function (a) {
            a.laeufe.forEach(function (l) {
              if (hat(l, 'verweis')) laeufeVerweis++;
              var re2 = new RegExp(FESTE_SEITE.source, 'g'), m2;
              while ((m2 = re2.exec(l.text || ''))) feste.push({ seite: si + 1, baustein: b.id, text: m2[0], ziel: null, art: 'feste Seitenzahl im Text' });
            });
          });
        });
      });
    });
    // Python zählt die Verweisläufe über alle Texte (auch ohne «feste»), die Reihenfolge der Funde ist je Baustein: erst Läufe, dann Funde je Lauf: hier gleich
    legacyKlassen.forEach(function (e) {
      var x = noch[e.klasse] || (noch[e.klasse] = { klasse: e.klasse, anzahl: 0, seiten: [] });
      x.anzahl++;
      if (x.seiten.indexOf(e.nummer) < 0) x.seiten.push(e.nummer);
    });
    var abw = [];
    [['Seiten', 'seiten', doc.seiten.length], ['Textfelder', 'text', felder.text], ['Kästchen', 'kaestchen', felder.kaestchen]].forEach(function (p) {
      if (p[2] !== soll[p[1]]) abw.push({ was: p[0], ist: p[2], soll: soll[p[1]] });
    });
    var la = legacyAnteil(doc);
    return {
      abweichungen: abw, seiten: doc.seiten.length, bausteine: bausteineAlle, bausteine_je_art: sortiertSchluessel(arten_), felder: felder, felder_in_legacy: legacyFelder,
      verweise: { laeufe_im_modell: laeufeVerweis, in_legacy_html: legacyLinks, inhaltsverzeichnis: tocZeilen, fussleiste_als_naechstes: weiterLinks,
        hinweis: 'Fussleiste (Stationen) und Inhaltsverzeichnis werden gezeichnet, nicht gespeichert; die Gesamtzahl zählt der Zeichner (a.pl auf allen Seiten).' },
      legacy_anteil: la, legacy_je_seite: legacyJeSeite(doc), frei_gestaltet: freiGestaltet(doc), hinweis_grenze: la.ueber_grenze, geduldet: geduldet.slice(),
      noch_nicht_strukturiert: Object.keys(noch).map(function (x) { return noch[x]; }).sort(function (a, b) { return (b.anzahl - a.anzahl) || (a.klasse < b.klasse ? -1 : a.klasse > b.klasse ? 1 : 0); }),
      feste_seitenzahlen: feste, seitenregeln: seitenregeln.slice(), nennungen_als_nummer: k.nennungenUmgewandelt.slice(), nennungen_nicht_umgewandelt: k.nennungenText.slice(),
      eigene_symbole: Array.from(k.eigeneSymbole.keys()).sort(), rahmen_grund: k.rahmenGrund, verweise_fremd: k.verweiseFremd.slice(), seitenregeln_nicht_anwendbar: k.seitenregelnNichtAnwendbar || 0, soll: soll
    };
  }
  function prozent(x) { return (x * 100).toFixed(1).replace('.', ',') + ' %'; }
  H.textBericht = function (b) {
    var la = b.legacy_anteil, abw = {};
    b.abweichungen.forEach(function (x) { abw[x.was] = x; });
    var ist = [['Seiten', b.seiten], ['Textfelder', b.felder.text], ['Kästchen', b.felder.kaestchen]];
    var kopf = ist.map(function (p) { return p[1] + ' ' + p[0] + ' ' + (hat(abw, p[0]) ? '⚠ (Soll ' + abw[p[0]].soll + ')' : '✓'); }).join(' · ');
    var fg = b.frei_gestaltet;
    kopf += ' · ' + fg.frei + ' von ' + fg.alle + ' Bausteinen frei gestaltet (' + prozent(fg.anteil) + ')';
    var z = [kopf, 'Seiten: ' + b.seiten + ' (Soll ' + b.soll.seiten + ')',
      'Bausteine: ' + b.bausteine + ' · je Art: ' + Object.keys(b.bausteine_je_art).map(function (a) { return a + ' ' + b.bausteine_je_art[a]; }).join(', '),
      'Felder: ' + b.felder.text + ' Text, ' + b.felder.kaestchen + ' Kästchen (Soll ' + b.soll.text + ' / ' + b.soll.kaestchen + '); davon in frei gestalteten Bausteinen: ' + (b.felder_in_legacy.text || 0) + ' Text, ' + (b.felder_in_legacy.kaestchen || 0) + ' Kästchen',
      'Verweise: ' + b.verweise.laeufe_im_modell + ' Läufe im Modell, ' + b.verweise.in_legacy_html + ' im frei gestalteten HTML, ' + b.verweise.inhaltsverzeichnis + ' Zeilen im Inhaltsverzeichnis, ' + b.verweise.fussleiste_als_naechstes + ' «als Nächstes» in der Fussleiste (Soll gesamt ' + b.soll.verweise + '; ' + b.verweise.hinweis + ')',
      'Frei gestaltet: ' + la.legacy + ' von ' + la.alle + ' Bausteinen (' + prozent(la.hauptzahl) + '), strenge Zählung ' + la.legacy + ' von ' + la.streng_nenner + ' (' + prozent(la.strenge_zahl) + ').' + (la.ueber_grenze ? ' · über 15 %' : ''),
      'Frei gestaltet, je CSS-Klasse:'];
    b.noch_nicht_strukturiert.forEach(function (x) { z.push('  ' + x.klasse + ': ' + x.anzahl + ' · Seiten ' + x.seiten.join(', ')); });
    var freiSeiten = fg.je_seite.filter(function (x) { return x.frei; });
    if (freiSeiten.length) { z.push('Bausteine je Seite (nur Seiten mit frei gestalteten Bausteinen):'); freiSeiten.forEach(function (x) { z.push('  Seite ' + x.seite + ': Kern ' + x.kern + ' · frei gestaltet ' + x.frei); }); }
    if (b.geduldet && b.geduldet.length) {
      z.push('Geduldet: ' + b.geduldet.length + ' Stelle' + (b.geduldet.length !== 1 ? 'n' : '') + ' (nicht als Baustein gelesen, frei gestaltet übernommen):');
      b.geduldet.forEach(function (g) { z.push('  ' + g.seite + ': ' + g.stelle + ': ' + g.text); });
    }
    if (b.eigene_symbole && b.eigene_symbole.length) z.push('Eigene Symbole übernommen: ' + b.eigene_symbole.length + ' (' + b.eigene_symbole.join(', ') + ')');
    if (b.meta_ls) z.push('Lernsituation: ' + b.meta_ls.grund);
    if (b.rahmen_grund) z.push('Seitenrahmen: ' + b.rahmen_grund);
    if (b.verweise_fremd && b.verweise_fremd.length) { z.push('Verweise auf Ziele, die keine Seite sind: ' + b.verweise_fremd.length); b.verweise_fremd.forEach(function (v) { z.push('  ' + v.seite + ' → ' + v.ziel); }); }
    if (b.seitenregeln_nicht_anwendbar) z.push('Seitenregeln nicht anwendbar: ' + b.seitenregeln_nicht_anwendbar);
    z.push('Feste Seitenzahlen: ' + b.feste_seitenzahlen.length + ' Fundstellen');
    b.feste_seitenzahlen.forEach(function (f) { z.push('  S. ' + f.seite + ' ' + f.baustein + ': «' + f.text + '» (' + f.art + ')'); });
    z.push('Seitenbezogenes CSS übernommen:');
    b.seitenregeln.forEach(function (r) { z.push('  #' + r.seite + ' ' + r.regel + ' → ' + r.baustein + ': ' + r.als); });
    if (b.nennungen_nicht_umgewandelt.length) {
      z.push('Nennungen bei Verweisen, die nicht zur Zielseite passen (bleiben Text):');
      b.nennungen_nicht_umgewandelt.forEach(function (n) { z.push('  ' + n.ort + ': «' + n.text + '» → ' + n.ziel + ' (dort gedruckt: ' + (n.gedruckt_am_ziel === null ? 'None' : n.gedruckt_am_ziel) + ')'); });
    }
    return z.join('\n');
  };

  /* ================= importer.py: Ablauf ================= */
  var BAND_NUMMER = /^(?:AUFTRAG|WISSEN|LÖSUNG|ZUSAMMENFASSUNG) ([AWL]\d+)$/;
  var LS_NUMMER = /\bLS\s*(\d{1,2}\.\d{2})\b/;
  function aufzaehlung(t) { return t.length === 1 ? t[0] : t.slice(0, -1).join(', ') + ' und ' + t[t.length - 1]; }
  function seitenPruefen(sections, reihenfolge) {
    var erste = {}, doppelt = {};
    reihenfolge.forEach(function (pid, i) {
      var nr = i + 1;
      if (hat(erste, pid)) { if (!hat(doppelt, pid)) doppelt[pid] = [erste[pid]]; doppelt[pid].push(nr); } else erste[pid] = nr;
    });
    if (Object.keys(doppelt).length) {
      var teile = Object.keys(doppelt).map(function (pid) { return '«' + pid + '» steht auf ' + aufzaehlung(doppelt[pid].map(function (n) { return 'Seite ' + n; })); });
      throw V('Seiten-ID doppelt: ' + teile.join('; ') + '. Jede Seite braucht eine eigene ID, sonst zeigen Verweise und Seitennummern auf zwei Seiten zugleich.');
    }
    var set = new Set(sections);
    sections.forEach(function (s, i) {
      var innen = s.iter().filter(function (n) { return n !== s && set.has(n); });
      if (innen.length) throw V('Seite ' + (i + 1) + ' («' + reihenfolge[i] + '») enthält in sich die Seite «' + (innen[0].attrs.id || '') + '» (section.page in einer anderen Seite): sie würde zweimal erscheinen, als Teil der äusseren und als eigene Seite.');
    });
    sections.forEach(function (s, i) {
      var th = s.elems().some(function (c) { return eq(c.cls, ['thumbs']); }), fuss = s.elems().some(function (c) { return eq(c.cls, ['faden2']); });
      if (th !== fuss) {
        var fehlt = th ? 'Fussleiste' : 'Daumenregister', da = th ? 'Daumenregister' : 'Fussleiste', kl = th ? ['div.faden2', 'das Daumenregister'] : ['div.thumbs', 'die Fussleiste'];
        throw V('Seite ' + (i + 1) + ' («' + reihenfolge[i] + '»): ' + fehlt + ' fehlt (' + kl[0] + '), ' + kl[1] + ' ist da. Beide gehören zusammen auf eine Seite mit Rahmen; die Datei ist hier vielleicht abgeschnitten.');
      }
    });
  }
  function keinRahmen(sections) {
    var n = sections.length;
    return new KeineSeiten(KEIN_DOSSIER + ' ' + n + ' ' + (n === 1 ? 'Seite' : 'Seiten') + ' (section.page) gefunden, aber auf keiner Seite stehen Daumenregister (div.thumbs) und Fussleiste (div.faden2).');
  }
  function bildFehler(e) { for (var i = 0; i < 8 && e; i++) { if (e instanceof BildFehler) return e; e = e.ursache || e.cause; } return null; }
  function bildOrt(e, sections) {
    for (var nr = 0; nr < sections.length; nr++) {
      var s = sections[nr], all = s.iter();
      for (var i = 0; i < all.length; i++) {
        var n = all[i], src = n.tag === 'img' ? n.attrs.src : undefined;
        if (src === undefined || src === null) continue;
        var treff;
        try { treff = e.src !== null ? src === e.src : eq(Array.from(bildAusSrc(src)), Array.from(e.daten)); } catch (x) { treff = false; }
        if (treff) {
          var alt = trim(n.attrs.alt || ''), art = /^data:(image\/[\w.+-]+)/.exec(src), wer = alt ? '«' + alt + '»' : (art ? '(' + art[1] + ')' : 'ohne Beschreibung');
          return V('Seite ' + (nr + 1) + ' («' + s.attrs.id + '»), Bild ' + wer + ': ' + e.grund + '.');
        }
      }
    }
    return V('Bild: ' + e.grund + '.');
  }
  function lsNummer(titel) {
    var m = LS_NUMMER.exec(titel || '');
    if (m) return [m[1], null];
    return [null, { wert: null, grund: 'Der Titel «' + (titel || '') + '» enthält keine Lernsituations-Nummer (Muster «LS 1.05»); meta.ls bleibt leer.' }];
  }
  function zaehleSoll(sections) {
    var kn = []; sections.forEach(function (s) { s.iter().forEach(function (n) { kn.push(n); }); });
    return { seiten: sections.length, text: kn.filter(function (n) { return n.tag === 'textarea'; }).length,
      kaestchen: kn.filter(function (n) { return n.tag === 'input' && (n.attrs.type || '').toLowerCase() === 'checkbox'; }).length,
      verweise: kn.filter(function (n) { return n.tag === 'a' && n.cls.indexOf('pl') >= 0 && (n.attrs.href || '').charAt(0) === '#'; }).length };
  }
  var ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
  function neueDocId() { var b = new Uint8Array(6), s = 'd_'; crypto.getRandomValues(b); for (var i = 0; i < 6; i++) s += ID_ALPHABET.charAt(b[i] % ID_ALPHABET.length); return s; }

  H.istLernpfad = function (htmlText) {
    var t = String(htmlText || '').slice(0, 3000000);
    return /<section[^>]+class\s*=\s*["'][^"']*\bpage\b/i.test(t) && /class\s*=\s*["'][^"']*\b(?:thumbs|faden2)\b/i.test(t);
  };

  H.liesSync = function (htmlText, dateiname, opt) {
    opt = opt || {};
    var duldsam = opt.duldsam !== false;
    var quelle = String(htmlText).replace(/\r\n?/g, '\n');
    var wurzel = parse(quelle), alle = wurzel.iter();
    var htmlKnoten = alle.filter(function (n) { return n.tag === 'html'; })[0] || null;
    var sections = alle.filter(function (n) { return n.tag === 'section' && n.cls.indexOf('page') >= 0; });
    if (!sections.length) throw new KeineSeiten(KEIN_DOSSIER);
    var reihenfolge = sections.map(function (s) { return s.attrs.id || ''; });
    reihenfolge.forEach(function (pid) { if (!/^[A-Za-z0-9]+$/.test(pid)) throw V('Seiten-ID «' + pid + '» ist nicht übernehmbar (nur Buchstaben und Ziffern)'); });
    seitenPruefen(sections, reihenfolge);
    var css = alle.filter(function (n) { return n.tag === 'style'; }).map(function (n) { return n.alltext(); }).join('');
    var regeln = cssRegeln(css), assets = new Assets();
    var k = new Kontext(quelle, assets, reihenfolge, {});
    k.duldsam = duldsam;
    var designArt = 'eigen';
    k.lzlistAbstand = letzterWert(regeln, '.lzlist .lzbar', 'margin-bottom') || '0';
    sections.forEach(function (s) {
      kinder(s).forEach(function (c) {
        if (c.tag === 'div' && c.cls[0] === 'band') {
          var tag = c.elems().filter(function (x) { return eq(x.cls, ['tag']); })[0], m = tag ? BAND_NUMMER.exec(tag.alltext()) : null;
          if (m) k.gedruckt[s.attrs.id] = m[1];
        }
      });
    });
    var zonen, zoneVon, rahmen;
    try { var r = liesRahmenOderFrei(sections, k); zonen = r[0]; zoneVon = r[1]; rahmen = r[2]; }
    catch (e) {
      if (e instanceof KeineSeiten) throw keinRahmen(sections);
      if (e instanceof Verlust && bildFehler(e)) throw bildOrt(bildFehler(e), sections);
      throw e;
    }
    k.zonen = zonen; k.designArt = designArt;
    k.verweiseRechnen = designArt === 'eigen' || k.rahmenArt === 'frei';
    var tocs = {}, bs;
    try {
      sections.forEach(function (s) { if (s.elems().some(function (c) { return eq(c.cls, ['toc']); })) Object.assign(tocs, liesToc(s, k)); });
      bs = bildeSeiten(sections, k, regeln, zoneVon, rahmen, tocs, duldsam);
    } catch (e) {
      if (e instanceof Verlust && bildFehler(e)) throw bildOrt(bildFehler(e), sections);
      throw e;
    }
    var seiten = bs[0], angewandt = bs[1], legacyKlassen = bs[2];
    var titelKnoten = alle.filter(function (n) { return n.tag === 'title'; })[0] || null;
    var stamm = String(dateiname || 'dossier').replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '');
    var titel = titelKnoten ? nurText(titelKnoten) : stamm, ls = lsNummer(titelKnoten ? titel : null);
    var doc = {
      format: 'bsdoc', version: 2, rev: 1, id: opt.docId || neueDocId(), art: 'lernpfad',
      meta: { titel: titel, lang: (htmlKnoten && htmlKnoten.attrs.lang) || 'de-CH', ls: ls[0], klasse: null, schuljahr: null },
      design: designArt, regeln: { version: H.REGELN_VERSION }, zonen: zonen, seiten: seiten
    };
    var bericht = erstelleBericht(doc, legacyKlassen, angewandt, k, k.geduldet, zaehleSoll(sections));
    if (ls[1]) bericht.meta_ls = ls[1];
    var design = pruefeDesign(css), out = {};
    assets.dateien.forEach(function (d, name) { out[name] = { mime: MIME[name.split('.').pop()], b64: b64Von(d) }; });
    design.dateien.forEach(function (d, name) { out[name] = { mime: MIME[name.split('.').pop()], b64: b64Von(d) }; });
    out['design.css'] = { mime: 'text/css', b64: b64Von(utf8(design.css)) };
    return { doc: doc, assets: out, bericht: bericht, css: design.css, geduldet: k.geduldet, design: { art: design.art, bilder: design.zaehler.bilder, unveraendert: design.zaehler.unveraendert, zeichen: design.zaehler.zeichen },
      eigene_symbole: Array.from(k.eigeneSymbole.keys()).sort(), rahmen_grund: k.rahmenGrund, verweise_fremd: k.verweiseFremd };
  };
  H.lies = function (htmlText, dateiname, opt) {
    return new Promise(function (ok, nein) { try { ok(H.liesSync(htmlText, dateiname, opt)); } catch (e) { nein(e); } });
  };

  /* ---------- Kopplung mit den Bausteinarten (48-lp-import-arten.js, lädt vorher und legt die Fabrik ab) ---------- */
  X.Verlust = Verlust; X.V = V; X.Node = Node; X.kinder = kinder; X.leer = leer; X.erwarte = erwarte; X.nurAttrs = nurAttrs; X.nurText = nurText; X.mm = mm; X.laeufe = laeufe; X.text = text;
  X.bildAusSrc = bildAusSrc; X.bildSymbol = bildSymbol; X.pyListe = pyListe; X.pyStr = pyStr; X.eq = eq; X.hat = hat; X.trim = trim; X.lstripHash = lstripHash; X.passt = passt; X.SelektorFehler = SelektorFehler;
  X.ZONEN_IDS = ZONEN_IDS; X.zonenIds = function (k) { return k.zonenIds && k.zonenIds.length ? k.zonenIds : ZONEN_IDS; }; X.serialisiere = serialisiere;
  arten = LW._lpArten(X);
  H._intern = { parse: parse, Node: Node, serialisiere: serialisiere, sha256: sha256hex, cssBefund: cssBefund, markiere: markiere };
})();
