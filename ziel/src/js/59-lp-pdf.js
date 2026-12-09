/* == 59-lp-pdf.js: PDF-Treue für Lernpfad-Dossiers (LW.lpPdf, Paket P). Spezifikation: docs/LERNPFAD-SPEZ.md ==
   Der PDF-Weg (40-export-pdf.js) misst das DOM und setzt Text, Farbflächen und Linien. Die Seiten eines Lernpfad-Dossiers brauchen mehr:
   Hintergrundbilder, Verläufe, runde Ecken, Schatten, gestrichelte Rahmen, SVG-Symbole, Kreise, gedrehtes Register (vertikaler Text).
   Darum entsteht je Seite eine «Unterlage»: die Seite ohne Text (der Text bleibt echter, auswählbarer Text im PDF), vom Browser als Bild
   gerechnet (SVG mit foreignObject, die passenden CSS-Regeln und die Schriften eingebettet) und unter den Text gelegt. Nur das gedrehte
   Register (vertikaler Text) steht im Bild. Schrift Questrial ist als TrueType im PDF eingebettet (fette Schnitte als Kontur wie im Browser).
   Haken im Kern (40-export-pdf.js, je ein kommentierter Einzeiler «Lernpfad»):
     messeSeite   -> LW.lpPdf.vorbereiten(s, seite, doc, behaelter)   (vor dem Messen; liefert die Beschreibung der Unterlage oder null)
     stilVon      -> LW.lpPdf.stil(elem, cs, st)                      (Schrift Questrial, fetter Schnitt, Schriftmasse)
     Schriftliste -> LW.lpPdf.schrift(schluessel, pdf)                (Promise der eingebetteten Schrift oder null)
     baueDokument -> LW.lpPdf.einbetten(pdf, messungen, extra)        (Promise: Unterlagen ALLER Seiten in einem Aufruf rechnen und einbetten)
     zeichneSeite -> LW.lpPdf.zeichne(page, d, extra)                 (Unterlage als unterste Ebene)
   Ohne Lernpfad-Dokument tut jeder Haken nichts. Keine Bibliothek ausser pdf-lib/fontkit des Kerns. */
