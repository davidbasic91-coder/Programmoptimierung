/* == 43-pdfwerkstatt-renderer.js: PDF-Werkstatt, Seitenvorschau über einen Adapter. Besitzer: Paket «pdfwerkstatt» ==
   LW.pdfwerkstatt.renderer.oeffne(bytes) -> Promise<Dok>; Dok = { art: 'pdfjs' | 'ersatz', seiten,
     bild(n, breitePx) -> Promise<HTMLCanvasElement | null>   (nur pdf.js; Ersatz: null)
     text(n) -> Promise<string>                                (pdf.js: echte Textebene; Ersatz: einfacher Auszug aus dem Inhalt der Seite)
     suche(frage) -> Promise<[{ seite, ausschnitt }] | null>   (nur pdf.js; Ersatz: null)
     schliessen() }
   LW.pdfwerkstatt.renderer.verfuegbar() -> Promise<bool>: ist pdf.js (Mozilla, Apache-2.0) bei der Seite? Es liegt als lib/pdfjs-pdf.min.js
   (ES-Modul, wird mit import() geladen) und lib/pdfjs-worker.min.js (Worker). Fehlt es, arbeitet der Ersatz.
   Der Ersatz liest Text mit einem eigenen kleinen Leser (Operatoren Tj, TJ, ', ", mit ToUnicode oder WinAnsi). Er kennt keine Formular-XObjects
   und keine Schriften mit eigener Zeichenzuordnung ohne ToUnicode. */