(function () {
  'use strict';
  var LW = window.LW;
  var X = LW.lpPdf = {};
  X.skala = 2;            // Pixel der Unterlage je CSS-Pixel (2 = 192 dpi)
  X.parallel = 3;         // so viele Unterlagen gleichzeitig rechnen

  var SVGNS = 'http://www.w3.org/2000/svg';
  var QUESTRIAL = 'schriften/questrial/Questrial-Regular.ttf';
  var schriftBytes = {};
  function bytesVon(url) {
    if (!schriftBytes[url]) schriftBytes[url] = LW.holeDatei(url).then(function (ab) { return new Uint8Array(ab); }).catch(function (e) { delete schriftBytes[url]; throw e; });
    return schriftBytes[url];
  }
  function base64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function erstesFamilie(cs) { return String(cs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim().toLowerCase(); }

  /* ---------- Schrift Questrial im PDF ---------- */
  var questrial = null;   // Promise { sfnt: Bytes, asc, desc }
  function questrialDaten() {
    if (!questrial) questrial = bytesVon(QUESTRIAL).then(function (b) {
      var dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = dv.getUint16(4), asc = 800, desc = -200, upm = 1000;
      for (var i = 0; i < n; i++) {
        var tag = String.fromCharCode(b[12 + 16 * i], b[13 + 16 * i], b[14 + 16 * i], b[15 + 16 * i]), off = dv.getUint32(12 + 16 * i + 8);
        if (tag === 'hhea') { asc = dv.getInt16(off + 4); desc = dv.getInt16(off + 6); }
        if (tag === 'head') upm = dv.getUint16(off + 18);
      }
      return { sfnt: b, asc: asc, desc: desc, upm: upm };
    }).catch(function (e) { questrial = null; throw e; });
    return questrial;
  }
  /* Metrik von Questrial für den Kern (Baseline aus Zeilenhöhe); vor dem Messen geladen, damit stil() sie sofort hat */
  var metrikQ = null;

  X.stil = function (elem, cs, st) {
    if (erstesFamilie(cs) !== 'questrial' || !metrikQ) return;
    st.fam = 'q';
    st.fett = false;                                   // Questrial hat nur einen Schnitt: «fett» zeichnet der Browser (und hier die Kontur) künstlich
    st.fb = (parseInt(cs.fontWeight, 10) || 400) >= 600;
    st.met = metrikQ;
    st.kursiv = false;
  };
  X.istSchrift = function (k) { return k.length > 2 && k.charAt(2) === 'q'; };
  X.schrift = function (k, pdf) {
    if (!X.istSchrift(k)) return null;
    return questrialDaten().then(function (q) { return pdf.embedFont(q.sfnt, { subset: true }); });
  };
  /* Künstlich fett: Text mit Füllung und Kontur in der Textfarbe (Strichstärke etwa wie Skia) */
  X.fett = function (st, size) {
    var L = window.PDFLib, c = st.col;
    return [L.setStrokingRgbColor(c.r, c.g, c.b), L.setLineWidth(size / 24), L.setTextRenderingMode(L.TextRenderingMode.FillAndOutline)];
  };
  X.vorladen = function () { return questrialDaten().then(function (q) { metrikQ = { asc: q.asc, desc: q.desc }; }, function () { metrikQ = null; }); };
  X.vorladen();   // früh holen: stil() arbeitet synchron

  /* ---------- Unterlage: Seite ohne Text als Bild ---------- */
  var cssCache = null;    // { doc: Stand, regeln: [{ text, tok: [Kennungen] }] }
  function kennungen(sel) {
    var s = String(sel).replace(/:(not|is|where|has)\([^)]*\)/g, '').replace(/::?(before|after|marker|first-line|first-letter|selection|placeholder)/g, '');
    var m = s.match(/[.#][\w-]+/g) || [];
    return m.map(function (t) { return t.slice(1); });
  }
  function regelnLesen() {
    var anz = 0, bl = [];
    Array.prototype.forEach.call(document.styleSheets, function (sh) { try { anz += sh.cssRules.length; bl.push(sh); } catch (e) { /* fremdes Blatt */ } });
    if (cssCache && cssCache.anz === anz) return cssCache.regeln;
    var regeln = [];
    bl.forEach(function (sh) {
      Array.prototype.forEach.call(sh.cssRules, function (r) {
        if (r.type !== 1) return;   // nur Stilregeln (keine @media, @font-face, @keyframes)
        if (/^\s*(html|body)\b/.test(r.selectorText) && r.selectorText.indexOf(',') < 0) return;
        regeln.push({ text: r.cssText, tok: kennungen(r.selectorText) });
      });
    });
    cssCache = { anz: anz, regeln: regeln };
    return regeln;
  }
  function stilDerSeite(menge) {
    var out = [];
    regelnLesen().forEach(function (r) { for (var i = 0; i < r.tok.length; i++) if (!menge[r.tok[i]]) return; out.push(r.text); });
    return out.join('\n');
  }
  function xmlText(t) { return String(t).replace(/\]\]>/g, ']]]]><![CDATA[>'); }

  /* Beschreibung der Unterlage. Nebenwirkung: s verliert Hintergründe, Rahmenfarben und Schatten (das Bild trägt sie) und die
     gedrehten Register-Texte (stehen im Bild). Grossbuchstaben (text-transform) werden zu echten Grossbuchstaben (der Kern setzt den Text, nicht die CSS-Regel). */
  X.vorbereiten = function (s, seite, doc, behaelter) {
    if (!(doc && doc.lernpfad && seite && seite.lp)) return null;
    var sr = s.getBoundingClientRect();
    if (!(sr.width > 1 && sr.height > 1)) return null;
    // Seitenmarke «Titelseite», «Teil 4 · Auftakt»: im Original ausgeblendet (display none), nur eine Hilfe im Editor
    Array.prototype.forEach.call(s.querySelectorAll('.page-label'), function (e) { e.remove(); });
    // Grossschreibung
    var tw = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), n, cache = new Map();
    while ((n = tw.nextNode())) {
      var p = n.parentNode, tt = cache.get(p);
      if (tt === undefined) { tt = getComputedStyle(p).textTransform; cache.set(p, tt); }
      if (tt === 'uppercase' && /\S/.test(n.nodeValue)) n.nodeValue = n.nodeValue.toUpperCase();
      else if (tt === 'lowercase' && /\S/.test(n.nodeValue)) n.nodeValue = n.nodeValue.toLowerCase();
    }
    var alle = [s].concat(Array.prototype.slice.call(s.querySelectorAll('*')));
    var klon = s.cloneNode(true), kalle = [klon].concat(Array.prototype.slice.call(klon.querySelectorAll('*')));
    var menge = { 'lw-pdf-mess': true }, fam = {}, pseudo = [], zaehler = 0, gedreht = [];
    alle.forEach(function (e, i) {
      var k = kalle[i], cs = getComputedStyle(e);
      if (e.id) menge[e.id] = true;
      if (e.classList) Array.prototype.forEach.call(e.classList, function (c) { menge[c] = true; });
      // Schrift-Familien der Elemente mit eigenem Text
      for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && /\S/.test(c.nodeValue)) { fam[erstesFamilie(cs)] = 1; break; }
      // Inhalte von ::before, ::after und Listenzeichen: ihre Farbe bleibt sichtbar, auch wenn der Text des Elements verschwindet
      var kenn = function () { if (!k.hasAttribute('data-lpp')) k.setAttribute('data-lpp', ++zaehler); return k.getAttribute('data-lpp'); };
      ['::before', '::after'].forEach(function (ps) {
        var pc = getComputedStyle(e, ps), ct = pc.content;
        if (ct && ct !== 'none' && ct !== 'normal') pseudo.push('[data-lpp="' + kenn() + '"]' + ps + '{color:' + pc.color + '!important;-webkit-text-fill-color:' + pc.color + '!important}');
      });
      if (cs.display === 'list-item' && cs.listStyleType !== 'none') pseudo.push('[data-lpp="' + kenn() + '"]::marker{color:' + cs.color + '!important;-webkit-text-fill-color:' + cs.color + '!important}');
      // SVG-Symbole zeichnen mit currentColor: Farbe im Bild festhalten
      if (e.namespaceURI === SVGNS && e.localName === 'svg') k.setAttribute('style', (k.getAttribute('style') || '') + ';color:' + cs.color + '!important');
      // Gedrehter Text (vertikales Register): bleibt im Bild, im PDF kein zweiter Text
      if (cs.writingMode && cs.writingMode.indexOf('vertical') === 0) {
        var oben = e.parentNode && getComputedStyle(e.parentNode).writingMode;
        if (oben && oben.indexOf('vertical') === 0) return;   // nur die Wurzel der gedrehten Gruppe
        gedreht.push(i);
      }
    });
    // Elemente in gedrehten Gruppen: Textfarbe im Bild festhalten, im PDF unsichtbar machen
    gedreht.forEach(function (i) {
      var e = alle[i];
      [e].concat(Array.prototype.slice.call(e.querySelectorAll('*'))).forEach(function (d) {
        var k = kalle[alle.indexOf(d)], c = getComputedStyle(d).color;
        k.setAttribute('style', (k.getAttribute('style') || '') + ';color:' + c + '!important;-webkit-text-fill-color:' + c + '!important');
      });
      e.style.visibility = 'hidden';
    });
    klon.classList.add('lw-lpp-k');
    var css = stilDerSeite(menge);
    var wrap = getComputedStyle(behaelter);
    var rahmenStil = 'position:relative;left:0;top:0;width:' + sr.width + 'px;height:' + sr.height + 'px;font-family:' + wrap.fontFamily.replace(/"/g, "'") + ';font-size:' + wrap.fontSize + ';line-height:' + wrap.lineHeight + ';color:' + wrap.color + ';zoom:1;pointer-events:none;';
    var teile = [
      '<svg xmlns="' + SVGNS + '" width="' + sr.width + '" height="' + sr.height + '" viewBox="0 0 ' + sr.width + ' ' + sr.height + '"><foreignObject x="0" y="0" width="100%" height="100%">',
      '<div xmlns="http://www.w3.org/1999/xhtml" class="lw-pdf-mess" style="' + rahmenStil + '">',
      '<style>/*LPP-SCHRIFTEN*/<![CDATA[', xmlText(css), '\n', xmlText(pseudo.join('\n')),
      '\n.lw-lpp-k,.lw-lpp-k :not(svg):not(svg *){color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;caret-color:transparent!important}',
      '\n.lw-lpp-k svg text,.lw-lpp-k svg tspan{fill:transparent!important;stroke:none!important}',
      '\n.lw-lpp-k,.lw-lpp-k *{animation:none!important;transition:none!important}',
      ']]></style>', new XMLSerializer().serializeToString(klon).replace(/^<([a-z0-9]+) xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/i, '<$1'), '</div></foreignObject></svg>'
    ];
    // Im PDF-Weg trägt s nur noch Text: Flächen, Rahmenfarben, Schatten fallen weg (das Bild zeigt sie)
    var st = behaelter.querySelector('#lw-lpp-roh');
    if (!st) { st = document.createElement('style'); st.id = 'lw-lpp-roh'; st.textContent = '.lw-lpp-roh,.lw-lpp-roh *,.lw-lpp-roh *::before,.lw-lpp-roh *::after{background:none!important;border-color:transparent!important;box-shadow:none!important;outline-color:transparent!important;text-shadow:none!important}'; behaelter.appendChild(st); }
    s.classList.add('lw-lpp-roh');
    return { svg: teile.join(''), b: sr.width, h: sr.height, fam: Object.keys(fam) };
  };

  /* ---------- Rechnen ---------- */
  function schriftCss(fam) {
    var teile = [];
    if (fam.indexOf('questrial') >= 0) teile.push(bytesVon(QUESTRIAL).then(function (b) { return '@font-face{font-family:Questrial;src:url(data:font/ttf;base64,' + base64(b) + ') format("truetype");font-weight:400;font-style:normal}'; }, function () { return ''; }));
    if (fam.indexOf('inter') >= 0 || fam.indexOf('century gothic') >= 0) {
      [['schriften/InterVariable.woff2', 'normal'], ['schriften/InterVariable-Italic.woff2', 'italic']].forEach(function (f) {
        teile.push(bytesVon(f[0]).then(function (b) { return ['Inter', 'Century Gothic'].map(function (n) { return '@font-face{font-family:"' + n + '";src:url(data:font/woff2;base64,' + base64(b) + ') format("woff2");font-weight:100 900;font-style:' + f[1] + '}'; }).join(''); }, function () { return ''; }));
      });
    }
    return Promise.all(teile).then(function (l) { return l.join('\n'); });
  }
  function bildAusSvg(svg, b, h) {
    return new Promise(function (ok, fehl) {
      // data:-Adresse, nicht blob: (ein SVG von einer blob:-Adresse macht die Leinwand «verunreinigt», toBlob ginge nicht)
      var url = 'data:image/svg+xml;base64,' + base64(new TextEncoder().encode(svg)), img = new Image();
      img.onload = function () { try { zeichne(); } catch (e) { fehl(e); } };
      function zeichne() {
        var cv = document.createElement('canvas'), sk = X.skala;
        cv.width = Math.max(1, Math.round(b * sk)); cv.height = Math.max(1, Math.round(h * sk));
        var g = cv.getContext('2d'); g.drawImage(img, 0, 0, cv.width, cv.height);
        cv.toBlob(function (png) {
          if (!png) return fehl(new Error('leer'));
          var lies = function (bl) { return bl.arrayBuffer().then(function (ab) { return new Uint8Array(ab); }); };
          if (png.size < 300000) return lies(png).then(function (bytes) { ok({ bytes: bytes, mime: 'image/png' }); }, fehl);
          // Fotos und Verläufe: JPEG ist viel kleiner (die Unterlage hat keinen Text, nur weiche Flächen und Bilder)
          var c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height;
          var g2 = c2.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, c2.width, c2.height); g2.drawImage(cv, 0, 0);
          c2.toBlob(function (jp) { (jp && jp.size < png.size ? lies(jp).then(function (bytes) { return { bytes: bytes, mime: 'image/jpeg' }; }) : lies(png).then(function (bytes) { return { bytes: bytes, mime: 'image/png' }; })).then(ok, fehl); }, 'image/jpeg', 0.9);
        }, 'image/png');
      }
      img.onerror = function () { fehl(new Error('Unterlage nicht lesbar')); };
      img.src = url;
    });
  }
  /* Einmal je PDF für alle Seiten (40-export-pdf.js, BUG-20/PERF-14): faceCache und X.parallel gelten über alle Seiten.
     Rückgabe: Promise der Anzahl Seiten, deren Unterlage nicht entstand (auch in X.letzterFehler); der Kern meldet sie im Bericht. */
  X.einbetten = function (pdf, messungen, extra) {
    extra.raster = new Map();
    X.letzterFehler = 0;
    var liste = messungen.filter(function (m) { return m && m.raster; });
    if (!liste.length) return Promise.resolve(0);
    var i = 0, fehler = 0, faceCache = {};
    function eins() {
      if (i >= liste.length) return Promise.resolve();
      var m = liste[i++], r = m.raster, key = r.fam.slice().sort().join('|');
      var sc = faceCache[key] || (faceCache[key] = schriftCss(r.fam));
      return sc.then(function (face) {
        return bildAusSvg(r.svg.replace('/*LPP-SCHRIFTEN*/', '').replace('<![CDATA[', '<![CDATA[' + face + '\n'), r.b, r.h);
      }).then(function (p) {
        return (p.mime === 'image/jpeg' ? pdf.embedJpg(p.bytes) : pdf.embedPng(p.bytes)).then(function (img) { extra.raster.set(m, img); });
      }).catch(function (e) { fehler++; console.warn('LW PDF Lernpfad-Unterlage', e); }).then(function () { r.svg = null; return eins(); });
    }
    var l = []; for (var k = 0; k < X.parallel; k++) l.push(eins());
    return Promise.all(l).then(function () { X.letzterFehler = fehler; return fehler; });
  };
  X.zeichne = function (page, d, extra) {
    var img = d && extra && extra.raster && extra.raster.get(d);
    if (img) page.drawImage(img, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  };
})();