(function () {
  'use strict';
  var LW = window.LW, W = LW.pdfwerkstatt = LW.pdfwerkstatt || {}, R = W.renderer = {}, K = W.kern;
  var URL_PDFJS = 'lib/pdfjs-pdf.min.js', URL_WORKER = 'lib/pdfjs-worker.min.js';
  var pdfjs = null, pdfjsVersprechen = null;
  function abs(u) { return new URL(u, document.baseURI).href; }
  /* BUG-17: Liegt pdf.js im Eingebetteten (01-lib-eingebettet.js), kommt es über LW.holeDatei als blob:-Adresse (kein Netz, keine Nebendatei).
     Sonst wie bisher die Datei neben der Seite. */
  function quelle(u) {
    if (!(LW.eingebettet && LW.eingebettet.hat(u))) return Promise.resolve(abs(u));
    return LW.holeDatei(u).then(function (ab) { return URL.createObjectURL(new Blob([ab], { type: 'text/javascript' })); });
  }
  /* Warum es keine Seitenbilder gibt (für die Meldung); null, solange pdf.js da ist oder noch nicht versucht wurde */
  R.grund = null;
  var FEHLT = 'Der Seitenzeichner pdf.js (Datei lib/pdfjs-pdf.min.js) ist in dieser Ausgabe des Lernwerkzeugs nicht dabei. Darum zeigt die PDF-Werkstatt keine Seitenbilder, nur Nummer, Format und Text der Seiten, und die Textsuche geht nicht. Zusammenfügen, Teilen, Drehen und Löschen gehen trotzdem.';
  R.verfuegbar = function () {
    if (!pdfjsVersprechen) {
      pdfjsVersprechen = quelle(URL_PDFJS).then(function (u) { return import(u); }).then(function (m) {
        return quelle(URL_WORKER).then(function (w) { m.GlobalWorkerOptions.workerSrc = w; pdfjs = m; R.grund = null; return true; });
      }).catch(function (e) { console.warn('LW pdf.js nicht verfügbar', e && e.message); R.grund = FEHLT; return false; });
    }
    return pdfjsVersprechen;
  };
  /* Einmal je Sitzung sagen, warum die Vorschau einfacher ist (statt stillem Rückfall) */
  var gemeldet = {};
  function melde(text) {
    if (!text || gemeldet[text]) return;
    gemeldet[text] = true;
    if (LW.ui && LW.ui.toast) LW.ui.toast(text, 'hinweis');
  }
  /* für Tests: Ersatz erzwingen */
  R.erzwingeErsatz = function (an) { R.ersatzErzwungen = !!an; };

  function kopie(bytes) { return bytes.slice(0); }   // pdf.js übernimmt den Puffer; unsere Bytes bleiben heil

  /* ---------- pdf.js ---------- */
  function oeffnePdfjs(bytes) {
    var ladeAuftrag = pdfjs.getDocument({ data: kopie(bytes), isEvalSupported: false, enableScripting: false, useSystemFonts: true });
    return ladeAuftrag.promise.then(function (doc) {
      var textCache = {}, ketten = Promise.resolve(), zu = false;
      function seitenText(n) {
        if (textCache[n]) return textCache[n];
        textCache[n] = doc.getPage(n).then(function (p) { return p.getTextContent(); }).then(function (tc) {
          var z = '', y = null;
          tc.items.forEach(function (it) {
            if (it.str == null) return;
            var yy = it.transform ? Math.round(it.transform[5]) : null;
            if (z && y != null && yy != null && Math.abs(yy - y) > 2) z += '\n'; else if (z && it.str && !/\s$/.test(z) && !/^\s/.test(it.str)) z += ' ';
            z += it.str; if (yy != null) y = yy;
          });
          return z.replace(/[ \t]+\n/g, '\n').trim();
        });
        return textCache[n];
      }
      var dok = {
        art: 'pdfjs', seiten: doc.numPages,
        bild: function (n, breite) {
          // Seiten werden nacheinander gezeichnet (ein Auftrag nach dem anderen), das hält den Speicher klein
          var auftrag = ketten.then(function () {
            if (zu) return null;
            return doc.getPage(n).then(function (p) {
              var v1 = p.getViewport({ scale: 1 }), skala = Math.max(0.1, (breite || 240) / v1.width), v = p.getViewport({ scale: skala });
              var c = document.createElement('canvas'); c.width = Math.ceil(v.width); c.height = Math.ceil(v.height);
              return p.render({ canvasContext: c.getContext('2d'), canvas: c, viewport: v }).promise.then(function () { return c; });
            });
          });
          ketten = auftrag.catch(function () { /* der nächste Auftrag läuft trotzdem */ });
          return auftrag;
        },
        text: seitenText,
        suche: function (frage) {
          var q = String(frage || '').trim().toLowerCase(); if (!q) return Promise.resolve([]);
          var treffer = [], p = Promise.resolve();
          for (var i = 1; i <= doc.numPages; i++) (function (n) {
            p = p.then(function () { return seitenText(n); }).then(function (t) {
              var tl = t.toLowerCase(), pos = 0, k;
              while (treffer.length < 200 && (k = tl.indexOf(q, pos)) >= 0) {
                var a = Math.max(0, k - 30), b = Math.min(t.length, k + q.length + 30);
                treffer.push({ seite: n, ausschnitt: (a > 0 ? '…' : '') + t.slice(a, b).replace(/\s+/g, ' ') + (b < t.length ? '…' : '') });
                pos = k + q.length;
              }
            });
          })(i);
          return p.then(function () { return treffer; });
        },
        schliessen: function () { zu = true; try { doc.destroy(); } catch (e) { /* egal */ } }
      };
      return dok;
    });
  }

  /* ---------- Ersatz: Text aus dem Inhalt der Seite ---------- */
  function tokens(s) {   // Inhaltsstrom -> Liste aus { t: 's'|'h'|'n'|'z'|'a'|'o', w }
    var aus = [], i = 0, n = s.length;
    function leer(c) { return c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0'; }
    function trenn(c) { return leer(c) || '()<>[]{}/%'.indexOf(c) >= 0; }
    while (i < n) {
      var c = s[i];
      if (leer(c)) { i++; continue; }
      if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
      if (c === '(') {
        var tief = 1, b = ''; i++;
        while (i < n && tief) {
          c = s[i];
          if (c === '\\') {
            var d = s[i + 1];
            if (d >= '0' && d <= '7') { var o = d; i++; if (s[i + 1] >= '0' && s[i + 1] <= '7') { o += s[++i]; if (s[i + 1] >= '0' && s[i + 1] <= '7') o += s[++i]; } b += String.fromCharCode(parseInt(o, 8) & 255); i++; continue; }
            var m = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
            if (d === '\r' || d === '\n') { i += (d === '\r' && s[i + 2] === '\n') ? 3 : 2; continue; }
            b += d in m ? m[d] : d; i += 2; continue;
          }
          if (c === '(') tief++; else if (c === ')') { tief--; if (!tief) { i++; break; } }
          b += c; i++;
        }
        aus.push({ t: 's', w: b }); continue;
      }
      if (c === '<' && s[i + 1] === '<') { i += 2; aus.push({ t: 'o', w: '<<' }); continue; }
      if (c === '>' && s[i + 1] === '>') { i += 2; aus.push({ t: 'o', w: '>>' }); continue; }
      if (c === '<') {
        var e = s.indexOf('>', i), hx = s.slice(i + 1, e < 0 ? n : e).replace(/[^0-9a-fA-F]/g, ''); if (hx.length % 2) hx += '0';
        var bb = ''; for (var k = 0; k < hx.length; k += 2) bb += String.fromCharCode(parseInt(hx.substr(k, 2), 16));
        aus.push({ t: 's', w: bb }); i = e < 0 ? n : e + 1; continue;
      }
      if (c === '[' || c === ']') { aus.push({ t: 'a', w: c }); i++; continue; }
      if (c === '{' || c === '}' || c === ')' || c === '>') { i++; continue; }
      var j = i + 1; while (j < n && !trenn(s[j])) j++;
      var wort = s.slice(i, j); i = j;
      if (c === '/') aus.push({ t: 'n', w: wort.slice(1) });
      else if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(wort)) aus.push({ t: 'z', w: parseFloat(wort) });
      else aus.push({ t: 'o', w: wort });
    }
    return aus;
  }
  var WIN = { 128: 0x20AC, 130: 0x201A, 131: 0x192, 132: 0x201E, 133: 0x2026, 134: 0x2020, 135: 0x2021, 136: 0x2C6, 137: 0x2030, 138: 0x160, 139: 0x2039, 140: 0x152, 142: 0x17D,
    145: 0x2018, 146: 0x2019, 147: 0x201C, 148: 0x201D, 149: 0x2022, 150: 0x2013, 151: 0x2014, 152: 0x2DC, 153: 0x2122, 154: 0x161, 155: 0x203A, 156: 0x153, 158: 0x17E, 159: 0x178 };
  function winAnsi(code) { return WIN[code] ? String.fromCharCode(WIN[code]) : String.fromCharCode(code); }
  function toUni(strom) {   // ToUnicode-CMap -> { karte: {code: text}, bytes: 1|2 }
    var C = window.PDFLib, txt; try { txt = new TextDecoder('latin1').decode(C.decodePDFRawStream(strom).decode()); } catch (e) { return null; }
    var karte = {}, bytes = 1;
    function hexText(h) { var s = ''; for (var i = 0; i + 3 < h.length + 1; i += 4) s += String.fromCharCode(parseInt(h.substr(i, 4), 16)); return s; }
    var cr = /begincodespacerange\s*<([0-9a-fA-F]+)>/.exec(txt); if (cr) bytes = cr[1].length / 2;
    (txt.match(/beginbfchar[\s\S]*?endbfchar/g) || []).forEach(function (blk) {
      var re = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g, m; while ((m = re.exec(blk))) karte[parseInt(m[1], 16)] = hexText(m[2]);
    });
    (txt.match(/beginbfrange[\s\S]*?endbfrange/g) || []).forEach(function (blk) {
      var re = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<([0-9a-fA-F]+)>|\[([^\]]*)\])/g, m;
      while ((m = re.exec(blk))) {
        var a = parseInt(m[1], 16), b = Math.min(parseInt(m[2], 16), a + 65535);
        if (m[4]) { var s0 = hexText(m[4]), last = s0.charCodeAt(s0.length - 1); for (var c = a; c <= b; c++) karte[c] = s0.slice(0, -1) + String.fromCharCode(last + c - a); }
        else { var li = (m[5].match(/<([0-9a-fA-F]+)>/g) || []); for (var q = 0; q < li.length && a + q <= b; q++) karte[a + q] = hexText(li[q].slice(1, -1)); }
      }
    });
    return { karte: karte, bytes: bytes };
  }
  function ascend(node, schluessel, tiefe) {
    var C = window.PDFLib;
    while (node && (tiefe = (tiefe || 0) + 1) < 40) {
      var v = node.lookup(C.PDFName.of(schluessel)); if (v) return v;
      node = node.lookup(C.PDFName.of('Parent'), C.PDFDict);
    }
    return null;
  }
  /* -> Text der Seite n (1-basiert) aus dem Inhalt der Seite */
  function seitenTextErsatz(pdf, n) {
    var C = window.PDFLib, seite = pdf.getPage(n - 1), node = seite.node, res = ascend(node, 'Resources');
    var schriften = res instanceof C.PDFDict ? res.lookupMaybe(C.PDFName.of('Font'), C.PDFDict) : null, fcache = {};
    function schrift(nm) {
      if (fcache[nm] !== undefined) return fcache[nm];
      var fd = schriften && schriften.lookupMaybe(C.PDFName.of(nm), C.PDFDict), r = { zwei: false, karte: null };
      if (fd) {
        var st = String(fd.get(C.PDFName.of('Subtype')));
        var tu = fd.lookup(C.PDFName.of('ToUnicode')); if (tu && tu.dict) { var u = toUni(tu); if (u) { r.karte = u.karte; r.zwei = u.bytes === 2; } }
        if (st === '/Type0') r.zwei = true;
      }
      return (fcache[nm] = r);
    }
    var ct = node.lookup(C.PDFName.of('Contents')), teile = [];
    function sammle(x) {
      if (!x) return;
      if (x instanceof C.PDFArray) { for (var i = 0; i < x.size(); i++) sammle(x.lookup(i)); return; }
      if (x && x.dict) { try { teile.push(new TextDecoder('latin1').decode(C.decodePDFRawStream(x).decode())); } catch (e) { /* Strom nicht lesbar */ } }
    }
    sammle(ct);
    var tk = tokens(teile.join('\n')), aus = '', f = { zwei: false, karte: null }, stapel = [];
    function zeichen(w) {
      var s = '';
      if (f.zwei) { for (var i = 0; i + 1 < w.length; i += 2) { var c = w.charCodeAt(i) * 256 + w.charCodeAt(i + 1); s += f.karte && f.karte[c] != null ? f.karte[c] : ''; } }
      else for (var j = 0; j < w.length; j++) { var cc = w.charCodeAt(j); s += f.karte && f.karte[cc] != null ? f.karte[cc] : winAnsi(cc); }
      return s;
    }
    function zeile() { if (aus && !/\n$/.test(aus)) aus += '\n'; }
    for (var i = 0; i < tk.length; i++) {
      var t = tk[i];
      if (t.t !== 'o') { stapel.push(t); if (stapel.length > 64) stapel.shift(); continue; }
      var op = t.w, s1 = stapel[stapel.length - 1];
      if (op === 'BI') { while (i < tk.length && !(tk[i].t === 'o' && tk[i].w === 'EI')) i++; stapel = []; continue; }
      if (op === 'Tf') { var nm = stapel[stapel.length - 2]; if (nm && nm.t === 'n') f = schrift(nm.w); }
      else if (op === 'Tj' && s1 && s1.t === 's') aus += zeichen(s1.w);
      else if (op === 'TJ') {
        var k = stapel.length - 1, arr = [];
        while (k >= 0 && !(stapel[k].t === 'a' && stapel[k].w === '[')) k--;
        arr = stapel.slice(k + 1);
        arr.forEach(function (e) { if (e.t === 's') aus += zeichen(e.w); else if (e.t === 'z' && e.w < -250 && aus && !/\s$/.test(aus)) aus += ' '; });
      } else if (op === "'" || op === '"') { zeile(); if (s1 && s1.t === 's') aus += zeichen(s1.w); }
      else if (op === 'T*' || op === 'ET' || op === 'BT') zeile();
      else if (op === 'Td' || op === 'TD') { var ty = stapel[stapel.length - 1]; if (ty && ty.t === 'z' && Math.abs(ty.w) > 0.01) zeile(); else if (aus && !/\s$/.test(aus)) aus += ' '; }
      else if (op === 'Tm') zeile();
      stapel = [];
    }
    return aus.replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
  }
  R.ersatzText = function (bytes, n) { return K.lade(bytes).then(function (pdf) { return seitenTextErsatz(pdf, n); }); };
  function oeffneErsatz(bytes) {
    return K.lade(bytes).then(function (pdf) {
      var cache = {};
      return {
        art: 'ersatz', seiten: pdf.getPageCount(),
        bild: function () { return Promise.resolve(null); },
        text: function (n) { if (cache[n] == null) { try { cache[n] = seitenTextErsatz(pdf, n); } catch (e) { cache[n] = ''; } } return Promise.resolve(cache[n]); },
        suche: function () { return Promise.resolve(null); },
        schliessen: function () {}
      };
    });
  }
  R.oeffne = function (bytes) {
    if (R.ersatzErzwungen) return oeffneErsatz(bytes);
    return R.verfuegbar().then(function (ok) {
      if (!ok) return oeffneErsatz(bytes).then(function (d) { d.grund = R.grund; melde(R.grund); return d; });
      return oeffnePdfjs(bytes).catch(function (e) {
        console.warn('LW pdf.js konnte die Datei nicht zeichnen', e && e.message);
        var g = 'pdf.js konnte die Seiten dieser Datei nicht zeichnen. Du siehst darum nur Nummer, Format und Text der Seiten.';
        return oeffneErsatz(bytes).then(function (d) { d.grund = g; melde(g); return d; });
      });
    });
  };
})();
