/* == 40-export-pdf.js: PDF und Broschüre (W38/P28). Besitzer: Paket «PDF und Broschüre» ==
   Das PDF entsteht aus den Positionen im DOM: jede Seite wird frisch dargestellt (LW.editor.rendereSeite), jedes Wort vermessen
   und an seiner Stelle als echter Text gesetzt. Zeilenumbrüche sind darum genau wie am Bildschirm.
   Bilder (Blocktyp «bild») werden an ihrer Stelle eingesetzt, Ausfüllfelder (Blocktyp «feld») als Kasten oder, beim ausfüllbaren PDF, als echte
   Formularfelder. Zeichen, die Inter nicht hat (Emoji), kommen als kleines Bild hinein und werden gemeldet. LW.pdf.bytes(doc, { art }) für andere Module.
   Etappe 4: gezeichnet wird Ebene für Ebene (Hintergrund, Masterelemente, Rahmen in Stapelfolge, Foliennummer, Kopf- und Fusszeile). Objekte
   (freie Bilder, Formen …) kommen über LW.objekte.alsPng als Bild hinein, gedrehte Rahmen (auch Textrahmen) werden um ihre Mitte gedreht, Links und
   Sprünge an Objekten werden zu anklickbaren Flächen.
   Bibliotheken (pdf-lib, fontkit) werden erst beim Export geladen. Die Schrift Inter liegt als WOFF2 vor; ein PDF braucht TrueType.
   Darum wird die WOFF2-Datei hier in eine TrueType-Schrift umgebaut (Regular, Fett als echte Instanz der variablen Schrift, Kursiv). */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui, E = LW.editor;
  var URL_PDFLIB = 'lib/pdf-lib.min.js'   /* pdf-lib 1.17.1, liegt bei der Seite (kein Netz nötig) */;
  var URL_FONTKIT = 'lib/fontkit.umd.min.js'   /* @pdf-lib/fontkit 1.1.1 */;
  var MM = 72 / 25.4;                     // pt je mm
  var PDF = LW.pdf = { laeuft: false };

  /* ======================= Schrift: WOFF2 -> TrueType ======================= */
  /* fontkit entpackt WOFF2, baut die Glyphen aber nicht als Bytes zurück. Hier werden die Umrisse wieder als glyf/loca geschrieben.
     gewicht (z. B. 700): die Umrisse werden mit den Variationsdaten (gvar, HVAR) der variablen Schrift verschoben. */
  function woff2ZuTtf(bytes, gewicht) {
    var fk = window.fontkit.create(bytes), i;
    fk._decompress();
    var puffer = fk.stream.buffer, tabs = fk.directory.tables, n = fk.numGlyphs;
    fk._transformGlyfTable();
    var proc = null, fkv = null;
    if (gewicht) {
      fkv = window.fontkit.create(bytes);
      fkv.variationCoords = fkv.fvar.axis.map(function (a) { return a.axisTag.trim() === 'wght' ? Math.max(a.minValue, Math.min(a.maxValue, gewicht)) : a.defaultValue; });
      proc = fkv._variationProcessor;
    }
    var vorbild = null;
    fk._transformedGlyphs.forEach(function (g) { if (!vorbild && g.points && g.points.length) vorbild = g.points[0]; });
    function punkt(x, y, an) { var p = vorbild.copy(); p.x = x; p.y = y; p.onCurve = !!an; p.endContour = true; return p; }
    function phantome() { return [punkt(0, 0), punkt(0, 0), punkt(0, 0), punkt(0, 0)]; }
    var gl = fk._transformedGlyphs.map(function (g, id) {
      if (g.numberOfContours > 0 && g.points && g.points.length) {
        var pts = g.points.map(function (p) { return p.copy(); });
        if (proc) { var alle = pts.concat(phantome()); proc.transformPoints(id, alle); pts = alle.slice(0, pts.length); }
        return { pts: pts };
      }
      if (g.numberOfContours < 0 && g.components && g.components.length) {
        var komp = g.components.map(function (c) { return { id: c.glyphID, dx: c.dx, dy: c.dy, sx: c.scaleX, sy: c.scaleY, s01: c.scale01, s10: c.scale10 }; });
        if (proc) {
          var al = komp.map(function (c) { return punkt(c.dx, c.dy, true); }).concat(phantome()); proc.transformPoints(id, al);
          komp.forEach(function (c, k) { c.dx = al[k].x; c.dy = al[k].y; });
        }
        return { komp: komp };
      }
      return {};
    });
    var boxen = {};
    function box(id, tiefe) {
      if (boxen[id]) return boxen[id];
      var g = gl[id], b = [0, 0, 0, 0];
      if (g.pts) {
        b = [1e9, 1e9, -1e9, -1e9];
        g.pts.forEach(function (p) { b[0] = Math.min(b[0], p.x); b[2] = Math.max(b[2], p.x); b[1] = Math.min(b[1], p.y); b[3] = Math.max(b[3], p.y); });
      } else if (g.komp && (tiefe || 0) < 8) {
        b = [1e9, 1e9, -1e9, -1e9];
        g.komp.forEach(function (c) {
          var cb = box(c.id, (tiefe || 0) + 1), sx = c.sx == null ? 1 : c.sx, sy = c.sy == null ? 1 : c.sy;
          b[0] = Math.min(b[0], cb[0] * sx + c.dx); b[2] = Math.max(b[2], cb[2] * sx + c.dx); b[1] = Math.min(b[1], cb[1] * sy + c.dy); b[3] = Math.max(b[3], cb[3] * sy + c.dy);
        });
        if (b[0] > b[2]) b = [0, 0, 0, 0];
      }
      return (boxen[id] = b.map(Math.round));
    }
    var teile = [], offs = [0], laenge = 0;
    var f214 = function (v) { return Math.round(v * 16384); };
    for (i = 0; i < n; i++) {
      var g = gl[i], b = null, o, bb;
      if (g.pts) {
        var ends = [], fl = [], xs = [], ys = [], px = 0, py = 0;
        bb = box(i);
        g.pts.forEach(function (p, k) {
          if (p.endContour) ends.push(k);
          var f = p.onCurve ? 1 : 0, dx = p.x - px, dy = p.y - py;
          if (dx === 0) f |= 0x10; else if (Math.abs(dx) < 256) { f |= 0x02 | (dx > 0 ? 0x10 : 0); xs.push([1, Math.abs(dx)]); } else xs.push([2, dx]);
          if (dy === 0) f |= 0x20; else if (Math.abs(dy) < 256) { f |= 0x04 | (dy > 0 ? 0x20 : 0); ys.push([1, Math.abs(dy)]); } else ys.push([2, dy]);
          fl.push(f); px = p.x; py = p.y;
        });
        var len = 10 + ends.length * 2 + 2 + fl.length;
        xs.forEach(function (c) { len += c[0]; }); ys.forEach(function (c) { len += c[0]; });
        b = new DataView(new ArrayBuffer((len + 3) & ~3));
        b.setInt16(0, ends.length); b.setInt16(2, bb[0]); b.setInt16(4, bb[1]); b.setInt16(6, bb[2]); b.setInt16(8, bb[3]); o = 10;
        ends.forEach(function (e) { b.setUint16(o, e); o += 2; });
        b.setUint16(o, 0); o += 2;
        fl.forEach(function (f) { b.setUint8(o++, f); });
        xs.forEach(function (c) { if (c[0] === 1) b.setUint8(o++, c[1]); else { b.setInt16(o, c[1]); o += 2; } });
        ys.forEach(function (c) { if (c[0] === 1) b.setUint8(o++, c[1]); else { b.setInt16(o, c[1]); o += 2; } });
      } else if (g.komp) {
        bb = box(i);
        var cl = 10;
        g.komp.forEach(function (c) { cl += 8 + ((c.s01 != null || c.s10 != null) ? 8 : (c.sx != null && c.sx !== 1) || (c.sy != null && c.sy !== 1) ? (c.sx !== c.sy ? 4 : 2) : 0); });
        b = new DataView(new ArrayBuffer((cl + 3) & ~3));
        b.setInt16(0, -1); b.setInt16(2, bb[0]); b.setInt16(4, bb[1]); b.setInt16(6, bb[2]); b.setInt16(8, bb[3]); o = 10;
        g.komp.forEach(function (c, k) {
          var f = 0x0003 | (k < g.komp.length - 1 ? 0x0020 : 0), s = 0;
          if (c.s01 != null || c.s10 != null) { f |= 0x0080; s = 8; }
          else if ((c.sx != null && c.sx !== 1) || (c.sy != null && c.sy !== 1)) { if (c.sx !== c.sy) { f |= 0x0040; s = 4; } else { f |= 0x0008; s = 2; } }
          b.setUint16(o, f); b.setUint16(o + 2, c.id); b.setInt16(o + 4, c.dx); b.setInt16(o + 6, c.dy); o += 8;
          if (s === 2) b.setInt16(o, f214(c.sx));
          else if (s === 4) { b.setInt16(o, f214(c.sx)); b.setInt16(o + 2, f214(c.sy)); }
          else if (s === 8) { b.setInt16(o, f214(c.sx)); b.setInt16(o + 2, f214(c.s01 || 0)); b.setInt16(o + 4, f214(c.s10 || 0)); b.setInt16(o + 6, f214(c.sy)); }
          o += s;
        });
      }
      if (b) { teile.push(new Uint8Array(b.buffer)); laenge += b.byteLength; }
      offs.push(laenge);
    }
    var glyf = new Uint8Array(laenge), pos = 0;
    teile.forEach(function (t) { glyf.set(t, pos); pos += t.length; });
    var loca = new Uint8Array((n + 1) * 4), lv = new DataView(loca.buffer);
    offs.forEach(function (v, k) { lv.setUint32(k * 4, v); });
    function roh(tag) { var e = tabs[tag]; return e ? new Uint8Array(puffer.slice(e.offset, e.offset + (e.transformLength != null ? e.transformLength : e.length))) : null; }
    var out = { glyf: glyf, loca: loca };
    ['head', 'hhea', 'maxp', 'cmap', 'OS/2', 'name', 'GSUB', 'GDEF', 'hmtx'].forEach(function (t) { var r = roh(t); if (r) out[t] = r; });
    if (gewicht) {
      var hm = new Uint8Array(n * 4), hv = new DataView(hm.buffer);
      for (i = 0; i < n; i++) {
        hv.setUint16(i * 4, Math.max(0, Math.round(fk.getGlyph(i).advanceWidth + proc.getAdvanceAdjustment(i, fkv.HVAR))));
        hv.setInt16(i * 4 + 2, box(i)[0]);
      }
      out.hmtx = hm;
      new DataView(out.hhea.buffer, out.hhea.byteOffset).setUint16(34, n);
    }
    var hd = new DataView(out.head.buffer, out.head.byteOffset); hd.setInt16(50, 1); hd.setUint32(8, 0);
    var post = new Uint8Array(32); new DataView(post.buffer).setUint32(0, 0x00030000); out.post = post;
    var hh = new DataView(out.hhea.buffer, out.hhea.byteOffset);
    return { sfnt: baueSfnt(out), asc: hh.getInt16(4), desc: hh.getInt16(6) };
  }
  function baueSfnt(tabellen) {
    var tags = Object.keys(tabellen).sort(), nt = tags.length, off = 12 + 16 * nt, i, total = off;
    tags.forEach(function (t) { total += (tabellen[t].length + 3) & ~3; });
    var buf = new Uint8Array(total), dv = new DataView(buf.buffer);
    dv.setUint32(0, 0x00010000); dv.setUint16(4, nt);
    var sr = 1, es = 0; while (sr * 2 <= nt) { sr *= 2; es++; }
    dv.setUint16(6, sr * 16); dv.setUint16(8, es); dv.setUint16(10, nt * 16 - sr * 16);
    function summe(arr) {
      var s = 0, d = new DataView(arr.buffer, arr.byteOffset, arr.byteLength), l = arr.length & ~3, k;
      for (k = 0; k < l; k += 4) s = (s + d.getUint32(k)) >>> 0;
      if (arr.length & 3) { var r = 0; for (k = l; k < arr.length; k++) r |= arr[k] << (24 - 8 * (k - l)); s = (s + (r >>> 0)) >>> 0; }
      return s;
    }
    var p = off, headPos = -1;
    tags.forEach(function (t, k) {
      var d = tabellen[t], rec = 12 + 16 * k;
      for (i = 0; i < 4; i++) buf[rec + i] = t.charCodeAt(i);
      dv.setUint32(rec + 4, summe(d)); dv.setUint32(rec + 8, p); dv.setUint32(rec + 12, d.length);
      buf.set(d, p); if (t === 'head') headPos = p; p += (d.length + 3) & ~3;
    });
    dv.setUint32(headPos + 8, (0xB1B0AFBA - summe(buf)) >>> 0);
    return buf;
  }

  /* TrueType-Schriften je Schnitt, einmal je Sitzung gebaut (die Umwandlung dauert einen Moment) */
  var ttfCache = {};
  function ttfSchnitt(kursiv, fett) {
    var key = (kursiv ? 'k' : 'r') + (fett ? 'f' : 'n');
    if (ttfCache[key]) return ttfCache[key];
    var datei = 'schriften/' + (kursiv ? 'InterVariable-Italic.woff2' : 'InterVariable.woff2');
    ttfCache[key] = LW.holeDatei(datei).then(function (ab) { return woff2ZuTtf(new Uint8Array(ab), fett ? 700 : 0); }, function (e) { throw fehlerDe(e && e.de ? e.message : 'Die Schriftdatei «' + datei + '» konnte nicht geladen werden.'); }).catch(function (e) { delete ttfCache[key]; throw e; });
    return ttfCache[key];
  }

  /* Runde 3: beiliegende Schrift (TTF, bei TeX Gyre Adventor OTF) für einen Schlüssel 'rne:<Name>' laden und als Teilmenge einbetten.
     Wahl der Datei: kursiv -> Kursivdatei, sonst normaler (bzw. fetter) Schnitt künstlich geneigt; fett -> fette Datei, sonst normal.
     Ergebnis: { name, font (pdf-lib), schraeg, met: { asc, desc }, hat(text) }. Die Bytes einer Datei werden je Sitzung einmal geholt. */
  var schriftBytes = {};
  function holeSchrift(pfad) {
    if (!schriftBytes[pfad]) schriftBytes[pfad] = LW.holeDatei(pfad).then(function (ab) { return new Uint8Array(ab); }).catch(function (e) { delete schriftBytes[pfad]; throw e; });
    return schriftBytes[pfad];
  }
  function eingebettetWahl(d, kursiv, fett) {
    if (kursiv && fett) {
      if (d.fettKursiv) return { pfad: d.fettKursiv, schraeg: false };
      if (d.fett) return { pfad: d.fett, schraeg: true };
      if (d.kursiv) return { pfad: d.kursiv, schraeg: false };
      return { pfad: d.normal, schraeg: true };
    }
    if (kursiv) return d.kursiv ? { pfad: d.kursiv, schraeg: false } : { pfad: d.normal, schraeg: true };
    return { pfad: (fett && d.fett) || d.normal, schraeg: false };
  }
  function eingebettetLaden(pdf, k) {
    var name = k.slice(4), d = schriftDateien()[name];
    if (!d || !d.normal) return Promise.reject(new Error('Schrift unbekannt: ' + name));
    var wahl = eingebettetWahl(d, k.charAt(0) === 'k', k.charAt(1) === 'f');
    return holeSchrift(wahl.pfad).then(function (bytes) {
      var fk = window.fontkit.create(bytes);
      // OTF mit CFF-Umrissen (TeX Gyre Adventor): die Teilmenge von fontkit 1.1.1 ist unlesbar (MuPDF: «unknown file format»), darum ganz einbetten
      var cff = /\.otf$/i.test(wahl.pfad) || (d.format && /otf|cff/i.test(d.format)) || (bytes[0] === 0x4F && bytes[1] === 0x54 && bytes[2] === 0x54 && bytes[3] === 0x4F);
      return pdf.embedFont(bytes, { subset: !cff }).then(function (font) {
        var asc = fk.ascent, desc = fk.descent;
        if (!(asc > 0) || !(desc <= 0) || asc === desc) { asc = fk.hhea ? fk.hhea.ascent : 800; desc = fk.hhea ? fk.hhea.descent : -200; }
        return { name: name, font: font, schraeg: wahl.schraeg, met: { asc: asc, desc: desc },
          hat: function (t) {
            for (var i = 0; i < t.length;) {
              var cp = t.codePointAt(i); i += cp > 0xFFFF ? 2 : 1;
              if (cp > 0x20 && !(cp >= 0x7F && cp <= 0xA0) && cp !== 0xAD && !fk.hasGlyphForCodePoint(cp)) return false;
            }
            return true;
          } };
      });
    });
  }

  /* Namen der beiliegenden Schriften, die im Dokument vorkommen (Formatvorlagen, direkte Formatierung, Master- und Layoutelemente) */
  function gebrauchteSchriften(doc) {
    var namen = Object.keys(schriftDateien()), text = '';
    try { text = JSON.stringify([doc.vorlagen || {}, doc.seiten || [], doc.master || null, doc.stil || null]).toLowerCase(); } catch (e) { return []; }
    return namen.filter(function (n) { return text.indexOf(n.toLowerCase()) >= 0; });
  }

  /* ======================= Bibliotheken ======================= */
  function ladeBibliotheken() {
    if (window.PDFLib && window.fontkit) return Promise.resolve();
    return Promise.all([LW.ladeSkript(URL_PDFLIB), LW.ladeSkript(URL_FONTKIT)]).then(function () {
      if (!window.PDFLib || !window.fontkit) throw new Error('leer');
    }).catch(function () {
      throw fehlerDe('Die Bibliothek für PDF-Dateien (pdf-lib) konnte nicht geladen werden. Lade die Seite neu und versuche es noch einmal.');
    });
  }

  /* ======================= Fehler auf Deutsch ======================= */
  function fehlerDe(text) { var e = new Error(text); e.de = true; return e; }
  function deutsch(e) {
    if (e && e.de) return e;
    // Rohtext nur in die Konsole, nie in die Oberfläche
    try { console.error('LW PDF', e); } catch (x) { /* ignorieren */ }
    return fehlerDe(LW.fehlerText ? LW.fehlerText(e, 'Beim Zusammenstellen der PDF-Datei ist etwas schiefgegangen')
      : 'Beim Zusammenstellen der PDF-Datei ist etwas schiefgegangen. Versuche es noch einmal oder lade die Seite neu.');
  }

  /* ======================= Hilfen am Modell ======================= */
  /* Alle Blöcke eines Dokuments nach ID (auch fremde Typen; nie b.html lesen) */
  function blockKarte(doc) {
    var k = {};
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) {
      LW.rahmenBloecke(r, doc).forEach(function (b) { if (b && b.id) k[b.id] = b; });   // NX-03
    }); });
    return k;
  }
  function hatFelder(doc) {
    if (!doc) return false;
    var k = blockKarte(doc);
    return Object.keys(k).some(function (id) { return k[id].typ === 'feld'; });
  }
  PDF.hatFelder = hatFelder;

  /* Zeichen, die Inter nicht hat (Emoji u. a.). Verbinder (ZWJ, Variantenwähler, Hautfarben, Tags) gehören zum Zeichen davor. */
  function istVerbinder(cp) {
    return cp === 0x200D || cp === 0xFE0E || cp === 0xFE0F || cp === 0x20E3 || (cp >= 0x1F3FB && cp <= 0x1F3FF) || (cp >= 0xE0020 && cp <= 0xE007F);
  }
  /* Teilt Text in Läufe { a, b, ok } (Indizes in UTF-16), ok = die Schrift hat alle Zeichen */
  function laeufe(text, hat) {
    var out = [], i = 0, cur = null;
    while (i < text.length) {
      var cp = text.codePointAt(i), l = cp > 0xFFFF ? 2 : 1;
      var ok = istVerbinder(cp) && cur ? cur.ok : (cp < 0x80 || hat(cp));
      if (cur && cur.ok === ok) cur.b = i + l; else { cur = { a: i, b: i + l, ok: ok }; out.push(cur); }
      i += l;
    }
    return out;
  }
  /* Zeichnet Zeichen, die die Schrift nicht hat, so wie der Browser sie zeigt (Ersatzschrift) als Bild. null = nichts Sichtbares. */
  function zeichenBild(text, r, cs) {
    var k = 4, w = Math.max(1, Math.ceil(r.width * k)), h = Math.max(1, Math.ceil(r.height * k));
    try {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d');
      g.scale(k, k);
      g.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      g.fillStyle = cs.color; g.textBaseline = 'alphabetic';
      var mt = g.measureText(text), asc = mt.fontBoundingBoxAscent, desc = mt.fontBoundingBoxDescent;
      g.fillText(text, 0, asc > 0 && desc >= 0 ? r.height * asc / (asc + desc) : r.height * 0.8);
      var px = g.getImageData(0, 0, w, h).data, j, sicht = false;
      for (j = 3; j < px.length; j += 4) if (px[j] > 8) { sicht = true; break; }
      return sicht ? c.toDataURL('image/png') : null;
    } catch (e) { return null; }
  }

  /* ======================= Messen im DOM ======================= */
  function farbe(text) {
    var m = /rgba?\(([^)]+)\)/.exec(text || '');
    if (!m) return null;
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255, a: p.length > 3 ? p[3] : 1 };
  }
  /* Direkt gewählte Schrift (Modul direktformat): Inter ist als TrueType eingebettet. Arial, Verdana, Century Gothic → Helvetica, Georgia und Times New Roman → Times,
     Courier New → Courier: die drei Standardschriften jedes PDF-Programms (nicht eingebettet, ohne Lizenzfrage). Zeichen ausserhalb von WinAnsi bleiben in Inter. */
  var PDF_FAMILIE = { 'arial': 'h', 'verdana': 'h', 'georgia': 't', 'times new roman': 't', 'courier new': 'c' };
  var PDF_STANDARD = { h: ['Helvetica', 'HelveticaBold', 'HelveticaOblique', 'HelveticaBoldOblique'], t: ['TimesRoman', 'TimesRomanBold', 'TimesRomanItalic', 'TimesRomanBoldItalic'], c: ['Courier', 'CourierBold', 'CourierOblique', 'CourierBoldOblique'] };
  function ersteFamilie(ff) { return String(ff || '').split(',')[0].replace(/["']/g, '').trim(); }
  function familieVon(cs) { var n = ersteFamilie(cs.fontFamily); return PDF_FAMILIE[n.toLowerCase()] || (eingebetteteSchrift(n) ? 'e:' + eingebetteteSchrift(n) : ''); }
  /* Runde 3: Schriften, die als Datei beiliegen und im PDF echt eingebettet werden (Century Gothic und die freien Schriften der Vorlagen).
     Die Liste führt das Paket «editor» in LW.SCHRIFT_DATEIEN (12-text.js); fehlt sie, gilt diese Abschrift aus VORLAGEN-VERTRAG-ERGAENZUNG.md.
     kursiv null: künstlich geneigt (Schrägstellung der Textmatrix). Fett ohne eigene Datei: normaler Schnitt. */
  var SCHRIFT_DATEIEN_ERSATZ = {
    'Century Gothic': { normal: 'schriften/centurygothic.ttf', fett: 'schriften/centurygothic_bold.ttf', kursiv: null, fettKursiv: null },
    'TeX Gyre Adventor': { normal: 'schriften/texgyreadventor/texgyreadventor-regular.otf', fett: 'schriften/texgyreadventor/texgyreadventor-bold.otf', kursiv: 'schriften/texgyreadventor/texgyreadventor-italic.otf', fettKursiv: null },
    'Source Serif 4': { normal: 'schriften/sourceserif4/SourceSerif4-Regular.ttf', fett: 'schriften/sourceserif4/SourceSerif4-Bold.ttf', kursiv: 'schriften/sourceserif4/SourceSerif4-It.ttf', fettKursiv: null },
    'Zilla Slab': { normal: 'schriften/zillaslab/ZillaSlab-Regular.ttf', fett: 'schriften/zillaslab/ZillaSlab-Bold.ttf', kursiv: 'schriften/zillaslab/ZillaSlab-Italic.ttf', fettKursiv: null },
    'Atkinson Hyperlegible': { normal: 'schriften/atkinsonhyperlegible/AtkinsonHyperlegible-Regular.ttf', fett: 'schriften/atkinsonhyperlegible/AtkinsonHyperlegible-Bold.ttf', kursiv: 'schriften/atkinsonhyperlegible/AtkinsonHyperlegible-Italic.ttf', fettKursiv: null },
    'Poppins': { normal: 'schriften/poppins/Poppins-Regular.ttf', fett: 'schriften/poppins/Poppins-Bold.ttf', kursiv: 'schriften/poppins/Poppins-Italic.ttf', fettKursiv: null },
    'Barlow Condensed': { normal: 'schriften/barlowcondensed/BarlowCondensed-Regular.ttf', fett: 'schriften/barlowcondensed/BarlowCondensed-Bold.ttf', kursiv: null, fettKursiv: null },
    'IBM Plex Mono': { normal: 'schriften/ibmplexmono/IBMPlexMono-Regular.ttf', fett: 'schriften/ibmplexmono/IBMPlexMono-Bold.ttf', kursiv: null, fettKursiv: null }
  };
  function schriftDateien() { return (LW.SCHRIFT_DATEIEN && typeof LW.SCHRIFT_DATEIEN === 'object') ? LW.SCHRIFT_DATEIEN : SCHRIFT_DATEIEN_ERSATZ; }
  /* Name einer eingebetteten Schrift (Schreibweise wie in der Liste) oder null; Inter ist nie dabei (eigener Weg über WOFF2) */
  function eingebetteteSchrift(name) {
    var n = String(name || '').trim().toLowerCase(), d = schriftDateien(), k = null;
    if (!n || n === 'inter') return null;
    Object.keys(d).forEach(function (x) { if (!k && x.toLowerCase() === n && d[x] && d[x].normal) k = x; });
    return k;
  }
  /* Direkt gewählte Schrift (Span mit data-fmt) zählt zuerst; sonst die Schrift der Formatvorlage, wenn sie als Datei beiliegt (Runde 3),
     sonst Inter wie bisher. Ergebnis: '' (Inter), 'h'|'t'|'c' (Standardschrift des PDF) oder 'e:<Name>' (eingebettete Schrift). */
  function direktFamilie(elem, cs) {
    for (var e = elem; e && e.nodeType === 1 && !(e.classList && e.classList.contains('lw-seite')); e = e.parentNode)
      if (e.hasAttribute && e.hasAttribute('data-fmt') && e.style && e.style.fontFamily) return familieVon(e.style);
    var v = cs && eingebetteteSchrift(ersteFamilie(cs.fontFamily));
    return v ? 'e:' + v : '';
  }
  function fontKey(st) { return (st.kursiv ? 'k' : 'r') + (st.fett ? 'f' : 'n') + (st.fam || ''); }
  /* Runde 3: Text wie CSS text-transform ihn zeigt (der DOM-Text bleibt klein; gemessen sind die umgewandelten Zeichen) */
  function umwandeln(t, tt) {
    if (tt === 'uppercase') return t.toUpperCase();
    if (tt === 'lowercase') return t.toLowerCase();
    if (tt === 'capitalize') return t.charAt(0).toUpperCase() + t.slice(1);
    return t;
  }
  /* Kapitälchen: Stücke { t, k } (k = als kleiner Grossbuchstabe zeichnen); Kleinbuchstaben werden gross (ß -> SS) */
  function kapitaelchen(t) {
    var aus = [], i = 0;
    while (i < t.length) {
      var cp = t.codePointAt(i), ch = String.fromCodePoint(cp), gross = ch.toUpperCase(), k = gross !== ch;
      var letzt = aus[aus.length - 1];
      if (letzt && letzt.k === k) letzt.t += gross; else aus.push({ t: gross, k: k });
      i += ch.length;
    }
    return aus.length ? aus : [{ t: t, k: false }];
  }
  function winAnsi(t) { return !/[^\u0020-\u007e\u00a0-\u00ff\u2013\u2014\u2018-\u201e\u2022\u2026\u20ac]/.test(t); }
  function stilVon(elem) {
    var cs = getComputedStyle(elem);
    var st = {
      fam: direktFamilie(elem, cs),
      fs: parseFloat(cs.fontSize) || 14.67, col: farbe(cs.color) || { r: 0, g: 0, b: 0, a: 1 },
      fett: (parseInt(cs.fontWeight, 10) || 400) >= 600, kursiv: /italic|oblique/.test(cs.fontStyle), ul: null, st: null
    };
    // Runde 3: Versalien (text-transform), Kapitälchen (font-variant-caps), Laufweite (letter-spacing in px); nur gesetzt, wenn wirksam
    var tt = cs.textTransform;
    if (tt === 'uppercase' || tt === 'lowercase' || tt === 'capitalize') st.tt = tt;
    if (cs.fontVariantCaps === 'small-caps' || cs.fontVariantCaps === 'all-small-caps' || /(^|\s)small-caps/.test(cs.fontVariant || '')) st.kap = true;
    var ls = parseFloat(cs.letterSpacing);
    if (ls && isFinite(ls)) st.ls = ls;
    if (LW.lpPdf) LW.lpPdf.stil(elem, cs, st);   // Haken Lernpfad (59-lp-pdf.js): Schrift Questrial
    for (var e = elem; e && !(e.classList && e.classList.contains('lw-seite')); e = e.parentNode) {
      var c2 = getComputedStyle(e), dl = c2.textDecorationLine || '';
      if (!st.ul && dl.indexOf('underline') >= 0) st.ul = farbe(c2.textDecorationColor) || farbe(c2.color);
      if (!st.st && dl.indexOf('line-through') >= 0) st.st = farbe(c2.textDecorationColor) || farbe(c2.color);
    }
    return st;
  }
  /* Ein Wort in Stücke je Zeile teilen (nur wenn es selbst umbricht, z. B. in schmalen Tabellenzellen) */
  /* genau (nur bei Silbentrennung): Das erste Zeichen nach einer Trennung meldet der Browser mit einem Rechteck über beide Zeilen;
     dann zählt das letzte seiner Teilrechtecke (die Lage in der neuen Zeile). */
  function stuecke(rg, n, a, b, genau) {
    rg.setStart(n, a); rg.setEnd(n, b);
    var rs = Array.prototype.filter.call(rg.getClientRects(), function (r) { return r.width > 0.01 && r.height > 0.01; });
    if (rs.length <= 1) return rs.length ? [{ a: a, b: b, r: rs[0] }] : [];
    var out = [], k, cur = null;
    for (k = a; k < b; k++) {
      if ((n.nodeValue.charCodeAt(k) & 0xFC00) === 0xDC00 && cur) { cur.b = k + 1; continue; }   // zweite Hälfte eines Ersatzpaars
      var hi = (n.nodeValue.charCodeAt(k) & 0xFC00) === 0xD800 ? 2 : 1;
      rg.setStart(n, k); rg.setEnd(n, Math.min(b, k + hi));
      var r = rg.getBoundingClientRect();
      if (genau) {
        var tr = Array.prototype.filter.call(rg.getClientRects(), function (q) { return q.width > 0.01 && q.height > 0.01; });
        if (!tr.length) continue;
        r = tr[tr.length - 1];
      }
      if (r.width < 0.01) continue;
      if (cur && Math.abs(r.top - cur.r.top) < 2) { cur.b = k + hi; cur.r = { left: cur.r.left, top: cur.r.top, right: r.right, bottom: cur.r.bottom, width: r.right - cur.r.left, height: cur.r.height }; }
      else { cur = { a: k, b: k + hi, r: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } }; out.push(cur); }
      k += hi - 1;
    }
    out.forEach(function (o) { o.b = Math.min(o.b, b); });
    return out;
  }

  /* Weiche Trennstellen (U+00AD) in alle Wörter ab 6 Buchstaben im Fliesstext, in Tabellen und in den Fussnotentexten.
     Nicht in Objekten, Ausfüllfeldern, Verzeichnissen, Kopf- und Fusszeile, errechneten Stellen (Fussnotenziffer, Querverweis). */
  var WEICH = '\u00AD';
  function weicheTrenner(s) {
    var tw = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), n, liste = [];
    while ((n = tw.nextNode())) {
      var p = n.parentNode;
      if (!p || !p.closest || !/\S/.test(n.nodeValue)) continue;
      if (!p.closest('.lw-rahmen, .lw-fn-text') || p.closest('.lw-objekt, .lw-feld, .lw-verzeichnis, .lw-kopfzeile, .lw-fusszeile, [data-lw-fn], [data-lw-ref], .lw-fn-nr, .lw-pdf-nr')) continue;
      liste.push(n);
    }
    liste.forEach(function (k) {
      var neu = k.nodeValue.replace(/[\p{L}\u00AD]{6,}/gu, function (w) {
        var roh = w.split(WEICH).join('');
        if (roh.length < 6) return w;
        var teile = LW.sprache.trenne(roh);
        return Array.isArray(teile) && teile.length > 1 && teile.join('') === roh ? teile.join(WEICH) : roh;
      });
      if (neu !== k.nodeValue) k.nodeValue = neu;
    });
  }

  /* ======================= Baustein «Kasten» (Stufe 2) =======================
     Der Kasten kommt aus LW.kasten.teile() über sein DOM (59-kasten.js) und wird wie jeder Block gemessen und gezeichnet: umrandete Fläche (Rand und
     Grund aus den Variablen der Gruppe, nie Mahagoni), Kopf, Text mit <b><i><u><br>, Einträge, Lösung nur in der Lehrfassung (sie fehlt im DOM der
     Lernenden-Ausgabe ganz). Hier kommt dazu, was das DOM nur per CSS malt oder nicht messbar macht: Listenzeichen und Nummern als echter Text, Kästchen
     (ankreuz) und Schreiblinien (eingabe) als Linien, kein Symbol (nur Titel), keine Platzhalter. Seitenumbruch: paginiereKaesten (nur im Export). */
  var KASTEN_CSS = '.lw-pdf-mess .lw-kasten-nr::before{content:none !important}' +
    '.lw-pdf-mess .lw-rahmen[data-leer="true"]::before,.lw-pdf-mess .lw-b[data-leer="true"]::before{content:none !important}' +   // Runde 4: Eingabehinweise nie ins PDF
    '.lw-pdf-mess .lw-kasten-kopf .lw-sym{display:none !important}' +
    '.lw-pdf-mess .lw-kasten-text[data-leer="true"],.lw-pdf-mess .lw-kasten-liste[data-leer="true"]{display:none !important}' +
    '.lw-pdf-mess .lw-pdf-kaestchen{display:inline-block;box-sizing:border-box;width:3.2mm;height:3.2mm;border:.3mm solid var(--text);vertical-align:-.6mm}' +
    '.lw-pdf-mess .lw-kasten-eintrag-inhalt{flex:1 1 auto;min-width:0}' +
    '.lw-pdf-mess .lw-pdf-schreiblinie{display:block;height:7mm;border-bottom:.25mm solid var(--text-3)}';
  var ZEICHEN_LISTE = { punkte: '•', eingabe: '–' };
  function kastenErgaenzen(s, karte) {
    Array.prototype.forEach.call(s.querySelectorAll('.lw-kasten-liste[data-liste]'), function (liste) {
      var art = liste.getAttribute('data-liste'), h = liste.closest('[data-block]'), b = h && karte[h.getAttribute('data-block')], ab = (b && +b.nrAb) || 0;
      Array.prototype.forEach.call(liste.querySelectorAll('.lw-kasten-eintrag'), function (e) {
        var nrEl = e.querySelector('.lw-kasten-nr'), nr = (+(nrEl && nrEl.getAttribute('data-nr')) || 0) + ab;
        if (nrEl) {
          if (art === 'ankreuz') nrEl.appendChild(el('span', { class: 'lw-pdf-kaestchen' }));
          else nrEl.appendChild(document.createTextNode(ZEICHEN_LISTE[art] || (art === 'nummern' || art === 'schritte' ? nr + '.' : String(nr))));
        }
        if (art === 'eingabe') { var inh = e.querySelector('.lw-kasten-eintrag-inhalt'); if (inh) inh.appendChild(el('div', { class: 'lw-pdf-schreiblinie' })); }
      });
    });
  }
  function jederKasten(doc, f) {
    (doc.seiten || []).forEach(function (se) { (se.rahmen || []).forEach(function (r) { LW.rahmenBloecke(r, doc).forEach(function (b) { if (b && b.typ === 'kasten') f(b, r, se); }); }); });   // NX-03
  }
  /* Kasten über den Seitenrand: passt er auf eine leere Seite, rückt er ganz auf die nächste. Sonst bricht er an einer Eintragsgrenze um
     (Folgeteil: Beschriftung + «(Fortsetzung)», Nummern laufen weiter, die Lösung steht im letzten Teil). Arbeitet auf einer Kopie des Dokuments. */
  function paginiereKaesten(doc, behaelter) {
    var da = false; jederKasten(doc, function () { da = true; });
    if (!da || doc.art === 'praesentation') return doc;
    var d = LW.story.kopie(doc), K = LW.kasten;   // Story-sicher (06b-story.js)
    if (LW.fassung && LW.fassung.wahl && LW.fassung.wahl() !== 'lehr') jederKasten(d, function (b) { delete b.loesung; });
    var runden = 0;
    for (var i = 0; i < d.seiten.length && runden < 400; i++) {
      var seite = d.seiten[i], rahmen = (seite.rahmen || []).filter(function (r) { return r && r.typ === 'text' && (r.bloecke || []).some(function (b) { return b && b.typ === 'kasten'; }); });
      if (!rahmen.length) continue;
      runden++;
      var s = E.rendereSeite(seite, { doc: d, bearbeitbar: false });
      kastenErgaenzen(s, blockKarte(d));
      behaelter.appendChild(s);
      var neu = null;
      rahmen.forEach(function (r) {
        if (neu) return;
        var rEl = s.querySelector('.lw-rahmen[data-rahmen="' + r.id + '"]'); if (!rEl) return;
        var rr = rEl.getBoundingClientRect(), cs = getComputedStyle(rEl);
        var grenze = rr.top + rEl.clientTop + rEl.clientHeight - (parseFloat(cs.paddingBottom) || 0), rahmenH = grenze - rr.top - (parseFloat(cs.paddingTop) || 0);
        var bi = -1;
        r.bloecke.forEach(function (b, k) {
          if (bi >= 0 || !b) return;
          var be = rEl.querySelector('[data-block="' + b.id + '"]');
          if (be && be.getBoundingClientRect().bottom > grenze + 1) bi = k;
        });
        if (bi < 0) return;
        var blk = r.bloecke[bi]; if (blk.typ !== 'kasten') return;
        var ke = rEl.querySelector('[data-block="' + blk.id + '"]'), kk = ke.getBoundingClientRect();
        var ganz = bi > 0 && kk.height <= rahmenH, n = 0, eintr = Array.prototype.slice.call(ke.querySelectorAll('.lw-kasten-eintrag')), total = (blk.eintraege || []).length;
        if (!ganz) {
          if (!eintr.length || eintr.length !== total) { if (bi > 0) ganz = true; else return; }
          else {
            var kcs = getComputedStyle(ke), reserve = (parseFloat(kcs.paddingBottom) || 0) + (parseFloat(kcs.borderBottomWidth) || 0);
            eintr.forEach(function (e) { if (e.getBoundingClientRect().bottom + reserve <= grenze) n = Math.max(n, +e.querySelector('.lw-kasten-nr').getAttribute('data-nr') || 0); });
            if (n === 0 && bi > 0) ganz = true;
            else if (n === 0) n = 1;
            if (!ganz && n >= total) return;   // alle Einträge passen: nur Lösung oder Rand ragt, nicht teilbar
          }
        }
        var rest;
        if (ganz) rest = r.bloecke.splice(bi);
        else {
          var kopf = K.teile(blk, { fassung: 'lehr' }).titel.replace(/ \(Fortsetzung\)$/, '');
          var tail = JSON.parse(JSON.stringify(blk));
          tail.id = LW.neueId('b'); tail.text = ''; tail.titel = kopf + ' (Fortsetzung)'; tail.eintraege = blk.eintraege.slice(n); tail.nrAb = (+blk.nrAb || 0) + n;
          blk.eintraege = blk.eintraege.slice(0, n); delete blk.loesung;
          r.bloecke.splice(bi + 1, 0, tail);
          rest = r.bloecke.splice(bi + 1);
        }
        var np = LW.neueSeite(d, seite.layout), ziel = np.rahmen.filter(function (x) { return x.rolle === r.rolle && x.typ === 'text'; })[0] || np.rahmen.filter(function (x) { return x.typ === 'text'; })[0] || np.rahmen[0];
        ziel.bloecke = rest; neu = np;
      });
      s.remove();
      if (neu) { d.seiten.splice(i + 1, 0, neu); }
    }
    return d;
  }

  /* hat(cp): hat die Schrift das Zeichen? */
  function messeSeite(seite, doc, behaelter, hat, fo) {
    fo = fo || {};
    var s = E.rendereSeite(seite, { doc: doc, bearbeitbar: false });
    // Etappe 6: Marken von Kommentaren gehören nicht ins PDF. Sie werden vor dem Messen aufgelöst (der Text bleibt, die Hülle fällt weg),
    // damit keine Hinterlegung oder Linie aus der Bildschirm-Darstellung ins PDF gerät und der Text gleich umbricht wie ohne Marke.
    var marken = s.querySelectorAll('span[data-lw-kommentar]');
    if (marken.length) {
      var beruehrt = [];
      Array.prototype.forEach.call(marken, function (sp) {
        sp.removeAttribute('data-lw-kommentar'); sp.removeAttribute('class'); sp.removeAttribute('title'); sp.removeAttribute('tabindex');
        if (sp.attributes.length) return;   // trägt noch anderes (z. B. Textfarbe): Hülle bleibt, nur die Marke ist weg
        var e = sp.parentNode; while (sp.firstChild) e.insertBefore(sp.firstChild, sp); e.removeChild(sp);
        for (var v = e; v && v !== s && beruehrt.indexOf(v) < 0; v = v.parentNode) { beruehrt.push(v); if (v.hasAttribute && v.hasAttribute('data-block')) break; }
      });
      s.normalize();
      // Eine Marke, die mitten in fettem (kursivem …) Text beginnt oder endet, hat das Format-Element geteilt: Nachbarn mit gleichem Format
      // wieder zusammenlegen, sonst rückt der Browser die Zeichen an der Naht um Bruchteile eines Punkts anders als ohne Marke.
      var GLEICH = { B: 1, I: 1, U: 1, S: 1, SUB: 1, SUP: 1, MARK: 1 };
      var verbinde = function (e) {
        var k = e.firstChild;
        while (k) {
          var n = k.nextSibling;
          if (n && k.nodeType === 1 && n.nodeType === 1 && GLEICH[k.tagName] && k.tagName === n.tagName && k.attributes.length === n.attributes.length &&
              Array.prototype.every.call(k.attributes, function (a) { return n.getAttribute(a.name) === a.value; })) {
            while (n.firstChild) k.appendChild(n.firstChild);
            e.removeChild(n); k.normalize(); verbinde(k);
            continue;
          }
          k = n;
        }
      };
      beruehrt.forEach(function (e) { if (e.parentNode || e === s) verbinde(e); });
    }
    // Silbentrennung (Schalter je Dokument): weiche Trennstellen aus LW.sprache.trenne in die Wörter setzen. Der Browser bricht dann nur dort,
    // wo ein Wort sonst in die nächste Zeile müsste, und zeigt am Zeilenende den Trennstrich. Ohne Schalter oder ohne Sprachmodul: nichts.
    var trennt = doc && doc.silbentrennung === true && LW.sprache && typeof LW.sprache.trenne === 'function';
    if (trennt) { s.classList.add('lw-pdf-trennt'); try { weicheTrenner(s); } catch (e) { console.error('LW PDF Silbentrennung', e); } }
    kastenErgaenzen(s, blockKarte(doc));
    behaelter.appendChild(s);
    /* K-07 im PDF: rendereSeite setzt die Umfluss-Platzhalter erst nach dem Einhängen (Mikroaufgabe); gemessen wird aber sofort. Darum hier gleich setzen
       (13e-umfluss.js U.setze arbeitet bei eingehängtem Rahmen sofort und ersetzt vorhandene Platzhalter). */
    if (LW.umfluss && LW.umfluss.setze) Array.prototype.forEach.call(s.querySelectorAll(':scope > .lw-rahmen[data-rahmen]'), function (rEl) {
      var id = rEl.getAttribute('data-rahmen'), r = (seite.rahmen || []).filter(function (x) { return x && x.id === id; })[0];
      if (r && r.typ === 'text') { try { LW.umfluss.setze(rEl, r, seite, doc); } catch (e) { console.error('LW PDF Umfluss', e); } }
    });
    /* NO-05: Das Wasserzeichen der Anzeige (21b-seitengestalt.js) wird nicht gemessen; es kommt als Bild hinter die Rahmen (zeichneSeite) */
    Array.prototype.slice.call(s.querySelectorAll(':scope > .lw-wasserzeichen')).forEach(function (w) { w.remove(); });
    /* K-08 im PDF: Rahmen auf ausgeblendeten oder nicht druckbaren Ebenen und einzeln verborgene Objekte gehören nicht ins PDF (LW.ebenen.ausgabe).
       Sie fallen erst nach dem Umfluss weg: Der Text bleibt so umbrochen wie im Editor, wo das Objekt (unsichtbar) weiter Platz nimmt. */
    if (LW.ebenen && LW.ebenen.ausgabe) Array.prototype.slice.call(s.querySelectorAll(':scope > .lw-rahmen[data-rahmen]')).forEach(function (rEl) {
      var id = rEl.getAttribute('data-rahmen'), r = (seite.rahmen || []).filter(function (x) { return x && x.id === id; })[0];
      if (r && !LW.ebenen.ausgabe(doc, r)) rEl.remove();
    });
    // Listenzeichen und Nummern sind per CSS gemalt (::before). Hier echte Elemente an gleicher Stelle, damit sie messbar sind.
    Array.prototype.forEach.call(s.querySelectorAll('p.lw-b[data-liste]'), function (p) {
      var e = +p.getAttribute('data-ebene') || 0;
      var nr = el('span', { class: 'lw-pdf-nr', text: p.getAttribute('data-nr') || '' });
      nr.style.cssText = 'position:absolute;top:0;left:' + (6 * e) + 'mm;width:6mm;box-sizing:border-box;padding-right:1.2mm;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums';
      p.insertBefore(nr, p.firstChild);
    });
    // Runde 3: Nummern gezählter Überschriften (Feld «nummer»). Zeigt der Editor sie per ::before, hier als echtes Element an gleicher Stelle
    // (wie die Listenzeichen oben); steht die Nummer schon als Text im DOM, ist ::before leer und es geschieht nichts.
    var nummern = null;
    try { nummern = LW.ueberschriftNummern ? LW.ueberschriftNummern(doc) : null; } catch (e) { nummern = null; }
    if (nummern) Array.prototype.forEach.call(s.querySelectorAll('[data-block]'), function (p) {
      if (!nummern[p.getAttribute('data-block')]) return;
      var vor = getComputedStyle(p, '::before'), inhalt = vor.content;
      if (!inhalt || inhalt === 'none' || inhalt === 'normal' || !/^["']/.test(inhalt)) return;
      var text = inhalt.slice(1, -1).replace(/\\([0-9a-fA-F]{1,6})\s?/g, function (a, h) { return String.fromCodePoint(parseInt(h, 16)); }).replace(/\\(.)/g, '$1');
      if (!text.trim()) return;
      var sp = el('span', { class: 'lw-pdf-nr', text: text });
      ['display', 'position', 'left', 'top', 'width', 'marginRight', 'paddingRight', 'color', 'fontWeight', 'fontStyle', 'fontSize', 'fontFamily', 'letterSpacing', 'textTransform', 'textAlign', 'whiteSpace']
        .forEach(function (k) { sp.style[k] = vor[k]; });
      p.classList.add('lw-pdf-ohne-vor');
      p.insertBefore(sp, p.firstChild);
    });
    var lpUnterlage = LW.lpPdf ? LW.lpPdf.vorbereiten(s, seite, doc, behaelter) : null;   // Haken Lernpfad (59-lp-pdf.js): Seite als Bild unterlegen
    /* Ebenen: jedes Kind der Seite (Masterelemente, Rahmen in Stapelfolge, Foliennummer, Kopf- und Fusszeile …) ist eine Ebene.
       Gezeichnet wird Ebene für Ebene, so deckt ein Objekt einen Textrahmen dahinter ab und umgekehrt (wie in der Anzeige).
       Gemessen wird ungedreht; die Drehung setzt das PDF beim Zeichnen um die Mitte des Rahmens. */
    var masterListe = (doc.master && doc.master.elemente) || [], ebenen = [], ebeneVon = new Map();
    // K-09: weitere Muster (seite.muster, mit Basis) zeichnet der Kern über LW.muster; hier dieselben Objekte zum Wiederfinden
    if (LW.muster && LW.muster.musterElemente) masterListe = masterListe.concat(LW.muster.musterElemente(doc, seite));
    // Runde 3: Elemente der Layouts (doc.stil.folie.layouts[..].elemente) zeichnet der Kern wie Masterelemente; hier dieselbe Suche nach dem Rahmen
    var lays = doc.stil && doc.stil.folie && doc.stil.folie.layouts;
    if (lays && typeof lays === 'object') {
      masterListe = masterListe.slice();
      Object.keys(lays).forEach(function (k) { if (lays[k] && Array.isArray(lays[k].elemente)) masterListe = masterListe.concat(lays[k].elemente); });
    }
    Array.prototype.forEach.call(s.children, function (k, i) {
      var info = { i: i, rahmen: null, objekt: false, drehung: 0, box: null };
      if (k.classList.contains('lw-rahmen')) {
        var mid = k.getAttribute('data-master'), rid = k.getAttribute('data-rahmen');
        var r = (mid ? masterListe : (seite.rahmen || [])).filter(function (x) { return x && x.id === (mid || rid); })[0] || null;
        if (r) {
          info.rahmen = r; info.master = !!mid;
          info.objekt = !!(r.typ && r.typ !== 'text');
          info.drehung = (((+r.drehung || 0) % 360) + 360) % 360;
          if (r.typ === 'bild' || r.typ === 'form') { info.spiegelH = !!r.spiegelH; info.spiegelV = !!r.spiegelV; }   // Spiegeln (K-11a): erst spiegeln, dann drehen
        }
        k.style.transform = 'none';
      }
      ebenen.push(info); ebeneVon.set(k, i);
    });
    function ebene(e) {
      while (e && e.parentNode && e.parentNode !== s) e = e.parentNode;
      var i = ebeneVon.get(e);
      return i == null ? -1 : i;
    }
    function inObjekt(e) { var o = e.closest ? e.closest('.lw-objekt') : null; return !!(o && s.contains(o)); }
    // Inhalte, die diese Fassung nicht kennt: im Editor steht ein Hinweis; ins PDF gehört er nicht (Platz bleibt frei, Meldung an die Nutzerin).
    // Objekte eines angemeldeten Rahmentyps zeichnet das PDF als Bild; nur Unbekanntes zählt hier.
    var unbekannt = s.querySelectorAll('.lw-unbekannt'), nUnbekannt = 0;
    Array.prototype.forEach.call(unbekannt, function (u) {
      u.style.visibility = 'hidden';
      var o = u.closest('.lw-objekt'), typ = o && o.getAttribute('data-typ');
      if (!o || !(typ && LW.rahmentypen && LW.rahmentypen[typ])) nUnbekannt++;
    });
    var sr = s.getBoundingClientRect(), L = sr.left, T = sr.top;
    var d = { breite: sr.width, hoehe: sr.height, flaechen: [], linien: [], woerter: [], bilder: [], felder: [], zeichen: [], svgs: [], felderOhne: [], links: [], bloecke: {}, unbekannt: nUnbekannt, ebenen: ebenen, raster: lpUnterlage };
    function lage(r) { return { x: r.left - L, y: r.top - T, w: r.width, h: r.height }; }
    // Rahmenlinien eines Elements als schmale Rechtecke (je Seite eines), in ziel
    function randSeiten(cs, r, eb, ziel) {
      [['Top', 0], ['Bottom', 1], ['Left', 2], ['Right', 3]].forEach(function (sd) {
        var w = parseFloat(cs['border' + sd[0] + 'Width']) || 0, art = cs['border' + sd[0] + 'Style'], c = farbe(cs['border' + sd[0] + 'Color']);
        if (w <= 0 || art === 'none' || art === 'hidden' || !c || c.a === 0) return;
        var l = sd[1] === 2 ? r.left - w / 2 : sd[1] === 3 ? r.right - w / 2 : r.left - w / 2, t = sd[1] === 0 ? r.top - w / 2 : sd[1] === 1 ? r.bottom - w / 2 : r.top - w / 2;
        var ww = sd[1] < 2 ? r.width + w : w, hh = sd[1] < 2 ? w : r.height + w;
        ziel.push({ x: l - L, y: t - T, w: ww, h: hh, c: c, art: art, e: eb });
      });
    }
    // Gleichmässige Kontur (alle vier Seiten gleich): eine Linie um das ganze (abgerundete) Rechteck. Sonst null.
    function konturGleich(cs, r, eb, rad) {
      var ns = ['Top', 'Right', 'Bottom', 'Left'], w = parseFloat(cs.borderTopWidth) || 0, art = cs.borderTopStyle, col = cs.borderTopColor, c = farbe(col);
      if (w <= 0 || art === 'none' || art === 'hidden' || !c || c.a === 0) return null;
      for (var i = 1; i < 4; i++) {
        if ((parseFloat(cs['border' + ns[i] + 'Width']) || 0) !== w || cs['border' + ns[i] + 'Style'] !== art || cs['border' + ns[i] + 'Color'] !== col) return null;
      }
      return { x: r.left - L, y: r.top - T, w: r.width, h: r.height, bw: w, c: c, art: art, rad: rad, kontur: true, e: eb };
    }
    Array.prototype.forEach.call(s.children, function (k, i) {
      var inf = ebenen[i];
      if (inf.rahmen) {
        var kr = k.getBoundingClientRect();
        inf.box = lage(kr);
        var kcs = getComputedStyle(k), dk = parseFloat(kcs.opacity);
        if (isFinite(dk) && dk < 0.999) inf.deck = Math.max(0, dk);   // Runde 6: Deckkraft des ganzen Rahmens (ExtGState beim Zeichnen)
        // Ebenen: ausgeblendeter oder nicht druckbarer Rahmen (visibility:hidden, display:none) kommt nicht ins PDF. Seine Füllung, sein Bild und seine Kontur
        // würden sonst trotzdem gemessen und gezeichnet (Text und SVG fehlten schon, weil dort die Kinder die Sichtbarkeit erben).
        if (kcs.visibility === 'hidden' || kcs.display === 'none') { inf.objekt = false; inf.verborgen = true; }
        if (inf.objekt) objektMasse(k, kcs, kr, inf);
      }
      if (inf.objekt && inf.rahmen.link) inf.link = String(inf.rahmen.link);
    });
    // Runde 6: Füllung, Kontur, Eckenradius, Bildlage und (wo möglich) Vektor eines Objekts, aus dem berechneten Stil des Rahmens
    function objektMasse(k, cs, kr, inf) {
      var rad = eckenRadien(cs, kr.width, kr.height), bg = farbe(cs.backgroundColor), kon = konturGleich(cs, kr, inf.i, rad), bw = kon ? kon.bw : 0;
      if (bg && bg.a > 0) inf.fl = [{ x: kr.left - L, y: kr.top - T, w: kr.width, h: kr.height, c: bg, rad: hatRadius(rad) ? rad : null, e: inf.i }];
      if (kon) inf.ln = [kon]; else { inf.ln = []; randSeiten(cs, kr, inf.i, inf.ln); if (!inf.ln.length) inf.ln = null; }
      var typ = inf.rahmen.typ, innen = radiusMinus(rad, bw);
      if (typ === 'bild') {
        var im = k.querySelector('.lw-objekt-bild'), ir = im ? im.getBoundingClientRect() : kr, ics = im ? getComputedStyle(im) : null;
        inf.bild = { box: lage(ir), fit: ics ? ics.objectFit : 'fill', pos: positionLesen(ics ? ics.objectPosition : ''), rad: innen };
      } else if (typ !== 'medium') {
        var sv = k.querySelectorAll('svg');
        if (sv.length === 1 && !k.querySelector('img,canvas,video,audio,iframe,.lw-form-text,.lw-unbekannt') && !String(k.textContent || '').trim()) {
          var sr2 = sv[0].getBoundingClientRect();
          if (sr2.width > 0.01 && sr2.height > 0.01) {
            var mod = svgLies(sv[0], { berechnet: true });
            if (mod.ok && !mod.hatText) inf.vek = { modell: mod, box: lage(sr2), rad: innen };
          }
        }
      }
    }
    var sbg = farbe(getComputedStyle(s).backgroundColor);
    if (sbg && sbg.a > 0 && !(sbg.r === 1 && sbg.g === 1 && sbg.b === 1)) d.flaechen.push({ x: 0, y: 0, w: sr.width, h: sr.height, c: sbg, e: -1 });
    // Textrahmen mit genau einem Ausfüllfeld: hat der Rahmen Rand oder Füllung (so übernimmt «Frei gestalten» Kreis und Kästchen), gehören sie dem Formularfeld
    // (sonst stünden Rahmenlinie und Widget doppelt da). Das Feld nimmt dann die Lage und den Stil des Rahmens.
    var feldRahmen = new Map();
    if (fo.felderAn && fo.karte) Array.prototype.forEach.call(s.children, function (k) {
      if (!k.classList.contains('lw-rahmen') || k.classList.contains('lw-objekt')) return;
      var fl1 = k.querySelectorAll('.lw-feld[data-block]');
      if (fl1.length !== 1 || !fo.karte[fl1[0].getAttribute('data-block')]) return;
      var kc = getComputedStyle(k), kbg = farbe(kc.backgroundColor);
      if (!((parseFloat(kc.borderTopWidth) || 0) > 0 && kc.borderTopStyle !== 'none') && !(kbg && kbg.a > 0)) return;
      feldRahmen.set(k, fl1[0].querySelector('.lw-feld-flaeche'));
    });
    // Bilder: Lage aus der gesetzten Grösse des img (die Bilddaten laden im DOM asynchron und werden hier nicht gebraucht)
    Array.prototype.forEach.call(s.querySelectorAll('figure.lw-bild[data-block] img'), function (img) {
      var r = img.getBoundingClientRect();
      if (r.width > 0.01 && r.height > 0.01 && !inObjekt(img)) {
        var ics = getComputedStyle(img);
        // Runde 6: object-fit/-position und Eckenradius des Bildes. «fill» (Vorgabe der Anzeige) bleibt wie bisher «einpassen», damit sich nichts ändert.
        d.bilder.push(Object.assign(lage(r), { blockId: img.parentNode.getAttribute('data-block'), e: ebene(img), fit: ics.objectFit === 'fill' ? 'contain' : ics.objectFit,
          pos: positionLesen(ics.objectPosition), rad: eckenRadien(ics, r.width, r.height) }));
      }
    });
    // Ausfüllfelder: die Fläche ist der Ort des Formularfelds
    Array.prototype.forEach.call(s.querySelectorAll('.lw-feld[data-block] .lw-feld-flaeche'), function (f) {
      var rk = f.closest('.lw-rahmen'), ad = !!(rk && feldRahmen.get(rk) === f), q = ad ? rk : f, r = q.getBoundingClientRect();
      if (!(r.width > 0.01 && r.height > 0.01) && !inObjekt(f)) d.felderOhne.push(f.parentNode.getAttribute('data-block'));
      if (r.width > 0.01 && r.height > 0.01 && !inObjekt(f)) {
        var fcs = getComputedStyle(q), fbg = farbe(fcs.backgroundColor), frd = eckenRadien(fcs, r.width, r.height), fbw = parseFloat(fcs.borderTopWidth) || 0, fbc = farbe(fcs.borderTopColor);
        d.felder.push(Object.assign(lage(r), { blockId: f.parentNode.getAttribute('data-block'), e: ebene(f), rad: frd, fuell: fbg && fbg.a > 0 ? fbg : null,
          rand: fbw > 0 && fcs.borderTopStyle !== 'none' && fbc && fbc.a > 0 ? { w: fbw, c: fbc } : null }));
      }
    });
    // Flächen und Linien aller Elemente (ohne Bilder: die werden als Bild gesetzt; ohne Objekte: die kommen als Ganzes als Bild)
    Array.prototype.forEach.call(s.querySelectorAll('*'), function (e) {
      if (e.tagName === 'IMG' || inObjekt(e)) return;
      var cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      // Ausfüllfelder, die als echte Formularfelder kommen, zeichnen sich selbst (Rand, Füllung): hier nicht doppelt
      if (feldRahmen.has(e)) return;
      if (fo.felderAn && e.classList && e.classList.contains('lw-feld-flaeche') && e.parentNode && fo.karte && fo.karte[e.parentNode.getAttribute('data-block')]) return;
      var inline = cs.display === 'inline', rects = inline ? Array.prototype.slice.call(e.getClientRects()) : [e.getBoundingClientRect()];
      var bg = farbe(cs.backgroundColor), eb = ebene(e);
      rects.forEach(function (r) {
        if (r.width < 0.01 || r.height < 0.01) return;
        var rad = inline ? null : eckenRadien(cs, r.width, r.height), rund = hatRadius(rad);
        if (bg && bg.a > 0) d.flaechen.push({ x: r.left - L, y: r.top - T, w: r.width, h: r.height, c: bg, e: eb, rad: rund ? rad : null });
        if (inline) return;
        var kon = rund ? konturGleich(cs, r, eb, rad) : null;   // Runde 6: abgerundete Rahmen mit gleicher Kontur als eine Linie um den Pfad
        if (kon) d.linien.push(kon); else randSeiten(cs, r, eb, d.linien);
      });
      // Linien, die per ::before gezeichnet sind (Trennlinie über den Fussnoten)
      if (!inline && cs.position === 'absolute') {
        var pb = getComputedStyle(e, '::before'), pw = parseFloat(pb.borderTopWidth) || 0, pc = farbe(pb.borderTopColor), pbr = e.getBoundingClientRect();
        if (pb.content && pb.content !== 'none' && pb.content !== 'normal' && pb.position === 'absolute' && pw > 0 && pb.borderTopStyle !== 'none' && pc && pc.a > 0) {
          var pbw = parseFloat(pb.width) || 0;
          if (pbw > 0) d.linien.push({ x: pbr.left + (parseFloat(pb.left) || 0) - L, y: pbr.top + (parseFloat(pb.top) || 0) - T, w: pbw, h: pw, c: pc, art: pb.borderTopStyle, e: eb });
        }
      }
    });
    // Runde 6: Inline-SVG (Symbole, Grafiken) als Vektor. Im Lernpfad-Weg trägt die Unterlage sie schon. Text im SVG liest der Wort-Läufer unten.
    if (!lpUnterlage) Array.prototype.forEach.call(s.querySelectorAll('svg'), function (sv) {
      if (inObjekt(sv) || (sv.parentNode && sv.parentNode.closest && sv.parentNode.closest('svg'))) return;
      var r = sv.getBoundingClientRect();
      if (r.width < 0.01 || r.height < 0.01) return;
      var mod = svgLies(sv, { berechnet: true, groesse: { w: r.width, h: r.height } }), it = Object.assign(lage(r), { modell: mod, e: ebene(sv) });
      if (!mod.ok) { try { it.roh = svgAlsText(sv, r.width, r.height); } catch (err) { it.roh = null; } }
      d.svgs.push(it);
    });
    // Lage der Blöcke (Ziel für Sprünge und Lesezeichen) und Rechtecke der anklickbaren Stellen
    Array.prototype.forEach.call(s.querySelectorAll('[data-block]'), function (b) {
      var id = b.getAttribute('data-block'), r = b.getBoundingClientRect();
      if (id && !d.bloecke[id] && (r.width > 0.01 || r.height > 0.01)) d.bloecke[id] = lage(r);
    });
    function sichtbar(e) { var c2 = getComputedStyle(e); return c2.display !== 'none' && c2.visibility !== 'hidden' && !inObjekt(e); }
    Array.prototype.forEach.call(s.querySelectorAll('.lw-rahmen a[href], .lw-zusatz a[href]'), function (a) {
      var href = String(a.getAttribute('href') || '').trim();
      if (!href || !sichtbar(a)) return;
      var ziel = href.charAt(0) === '#' ? { block: href.slice(1) } : { uri: href };
      Array.prototype.forEach.call(a.getClientRects(), function (r) { if (r.width > 0.5 && r.height > 0.5) d.links.push(Object.assign(lage(r), ziel, { e: ebene(a) })); });
    });
    Array.prototype.forEach.call(s.querySelectorAll('.lw-rahmen span[data-lw-ref]'), function (a) {
      if (a.getAttribute('data-fehlt') === 'true' || !sichtbar(a)) return;
      Array.prototype.forEach.call(a.getClientRects(), function (r) { if (r.width > 0.5 && r.height > 0.5) d.links.push(Object.assign(lage(r), { block: a.getAttribute('data-lw-ref'), e: ebene(a) })); });
    });
    Array.prototype.forEach.call(s.querySelectorAll('.lw-vz-eintrag[data-ziel]'), function (a) {
      var r = a.getBoundingClientRect();
      if (r.width > 0.5 && r.height > 0.5 && sichtbar(a)) d.links.push(Object.assign(lage(r), { block: a.getAttribute('data-ziel'), e: ebene(a) }));
    });
    // Wörter (Text in Objekten nicht: der steckt im Bild des Objekts)
    var tw = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), n, rg = document.createRange(), stile = new Map(), liste = [];
    while ((n = tw.nextNode())) {
      if (!/\S/.test(n.nodeValue)) continue;
      if (inObjekt(n.parentNode)) continue;
      var par = n.parentNode, st = stile.get(par);
      if (!st) { var cs0 = getComputedStyle(par); if (cs0.display === 'none' || cs0.visibility === 'hidden') { stile.set(par, 0); continue; } st = stilVon(par); stile.set(par, st); }
      if (!st) continue;
      var re = /\S+/g, m;
      while ((m = re.exec(n.nodeValue))) {
        stuecke(rg, n, m.index, m.index + m[0].length, trennt).forEach(function (sk, ski, alleSk) {
          var text = n.nodeValue.slice(sk.a, sk.b), karte = null;
          if (trennt && (text.indexOf(WEICH) >= 0 || n.nodeValue.charAt(sk.b) === WEICH)) {
            // Weiche Trennstellen sind kein Text. Nur wo die Zeile wirklich dort endet (das Wort geht in der nächsten Zeile weiter), steht ein Trennstrich.
            var roh = text, bricht = ski < alleSk.length - 1 && (roh.charAt(roh.length - 1) === WEICH || n.nodeValue.charAt(sk.b) === WEICH);
            text = ''; karte = [];
            for (var ci = 0; ci < roh.length; ci++) if (roh.charAt(ci) !== WEICH) { text += roh.charAt(ci); karte.push(ci); }
            if (bricht) { text += '-'; karte.push(Math.max(0, roh.length - 1)); }
            if (!text) return;
          }
          var lf = hat ? laeufe(text, hat) : [{ a: 0, b: text.length, ok: true }];
          lf.forEach(function (lauf) {
            var r = sk.r;
            if (lf.length > 1) { rg.setStart(n, sk.a + (karte ? karte[lauf.a] : lauf.a)); rg.setEnd(n, sk.a + (karte ? karte[lauf.b - 1] + 1 : lauf.b)); r = rg.getBoundingClientRect(); }
            if (r.width < 0.01 && r.height < 0.01) return;
            var t = text.slice(lauf.a, lauf.b);
            if (!lauf.ok) {
              d.zeichen.push({ t: t, x: r.left - L, y: r.top - T, w: r.width, h: r.height, bild: zeichenBild(t, r, getComputedStyle(par)), e: ebene(par) });
              return;
            }
            liste.push({ t: t, x: r.left - L, top: r.top - T, w: r.width, h: r.height, st: st, knoten: n, ext: r.left - L + r.width, e: ebene(par) });
          });
        });
      }
    }
    liste.forEach(function (w, k) {
      var nx = liste[k + 1];
      if (!nx) return;
      var gleicheZeile = Math.abs(nx.top - w.top) < w.h * 0.5 && nx.x >= w.x;
      if (!gleicheZeile) return;
      if (nx.x - (w.x + w.w) > w.st.fs * 0.1) w.leer = true;       // Wortzwischenraum: für die Textauswahl ein Leerzeichen anhängen
      if (nx.knoten === w.knoten) w.ext = nx.x;                    // Unterstreichung läuft über die Lücke durch
    });
    d.woerter = liste;
    if (s.parentNode) s.parentNode.removeChild(s);   // Runde 6: die Seite ist gemessen und gehört nicht mehr in den Behälter (Speicher bei vielen Seiten)
    return d;
  }

  /* ======================= Runde 6: freies Gestalten (Füllung, Kontur, Radius, Deckkraft, Bildlage, SVG) =======================
     Gelesen wird, was das DOM zeigt (berechneter Stil des Rahmens): was der Editor anzeigt, steht im PDF. Masse hier in px des Messbehälters, beim
     Zeichnen mit dem Faktor F in pt. Alles unten sind reine Rechenhilfen (im Test ohne Browser geprüft: material-bau/werkzeug/test-pdf-frei.js). */
  var KAPPA = 0.5522847498, DPI_BILD = 300, DPI_SVG = 600, SVG_MAX_PX = 4096;
  /* Eckenradien [oben links, oben rechts, unten rechts, unten links] in px. Sind sie zu gross, werden alle gleich verkleinert (CSS-Regel). */
  function eckenRadien(cs, w, h) {
    var ns = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];
    var r = ns.map(function (n) {
      var t = String(cs['border' + n + 'Radius'] || '0').split(/\s+/)[0], v = parseFloat(t) || 0;
      return Math.max(0, /%$/.test(t) ? v / 100 * Math.min(w, h) : v);
    });
    var f = 1;
    [[r[0] + r[1], w], [r[3] + r[2], w], [r[0] + r[3], h], [r[1] + r[2], h]].forEach(function (p) { if (p[0] > p[1] && p[0] > 0) f = Math.min(f, p[1] / p[0]); });
    return r.map(function (x) { return x * f; });
  }
  function hatRadius(r) { return !!r && (r[0] > 0.01 || r[1] > 0.01 || r[2] > 0.01 || r[3] > 0.01); }
  function radiusMinus(r, d) { return r ? r.map(function (x) { return Math.max(0, x - d); }) : null; }
  /* Pfad eines (abgerundeten) Rechtecks als PDF-Operatoren. x, y = links unten (PDF-Koordinaten), alles in pt. */
  function rundOps(L, x, y, w, h, rad) {
    if (!hatRadius(rad)) return [L.rectangle(x, y, w, h)];
    var tl = rad[0], tr = rad[1], br = rad[2], bl = rad[3], k = KAPPA, o = y + h, r = x + w, ops = [L.moveTo(x + tl, o), L.lineTo(r - tr, o)];
    // Ecken mit Radius 0 sind ein Punkt (keine Kurve der Länge 0: manche Programme zeichnen sie falsch)
    if (tr > 0) ops.push(L.appendBezierCurve(r - tr + tr * k, o, r, o - tr + tr * k, r, o - tr));
    ops.push(L.lineTo(r, y + br));
    if (br > 0) ops.push(L.appendBezierCurve(r, y + br - br * k, r - br + br * k, y, r - br, y));
    ops.push(L.lineTo(x + bl, y));
    if (bl > 0) ops.push(L.appendBezierCurve(x + bl - bl * k, y, x, y + bl - bl * k, x, y + bl));
    ops.push(L.lineTo(x, o - tl));
    if (tl > 0) ops.push(L.appendBezierCurve(x, o - tl + tl * k, x + tl - tl * k, o, x + tl, o));
    ops.push(L.closePath());
    return ops;
  }
  /* object-position: [{p: 0..1} | {px}, …] für x und y */
  function positionLesen(text) {
    var t = String(text || '50% 50%').trim().split(/\s+/);
    function eins(w) {
      if (w === 'left' || w === 'top') return { p: 0 };
      if (w === 'right' || w === 'bottom') return { p: 1 };
      var v = parseFloat(w);
      if (!isFinite(v)) return { p: 0.5 };
      return /%$/.test(w) ? { p: v / 100 } : { px: v };
    }
    return [eins(t[0]), eins(t.length > 1 ? t[1] : '50%')];
  }
  /* Lage des Bildes (nb x nh) im Kasten (bb x bh) bei object-fit; relativ zum Kasten, bei «cover» ragt es hinaus (wird abgeschnitten). */
  function passeEin(fit, nb, nh, bb, bh, pos) {
    var f = fit || 'fill', w, h, p = pos || [{ p: 0.5 }, { p: 0.5 }];
    if (!(nb > 0 && nh > 0) || f === 'fill') return { x: 0, y: 0, w: bb, h: bh };
    var k = f === 'cover' ? Math.max(bb / nb, bh / nh) : f === 'none' ? 1 : f === 'scale-down' ? Math.min(1, Math.min(bb / nb, bh / nh)) : Math.min(bb / nb, bh / nh);
    w = nb * k; h = nh * k;
    return { x: p[0].px != null ? p[0].px : (bb - w) * p[0].p, y: p[1].px != null ? p[1].px : (bh - h) * p[1].p, w: w, h: h };
  }
  function bytesAusDataUrl2(d) { var b = atob(d.split(',')[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }

  /* ---------- SVG als Vektor ----------
     svgLies(wurzel, opt) liest ein SVG-Element (DOM-Element oder gleich gebaute Attrappe) in ein Modell { ok, grund, vb, par, teile[], hatText }.
     Unterstützt: path, rect (auch abgerundet), circle, ellipse, line, polyline, polygon, g, transform, Füllung, Kontur (Breite, Strichmuster, Enden, Ecken),
     Deckkraft, currentColor. Nicht unterstützt (ok = false, dann wird gerastert): Verläufe, Muster, Marker, Masken, Filter, use, image, Text (nur in Dateien;
     im Dokument-DOM steht Text schon als echter Text da), fill-rule evenodd wird als nonzero gezeichnet.
     opt.berechnet: Stil aus getComputedStyle (Inline-SVG im Dokument); sonst aus Attributen und style (SVG-Dateien). opt.farbe: currentColor (Standard dunkel). */
  var SVG_FARBEN = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', gray: '#808080', grey: '#808080', yellow: '#ffff00', orange: '#ffa500', transparent: 'none' };
  function farbeSvg(t, aktuell) {
    t = String(t == null ? '' : t).trim().toLowerCase();
    if (!t || t === 'none' || t === 'transparent') return { c: null };
    if (t === 'currentcolor') return { c: aktuell || { r: 0.173, g: 0.063, b: 0.055, a: 1 } };
    if (t.indexOf('url(') === 0) return { nein: 'Verlauf oder Muster' };
    if (SVG_FARBEN[t]) t = SVG_FARBEN[t];
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t);
    if (m) {
      var h = m[1].length === 3 ? m[1].replace(/./g, function (x) { return x + x; }) : m[1];
      return { c: { r: parseInt(h.substr(0, 2), 16) / 255, g: parseInt(h.substr(2, 2), 16) / 255, b: parseInt(h.substr(4, 2), 16) / 255, a: 1 } };
    }
    var f = farbe(t);
    return f ? { c: f } : { nein: 'Farbe «' + t + '»' };
  }
  var MAT_ID = [1, 0, 0, 1, 0, 0];
  function matMal(m1, m2) {   // zuerst m2, dann m1
    return [m1[0] * m2[0] + m1[2] * m2[1], m1[1] * m2[0] + m1[3] * m2[1], m1[0] * m2[2] + m1[2] * m2[3], m1[1] * m2[2] + m1[3] * m2[3],
      m1[0] * m2[4] + m1[2] * m2[5] + m1[4], m1[1] * m2[4] + m1[3] * m2[5] + m1[5]];
  }
  function matLesen(text) {
    var m = MAT_ID, re = /(\w+)\s*\(([^)]*)\)/g, t;
    while ((t = re.exec(String(text || '')))) {
      var a = t[2].split(/[\s,]+/).filter(Boolean).map(parseFloat), n = t[1], x;
      if (n === 'translate') x = [1, 0, 0, 1, a[0] || 0, a[1] || 0];
      else if (n === 'scale') x = [a[0], 0, 0, a.length > 1 ? a[1] : a[0], 0, 0];
      else if (n === 'rotate') {
        var w = (a[0] || 0) * Math.PI / 180, c = Math.cos(w), s = Math.sin(w);
        x = [c, s, -s, c, 0, 0];
        if (a.length >= 3) x = matMal(matMal([1, 0, 0, 1, a[1], a[2]], x), [1, 0, 0, 1, -a[1], -a[2]]);
      }
      else if (n === 'matrix' && a.length === 6) x = a;
      else if (n === 'skewX') x = [1, 0, Math.tan((a[0] || 0) * Math.PI / 180), 1, 0, 0];
      else if (n === 'skewY') x = [1, Math.tan((a[0] || 0) * Math.PI / 180), 0, 1, 0, 0];
      else return null;
      if (!x.every(isFinite)) return null;
      m = matMal(m, x);
    }
    return m;
  }
  function ellipsePfad(cx, cy, rx, ry) {
    var k = KAPPA;
    return 'M' + (cx + rx) + ' ' + cy + 'C' + (cx + rx) + ' ' + (cy + ry * k) + ' ' + (cx + rx * k) + ' ' + (cy + ry) + ' ' + cx + ' ' + (cy + ry) +
      'C' + (cx - rx * k) + ' ' + (cy + ry) + ' ' + (cx - rx) + ' ' + (cy + ry * k) + ' ' + (cx - rx) + ' ' + cy +
      'C' + (cx - rx) + ' ' + (cy - ry * k) + ' ' + (cx - rx * k) + ' ' + (cy - ry) + ' ' + cx + ' ' + (cy - ry) +
      'C' + (cx + rx * k) + ' ' + (cy - ry) + ' ' + (cx + rx) + ' ' + (cy - ry * k) + ' ' + (cx + rx) + ' ' + cy + 'Z';
  }
  function rechteckPfad(x, y, w, h, rx, ry) {
    rx = Math.min(Math.max(0, rx), w / 2); ry = Math.min(Math.max(0, ry), h / 2);
    if (!(rx > 0 && ry > 0)) return 'M' + x + ' ' + y + 'H' + (x + w) + 'V' + (y + h) + 'H' + x + 'Z';
    var k = KAPPA, r = x + w, b = y + h;
    return 'M' + (x + rx) + ' ' + y + 'H' + (r - rx) + 'C' + (r - rx + rx * k) + ' ' + y + ' ' + r + ' ' + (y + ry - ry * k) + ' ' + r + ' ' + (y + ry) +
      'V' + (b - ry) + 'C' + r + ' ' + (b - ry + ry * k) + ' ' + (r - rx + rx * k) + ' ' + b + ' ' + (r - rx) + ' ' + b + 'H' + (x + rx) +
      'C' + (x + rx - rx * k) + ' ' + b + ' ' + x + ' ' + (b - ry + ry * k) + ' ' + x + ' ' + (b - ry) + 'V' + (y + ry) +
      'C' + x + ' ' + (y + ry - ry * k) + ' ' + (x + rx - rx * k) + ' ' + y + ' ' + (x + rx) + ' ' + y + 'Z';
  }
  function svgLies(wurzel, opt) {
    opt = opt || {};
    var M = { ok: true, grund: '', vb: null, par: { none: false, slice: false, ax: 0.5, ay: 0.5 }, teile: [], hatText: false };
    function nein(g) { if (M.ok) { M.ok = false; M.grund = g; } }
    function zahl(v, d) { var n = parseFloat(v); return isFinite(n) ? n : (d || 0); }
    function attr(e, n) { var v = e.getAttribute(n); return v == null ? null : v; }
    var vb = String(attr(wurzel, 'viewBox') || '').trim().split(/[\s,]+/).map(parseFloat);
    if (vb.length === 4 && vb.every(isFinite) && vb[2] > 0 && vb[3] > 0) M.vb = vb;
    else {
      var bw = zahl(attr(wurzel, 'width')), bh = zahl(attr(wurzel, 'height'));
      if (bw > 0 && bh > 0) M.vb = [0, 0, bw, bh]; else if (opt.groesse) M.vb = [0, 0, opt.groesse.w, opt.groesse.h]; else nein('Grösse unbekannt');
    }
    var pa = String(attr(wurzel, 'preserveAspectRatio') || 'xMidYMid meet').trim().split(/\s+/);
    if (pa[0] === 'none') M.par.none = true;
    else { M.par.ax = /xMin/.test(pa[0]) ? 0 : /xMax/.test(pa[0]) ? 1 : 0.5; M.par.ay = /YMin/.test(pa[0]) ? 0 : /YMax/.test(pa[0]) ? 1 : 0.5; M.par.slice = pa[1] === 'slice'; }
    var AUS = { defs: 1, title: 1, desc: 1, metadata: 1, lineargradient: 1, radialgradient: 1, clippath: 1, mask: 1, marker: 1, pattern: 1, filter: 1, symbol: 1, script: 1 };
    var FORMEN = { path: 1, rect: 1, circle: 1, ellipse: 1, line: 1, polyline: 1, polygon: 1 };
    function stilLesen(e, erbe) {
      var s = {}, k, cs, st = {};
      for (k in erbe) s[k] = erbe[k];
      if (opt.berechnet) {
        cs = window.getComputedStyle(e);
        s.fill = cs.fill; s.stroke = cs.stroke; s.sw = zahl(cs.strokeWidth, 1); s.fo = zahl(cs.fillOpacity, 1); s.so = zahl(cs.strokeOpacity, 1);
        s.dash = cs.strokeDasharray; s.cap = cs.strokeLinecap; s.join = cs.strokeLinejoin; s.regel = cs.fillRule; s.vek = cs.vectorEffect;
        s.anzeige = cs.display; s.sicht = cs.visibility; s.color = cs.color; s.deck = erbe.deck * zahl(cs.opacity, 1);
        return s;
      }
      String(attr(e, 'style') || '').split(';').forEach(function (t) { var i = t.indexOf(':'); if (i > 0) st[t.slice(0, i).trim().toLowerCase()] = t.slice(i + 1).trim(); });
      function w(n) { var v = st[n] != null ? st[n] : attr(e, n); return v === 'inherit' ? null : v; }
      var v;
      if ((v = w('fill')) != null) s.fill = v; if ((v = w('stroke')) != null) s.stroke = v;
      if ((v = w('stroke-width')) != null) s.sw = zahl(v, 1); if ((v = w('fill-opacity')) != null) s.fo = zahl(v, 1); if ((v = w('stroke-opacity')) != null) s.so = zahl(v, 1);
      if ((v = w('stroke-dasharray')) != null) s.dash = v; if ((v = w('stroke-linecap')) != null) s.cap = v; if ((v = w('stroke-linejoin')) != null) s.join = v;
      if ((v = w('fill-rule')) != null) s.regel = v; if ((v = w('vector-effect')) != null) s.vek = v; if ((v = w('color')) != null) s.color = v;
      if ((v = w('display')) != null) s.anzeige = v; if ((v = w('visibility')) != null) s.sicht = v;
      s.deck = erbe.deck * zahl(w('opacity'), 1);
      return s;
    }
    function geh(e, erbe, tf) {
      var tag = String(e.localName || e.tagName || '').toLowerCase();
      if (AUS[tag]) return;
      if (tag === 'text' || tag === 'tspan') { M.hatText = true; if (!opt.berechnet) nein('Text'); return; }
      if (tag === 'use' || tag === 'image' || tag === 'foreignobject' || tag === 'style' && !opt.berechnet) { nein('«' + tag + '»'); return; }
      if (tag === 'style') return;
      ['clip-path', 'mask', 'filter', 'marker-start', 'marker-mid', 'marker-end'].forEach(function (n) { var v = attr(e, n); if (v && v !== 'none') nein(n); });
      var s = stilLesen(e, erbe), t = attr(e, 'transform') ? matLesen(attr(e, 'transform')) : MAT_ID;
      if (!t) { nein('transform'); return; }
      var tf2 = matMal(tf, t);
      if (s.anzeige === 'none') return;
      if (tag === 'g' || tag === 'a' || tag === 'svg' && e !== wurzel) {
        if (tag === 'svg') { nein('verschachteltes SVG'); return; }
        Array.prototype.forEach.call(e.children || [], function (k) { geh(k, s, tf2); });
        return;
      }
      if (tag === 'svg') {   // Wurzel: ihre Kinder
        Array.prototype.forEach.call(e.children || [], function (k) { geh(k, s, tf); });
        return;
      }
      if (!FORMEN[tag]) { nein('«' + tag + '»'); return; }
      if (s.sicht === 'hidden' || s.sicht === 'collapse') return;
      var d = '', n = function (a) { return zahl(attr(e, a)); }, lin = tag === 'line' || tag === 'polyline';
      if (tag === 'path') d = attr(e, 'd') || '';
      else if (tag === 'rect') { var rx = attr(e, 'rx') != null ? n('rx') : n('ry'), ry = attr(e, 'ry') != null ? n('ry') : rx; d = rechteckPfad(n('x'), n('y'), n('width'), n('height'), rx, ry); }
      else if (tag === 'circle') d = ellipsePfad(n('cx'), n('cy'), n('r'), n('r'));
      else if (tag === 'ellipse') d = ellipsePfad(n('cx'), n('cy'), n('rx'), n('ry'));
      else if (tag === 'line') d = 'M' + n('x1') + ' ' + n('y1') + 'L' + n('x2') + ' ' + n('y2');
      else {
        var pk = String(attr(e, 'points') || '').trim().split(/[\s,]+/).map(parseFloat).filter(isFinite), q = '';
        for (var i = 0; i + 1 < pk.length; i += 2) q += (i ? 'L' : 'M') + pk[i] + ' ' + pk[i + 1];
        d = q + (tag === 'polygon' && q ? 'Z' : '');
      }
      if (!d || /^\s*$/.test(d)) return;
      var aktuell = farbeSvg(s.color).c || undefined, fc = lin ? { c: null } : farbeSvg(s.fill, aktuell), sc = farbeSvg(s.stroke, aktuell);
      if (fc.nein) { nein(fc.nein); return; }
      if (sc.nein) { nein(sc.nein); return; }
      var dash = null;
      if (s.dash && s.dash !== 'none') { dash = String(s.dash).split(/[\s,]+/).map(parseFloat).filter(isFinite); if (!dash.length || dash.every(function (x) { return x <= 0; })) dash = null; }
      var sw = sc.c && s.sw > 0 ? s.sw : 0;
      if (!fc.c && !sw) return;
      M.teile.push({ d: d, fill: fc.c, fa: s.fo * s.deck * (fc.c ? fc.c.a : 1), stroke: sw ? sc.c : null, sa: s.so * s.deck * (sc.c ? sc.c.a : 1), sw: sw,
        dash: dash, cap: s.cap === 'round' ? 1 : s.cap === 'square' ? 2 : 0, join: s.join === 'round' ? 1 : s.join === 'bevel' ? 2 : 0,
        tf: tf2 === MAT_ID || tf2.join() === MAT_ID.join() ? null : tf2, nichtSkalieren: s.vek === 'non-scaling-stroke', evenodd: s.regel === 'evenodd' });
    }
    if (M.ok) geh(wurzel, { fill: 'black', stroke: 'none', sw: 1, fo: 1, so: 1, dash: 'none', cap: 'butt', join: 'miter', regel: 'nonzero', vek: 'none', color: opt.farbeText || '#2C100E', anzeige: 'inline', sicht: 'visible', deck: 1 }, MAT_ID);
    return M;
  }
  /* Zeichnet ein SVG-Modell in den Kasten (x, yTop = Oberkante in PDF-Koordinaten, w, h in pt). ptProPx: pt je px (für non-scaling-stroke). */
  function svgZeichne(page, L, M, x, yTop, w, h, ptProPx, deck) {
    deck = deck == null ? 1 : deck;
    if (!M || !M.ok || !M.vb || !(w > 0 && h > 0)) return;
    var vb = M.vb, p = M.par, sx = w / vb[2], sy = h / vb[3], s;
    if (!p.none) { s = p.slice ? Math.max(sx, sy) : Math.min(sx, sy); sx = sy = s; }
    var ox = x + (w - vb[2] * sx) * (p.none ? 0 : p.ax), oy = yTop - (h - vb[3] * sy) * (p.none ? 0 : p.ay);
    var ops = [L.pushGraphicsState()];
    if (p.slice) ops.push(L.rectangle(x, yTop - h, w, h), L.clip(), L.endPath());
    // Der Pfad-Zeichner von pdf-lib spiegelt y selbst; die Matrix hier stellt «SVG-Einheit -> pt» her, so dass die Spiegelung passt.
    ops.push(L.concatTransformationMatrix(sx, 0, 0, sy, ox - sx * vb[0], oy + sy * vb[1]));
    page.pushOperators.apply(page, ops);
    M.teile.forEach(function (t) {
      page.pushOperators(L.pushGraphicsState(), L.setLineJoin(t.join));
      if (t.tf) page.pushOperators(L.concatTransformationMatrix(t.tf[0], -t.tf[1], -t.tf[2], t.tf[3], t.tf[4], -t.tf[5]));
      var sw = t.sw;
      if (t.nichtSkalieren && ptProPx) sw = t.sw * ptProPx / ((sx + sy) / 2);
      page.drawSvgPath(t.d, {
        x: 0, y: 0, scale: 1,
        color: t.fill ? L.rgb(t.fill.r, t.fill.g, t.fill.b) : undefined, opacity: Math.max(0, Math.min(1, t.fa * deck)),
        borderColor: t.stroke ? L.rgb(t.stroke.r, t.stroke.g, t.stroke.b) : undefined, borderOpacity: Math.max(0, Math.min(1, t.sa * deck)),
        borderWidth: t.stroke ? sw : 0, borderDashArray: t.dash && t.stroke ? t.dash : undefined, borderLineCap: t.cap
      });
      page.pushOperators(L.popGraphicsState());
    });
    page.pushOperators(L.popGraphicsState());
  }
  /* Inline-SVG als eigenständiger Text (für das Rastern, wenn es nicht als Vektor geht). Berechnete Stile werden festgeschrieben; Text steht schon als echter Text im PDF und fällt weg. */
  function svgAlsText(svgEl, w, h) {
    var klon = svgEl.cloneNode(true), a = [svgEl].concat(Array.prototype.slice.call(svgEl.querySelectorAll('*'))), b = [klon].concat(Array.prototype.slice.call(klon.querySelectorAll('*')));
    var P = [['fill', 'fill'], ['stroke', 'stroke'], ['stroke-width', 'strokeWidth'], ['stroke-dasharray', 'strokeDasharray'], ['stroke-linecap', 'strokeLinecap'], ['stroke-linejoin', 'strokeLinejoin'],
      ['fill-opacity', 'fillOpacity'], ['stroke-opacity', 'strokeOpacity'], ['opacity', 'opacity'], ['fill-rule', 'fillRule'], ['display', 'display'], ['visibility', 'visibility']];
    a.forEach(function (e, i) {
      var cs = window.getComputedStyle(e), t = '';
      P.forEach(function (p) { t += p[0] + ':' + cs[p[1]] + ';'; });
      b[i].setAttribute('style', t);
    });
    Array.prototype.slice.call(klon.querySelectorAll('text')).forEach(function (t) { t.parentNode.removeChild(t); });
    klon.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); klon.setAttribute('width', String(w)); klon.setAttribute('height', String(h));
    if (!klon.getAttribute('viewBox')) klon.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    return new XMLSerializer().serializeToString(klon);
  }
  /* Ziel in Pixeln für ein gerastertes SVG: mindestens 600 dpi in der Darstellungsgrösse, höchstens SVG_MAX_PX an der langen Seite (Speicher) */
  function svgRasterGroesse(wPt, hPt) {
    var f = DPI_SVG / 72, bw = wPt * f, bh = hPt * f, m = Math.max(bw, bh);
    if (m > SVG_MAX_PX) { bw = bw * SVG_MAX_PX / m; bh = bh * SVG_MAX_PX / m; }
    return { b: Math.max(1, Math.round(bw)), h: Math.max(1, Math.round(bh)), gedeckelt: m > SVG_MAX_PX };
  }
  /* Bild auf höchstens DPI_BILD in der Darstellungsgrösse verkleinern (nur wenn deutlich grösser); Ergebnis { bytes, typ, klein } */
  function bildSchaerfen(m, needPt) {
    var roh = function () { return { bytes: m.bytes(), typ: m.typ, klein: false }; };
    var ziel = Math.ceil(needPt / 72 * DPI_BILD);
    if (!(m.bpx > ziel * 1.15) || !(ziel > 0) || typeof document === 'undefined' || typeof Image === 'undefined' || !m.dataUrl) return Promise.resolve(roh());
    return new Promise(function (ja) {
      var img = new Image();
      img.onload = function () {
        try {
          var f = ziel / m.bpx, c = document.createElement('canvas'), jpeg = m.typ === 'image/jpeg';
          c.width = ziel; c.height = Math.max(1, Math.round(m.hpx * f));
          var g = c.getContext('2d');
          if (jpeg) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(img, 0, 0, c.width, c.height);
          var u = bytesAusDataUrl2(c.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.9));
          c.width = c.height = 1;   // Speicher der Leinwand freigeben
          var alt = roh();
          ja(u.length < alt.bytes.length ? { bytes: u, typ: jpeg ? 'image/jpeg' : 'image/png', klein: true } : alt);
        } catch (e) { ja(roh()); }
        img.onload = img.onerror = null; img.src = '';
      };
      img.onerror = function () { ja(roh()); };
      img.src = m.dataUrl;
    });
  }

  /* ======================= Zeichnen ======================= */
  /* Drehung eines Rahmens: Matrix für «im Uhrzeigersinn um die Mitte» in PDF-Koordinaten (y nach oben, also Gegenrichtung).
     Ergebnis [a, b, c, d, e, f] wie der PDF-Operator cm; null = nicht gedreht. */
  function drehMatrix(info, X, Y) {
    if (!info || !info.drehung || !info.box) return null;
    var bx = info.box, cx = X(bx.x + bx.w / 2), cy = Y(bx.y + bx.h / 2), w = -info.drehung * Math.PI / 180, c = Math.cos(w), s = Math.sin(w);
    // Rundungsreste (cos 270° = -1.8e-16) auf 0 setzen: lange Dezimalzahlen im Inhaltsstrom lesen manche Programme falsch
    c = Math.abs(c) < 1e-9 ? 0 : c; s = Math.abs(s) < 1e-9 ? 0 : s;
    return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
  }
  /* Spiegeln eines Objekts um die Mitte seines Rahmens (nur Bild und Form): Matrix für cm, null = nicht gespiegelt. Sie wird nach der Drehung gesetzt und wirkt
     darum zuerst auf die Punkte: erst spiegeln, dann drehen (wie im Editor). */
  function spiegelMatrix(info, X, Y) {
    if (!info || !info.box || !(info.spiegelH || info.spiegelV)) return null;
    var bx = info.box, cx = X(bx.x + bx.w / 2), cy = Y(bx.y + bx.h / 2), sx = info.spiegelH ? -1 : 1, sy = info.spiegelV ? -1 : 1;
    return [sx, 0, 0, sy, cx - sx * cx, cy - sy * cy];
  }
  function anwenden(m, p) { return m ? { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] } : p; }
  function zeichneSeite(pdf, page, d, fonts, metrik, extra) {
    var L = window.PDFLib, B = page.getWidth(), H = page.getHeight(), F = B / d.breite;
    function X(v) { return v * F; }
    function Y(v) { return H - v * F; }
    // Deckkraft: Grafikzustand mit ca/CA je Seite einmal je Wert anlegen
    var gsKarte = {}, deckF = 1;   // deckF: Deckkraft des Rahmens, in dem gerade gezeichnet wird (pdf-lib setzt bei opacity einen eigenen Zustand, darum mitrechnen)
    function gs(a) {
      a = Math.max(0, Math.min(1, a));
      var k = String(Math.round(a * 1000));
      if (!gsKarte[k]) gsKarte[k] = page.node.newExtGState('LWa' + k, pdf.context.obj({ Type: 'ExtGState', ca: a, CA: a }));
      return gsKarte[k];
    }
    function rundFuellen(r) {
      var ops = [L.pushGraphicsState()];
      if (r.c.a * deckF < 0.999) ops.push(L.setGraphicsState(gs(r.c.a * deckF)));
      ops.push(L.setFillingRgbColor(r.c.r, r.c.g, r.c.b));
      ops = ops.concat(rundOps(L, X(r.x), Y(r.y + r.h), r.w * F, r.h * F, r.rad.map(function (v) { return v * F; })));
      ops.push(L.fill(), L.popGraphicsState());
      page.pushOperators.apply(page, ops);
    }
    // Kontur um das (abgerundete) Rechteck: der Strich liegt innen am Rand, wie border im Browser
    function rundKontur(r) {
      var bw = Math.max(0.25, r.bw * F), h2 = bw / 2, ops = [L.pushGraphicsState()];
      if (r.c.a * deckF < 0.999) ops.push(L.setGraphicsState(gs(r.c.a * deckF)));
      ops.push(L.setStrokingRgbColor(r.c.r, r.c.g, r.c.b), L.setLineWidth(bw));
      if (r.art === 'dotted') ops.push(L.setDashPattern([bw, bw * 1.5], 0));   // eckige Punkte: Punkte der Länge 0 mit runden Enden zeigen manche Programme blass oder gar nicht
      else if (r.art === 'dashed') ops.push(L.setDashPattern([bw * 3, bw * 2], 0));
      ops = ops.concat(rundOps(L, X(r.x) + h2, Y(r.y + r.h) + h2, r.w * F - bw, r.h * F - bw, (r.rad || [0, 0, 0, 0]).map(function (v) { return Math.max(0, v * F - h2); })));
      ops.push(L.stroke(), L.popGraphicsState());
      page.pushOperators.apply(page, ops);
    }
    function rechteck(r) {
      if (r.rad && hatRadius(r.rad)) return rundFuellen(r);
      page.drawRectangle({ x: X(r.x), y: Y(r.y + r.h), width: r.w * F, height: r.h * F, color: L.rgb(r.c.r, r.c.g, r.c.b), opacity: r.c.a * deckF, borderWidth: 0 });
    }
    function linie(r) {
      if (r.kontur) return rundKontur(r);
      if (r.art !== 'dotted' && r.art !== 'dashed') return rechteck(r);
      // gepunktete oder gestrichelte Linie (Füll-Linie im Verzeichnis, Rahmen): als Strichlinie, nicht als volle Linie
      var waag = r.w >= r.h, dick = Math.max(0.6, (waag ? r.h : r.w) * F), a = r.art === 'dotted' ? [dick, dick * 1.6] : [dick * 3, dick * 2];
      var start = waag ? { x: X(r.x), y: Y(r.y + r.h / 2) } : { x: X(r.x + r.w / 2), y: Y(r.y) }, ende = waag ? { x: X(r.x + r.w), y: start.y } : { x: start.x, y: Y(r.y + r.h) };
      page.drawLine({ start: start, end: ende, thickness: dick, color: L.rgb(r.c.r, r.c.g, r.c.b), opacity: r.c.a * deckF, dashArray: a });
    }
    // Bild oder SVG im Kasten (px) nach object-fit und object-position; ragt es hinaus oder hat der Kasten runde Ecken: Zuschnitt per Clip
    function bildPlatz(ent, kasten, fit, pos, rad) {
      var p = passeEin(fit, ent.nb, ent.nh, kasten.w, kasten.h, pos), eps = 0.01;
      var klemm = p.x < -eps || p.y < -eps || p.x + p.w > kasten.w + eps || p.y + p.h > kasten.h + eps || hatRadius(rad);
      if (klemm) page.pushOperators.apply(page, [L.pushGraphicsState()].concat(rundOps(L, X(kasten.x), Y(kasten.y + kasten.h), kasten.w * F, kasten.h * F, (rad || [0, 0, 0, 0]).map(function (v) { return v * F; })), [L.clip(), L.endPath()]));
      if (ent.kind === 'svg') svgZeichne(page, L, ent.modell, X(kasten.x + p.x), Y(kasten.y + p.y), p.w * F, p.h * F, F, deckF);
      else if (ent.img) page.drawImage(ent.img, { x: X(kasten.x + p.x), y: Y(kasten.y + p.y + p.h), width: p.w * F, height: p.h * F });
      if (klemm) page.pushOperators(L.popGraphicsState());
    }
    // Bilder (an ihrer Stelle, object-fit wie im Editor) oder Platzhalter
    function bildBlock(b) {
      var bild = extra.bilder[b.blockId];
      if (bild) {
        bildPlatz(bild, b, b.fit || 'contain', b.pos, b.rad);
      } else {
        page.drawRectangle({ x: X(b.x), y: Y(b.y + b.h), width: b.w * F, height: b.h * F, color: L.rgb(0.953, 0.933, 0.902), borderColor: L.rgb(0.561, 0.243, 0.180), borderWidth: 0.75, borderDashArray: [3, 2] });
        var t = 'Bild fehlt', gr = Math.min(9, b.h * F * 0.4), f = fonts.rn;
        if (gr >= 4 && f.widthOfTextAtSize(t, gr) < b.w * F - 4) {
          page.drawText(t, { x: X(b.x) + (b.w * F - f.widthOfTextAtSize(t, gr)) / 2, y: Y(b.y + b.h / 2) - gr * 0.35, size: gr, font: f, color: L.rgb(0.561, 0.243, 0.180) });
        }
      }
    }
    // Zeichen, die die Schrift nicht hat: als Bild, wie der Browser sie zeigt
    function zeichen(z) {
      var bild = z.bild && extra.zeichenBilder[z.bild];
      if (bild) page.drawImage(bild, { x: X(z.x), y: Y(z.y + z.h), width: z.w * F, height: z.h * F });
    }
    var schluessel = new Map(), ES = extra.eingebettet || {};
    function wort(w) {
      var fk = fontKey(w.st), f = fonts[fk], size = w.st.fs * F, es = null;
      var t = w.st.tt ? umwandeln(w.t, w.st.tt) : w.t;   // Runde 3: Versalien wie am Bildschirm (text-transform)
      if (f && w.st.fam && w.st.fam.charAt(0) === 'e') {
        // Eingebettete Schrift: fehlt ihr ein Zeichen dieses Worts, steht das Wort in Inter (wie bei den Standardschriften ausserhalb von WinAnsi)
        es = ES[fk] || null;
        if (!es || !es.hat(t)) { f = null; es = null; }
      }
      if (!f || (w.st.fam && w.st.fam.charAt(0) !== 'e' && !winAnsi(t))) f = fonts[(w.st.kursiv ? 'k' : 'r') + (w.st.fett ? 'f' : 'n')];   // Zeichen ausserhalb von WinAnsi: Inter
      var mt = (es && es.met) || w.st.met || metrik, basis = Y(w.top + w.h * mt.asc / (mt.asc - mt.desc));   // st.met: Haken Lernpfad (Questrial)
      var teile = w.st.kap ? kapitaelchen(t) : [{ t: t, k: false }], KLEIN = 0.7;   // Kapitälchen: Kleinbuchstaben als Grossbuchstaben in 70 % (wie der Browser)
      var nat = 0, n = 0;
      teile.forEach(function (x) { nat += f.widthOfTextAtSize(x.t, x.k ? size * KLEIN : size); n += x.t.length; });
      var ziel = w.w * F, tc = 0, lsp = w.st.ls ? w.st.ls * F : 0;
      if (!lsp) { if (nat > 0 && Math.abs(ziel - nat) < nat * 0.25) tc = (ziel - nat) / Math.max(1, t.length); }
      else tc = (nat > 0 && Math.abs(ziel - nat - lsp * n) < nat * 0.25) ? (ziel - nat) / Math.max(1, n) : lsp;   // Laufweite: Grundwert, fein ausgeglichen
      var key = schluessel.get(f);
      if (!key) { key = page.node.newFontDictionary(f.name, f.ref); schluessel.set(f, key); }
      var c = w.st.col;
      // Kursiv ohne eigene Datei: Schrägstellung der Textmatrix (etwa 12 Grad)
      page.pushOperators(
        L.pushGraphicsState(), L.beginText(), L.setFillingRgbColor(c.r, c.g, c.b), L.setFontAndSize(key, size),
        L.setCharacterSpacing(tc), L.setTextMatrix(1, 0, es && es.schraeg ? 0.2126 : 0, 1, X(w.x), basis)
      );
      if (w.st.fb) page.pushOperators.apply(page, LW.lpPdf.fett(w.st, size));   // Haken Lernpfad: künstlich fett (Questrial hat nur einen Schnitt)
      if (teile.length === 1 && !teile[0].k) page.pushOperators(L.showText(f.encodeText(w.leer ? t + ' ' : t)));
      else teile.forEach(function (x, i) {
        page.pushOperators(L.setFontAndSize(key, x.k ? size * KLEIN : size), L.showText(f.encodeText(x.t + (w.leer && i === teile.length - 1 ? ' ' : ''))));
      });
      page.pushOperators(L.endText(), L.popGraphicsState());
      var breite = (w.ext - w.x) * F;
      if (w.st.ul) page.drawRectangle({ x: X(w.x), y: basis - size * 0.15, width: breite, height: size * 0.065, color: L.rgb(w.st.ul.r, w.st.ul.g, w.st.ul.b), borderWidth: 0 });
      if (w.st.st) page.drawRectangle({ x: X(w.x), y: basis + size * 0.27, width: breite, height: size * 0.065, color: L.rgb(w.st.st.r, w.st.st.g, w.st.st.b), borderWidth: 0 });
    }
    // Inline-SVG im Text: Vektor, sonst das gerasterte Bild
    function svgItem(it) {
      if (it.modell && it.modell.ok) svgZeichne(page, L, it.modell, X(it.x), Y(it.y), it.w * F, it.h * F, F, deckF);
      else if (it.img) page.drawImage(it.img, { x: X(it.x), y: Y(it.y + it.h), width: it.w * F, height: it.h * F });
    }
    // Objekt (Form, freies Bild, …): Füllung, dann Inhalt (Vektor, Bild nach object-fit, sonst das Bild des Rahmentyps über den ganzen Rahmen), dann Kontur
    function objekt(info) {
      var ent = info.rahmen && extra.objekte && extra.objekte.get(info.rahmen), bx = info.box;
      (info.fl || []).forEach(rechteck);
      if (info.vek) {
        var vb = info.vek.box, klemm = hatRadius(info.vek.rad);
        if (klemm) page.pushOperators.apply(page, [L.pushGraphicsState()].concat(rundOps(L, X(bx.x), Y(bx.y + bx.h), bx.w * F, bx.h * F, info.vek.rad.map(function (v) { return v * F; })), [L.clip(), L.endPath()]));
        svgZeichne(page, L, info.vek.modell, X(vb.x), Y(vb.y), vb.w * F, vb.h * F, F, deckF);
        if (klemm) page.pushOperators(L.popGraphicsState());
      } else if (ent && info.bild) {
        bildPlatz(ent, info.bild.box, info.bild.fit, info.bild.pos, info.bild.rad);
      } else if (ent && bx && bx.w > 0 && bx.h > 0) {
        if (ent.img) page.drawImage(ent.img, { x: X(bx.x), y: Y(bx.y + bx.h), width: bx.w * F, height: bx.h * F });
      }
      (info.ln || []).forEach(linie);
    }
    // Nach Ebenen ordnen (-1 = die Seite selbst), dann Ebene für Ebene zeichnen
    var ebenen = d.ebenen || [], je = {};
    function fach(e) { var k = e == null ? -1 : e; return je[k] || (je[k] = { flaechen: [], linien: [], bilder: [], svgs: [], zeichen: [], woerter: [] }); }
    d.flaechen.forEach(function (x) { fach(x.e).flaechen.push(x); });
    d.linien.forEach(function (x) { fach(x.e).linien.push(x); });
    d.bilder.forEach(function (x) { fach(x.e).bilder.push(x); });
    (d.svgs || []).forEach(function (x) { fach(x.e).svgs.push(x); });
    d.zeichen.forEach(function (x) { fach(x.e).zeichen.push(x); });
    d.woerter.forEach(function (x) { fach(x.e).woerter.push(x); });
    if (LW.lpPdf) LW.lpPdf.zeichne(page, d, extra);   // Haken Lernpfad (59-lp-pdf.js): Unterlage (Hintergründe, Verläufe, Symbole) ganz unten
    // NO-05: Wasserzeichen (21b-seitengestalt.js) als Bild über der Seitenfläche, hinter allen Rahmen (wie im Editor)
    var wzDa = false;
    function wasserzeichen() { if (wzDa) return; wzDa = true; if (extra && extra.wzBild) page.drawImage(extra.wzBild, { x: 0, y: 0, width: B, height: H }); }
    [-1].concat(ebenen.map(function (x) { return x.i; })).forEach(function (i) {
      if (i >= 0) wasserzeichen();
      var info = i >= 0 ? ebenen[i] : null, inhalt = je[i], m = drehMatrix(info, X, Y);
      if (!(info && info.objekt) && !inhalt) return;
      var deck = info && info.deck, umhuellt = !!(m || deck);
      if (m && info.rahmen && info.rahmen.typ === 'text' && inhalt && !inhalt.woerter.length && (info.rahmen.bloecke || []).some(function (x) { return x && x.html; })) console.warn('LW PDF gedrehter Textrahmen ohne gemessene Wörter', info.rahmen.name || info.rahmen.id, info.drehung);
      if (umhuellt) page.pushOperators(L.pushGraphicsState());
      if (m) page.pushOperators(L.concatTransformationMatrix(m[0], m[1], m[2], m[3], m[4], m[5]));
      if (deck) page.pushOperators(L.setGraphicsState(gs(deck)));   // Deckkraft des Rahmens gilt für alles darin
      deckF = deck || 1;
      if (info && info.objekt) {
        var sm = spiegelMatrix(info, X, Y);
        if (sm) page.pushOperators(L.pushGraphicsState(), L.concatTransformationMatrix(sm[0], sm[1], sm[2], sm[3], sm[4], sm[5]));
        objekt(info);
        if (sm) page.pushOperators(L.popGraphicsState());
        var te = sm && info.rahmen && extra.objekte && extra.objekte.get(info.rahmen);
        if (te && te.textImg) page.drawImage(te.textImg, { x: X(info.box.x), y: Y(info.box.y + info.box.h), width: info.box.w * F, height: info.box.h * F });   // Formtext bleibt lesbar: ungespiegelt darüber
      }
      if (inhalt) {
        inhalt.flaechen.forEach(rechteck); inhalt.linien.forEach(linie); inhalt.bilder.forEach(bildBlock); inhalt.svgs.forEach(svgItem);
        inhalt.zeichen.forEach(zeichen); inhalt.woerter.forEach(wort);
      }
      if (umhuellt) page.pushOperators(L.popGraphicsState());
      deckF = 1;
    });
    wasserzeichen();
    sicherInhalt(page);
  }
  /* Eine Seite ohne Inhaltsstrom (leere Seite) lässt sich nicht einbetten (Broschüre). Darum immer einen, notfalls leeren, Inhaltsstrom. */
  function sicherInhalt(page) {
    if (!page.node.Contents()) { var L = window.PDFLib; page.pushOperators(L.pushGraphicsState(), L.popGraphicsState()); }
  }


  /* ======================= Links und Lesezeichen ======================= */
  /* Nur diese Schemata werden zu Links (nie javascript:, data:, file: …) */
  function sichereAdresse(href) {
    var m = /^(https?|mailto):/i.exec(String(href || '').trim());
    if (!m) return null;
    var a = String(href).trim();
    if (/[\u0000-\u001f\u007f]/.test(a)) return null;
    if (/^https?:/i.test(a)) { try { var u = new URL(a); if (!u.hostname) return null; } catch (e) { return null; } }
    return a;
  }
  /* Sprungziel «Block»: [Seite, /XYZ, links, oben, Zoom] (oben = Oberkante des Blocks), sonst die ganze Seite */
  function zielArray(pdf, seitenPdf, messungen, doc, blockId) {
    var L = window.PDFLib, nr = LW.dossier.index(doc).seiteVon[blockId], page = nr ? seitenPdf[nr - 1] : null;
    if (!page) return null;
    var d = messungen[nr - 1], lg = d && d.bloecke[blockId], H = page.getHeight(), F = page.getWidth() / d.breite;
    if (lg) return pdf.context.obj([page.ref, L.PDFName.of('XYZ'), L.PDFNull, Math.min(H, H - lg.y * F + 6), L.PDFNull]);
    return pdf.context.obj([page.ref, L.PDFName.of('Fit')]);
  }
  /* Anklickbare Stellen: Adressen (/URI) und Sprünge auf eine Seite (/GoTo). Aus den Rechtecken, die beim Messen gesammelt wurden.
     Dazu Links und Sprünge an Objekten (rahmen.link) über der ganzen Fläche des Objekts. Liegt die Stelle in einem gedrehten Rahmen,
     wird das Rechteck mitgedreht (Rect = umschliessendes Rechteck, QuadPoints = die gedrehte Fläche). */
  function setzeLinks(pdf, seitenPdf, messungen, doc, hinweise) {
    var L = window.PDFLib, anzahl = 0, ziele = {}, ohneZiel = 0;
    function blockZiel(id) { return ziele[id] === undefined ? (ziele[id] = zielArray(pdf, seitenPdf, messungen, doc, id)) : ziele[id]; }
    function seitenZiel(nr) { var pg = seitenPdf[nr]; return pg ? pdf.context.obj([pg.ref, L.PDFName.of('Fit')]) : null; }
    /* Ziel eines Objektlinks: Aktion oder null (Ziel fehlt) */
    function objektAktion(link, si) {
      var n = seitenPdf.length, z = null;
      if (/^(https?|mailto):/i.test(link)) { var uri = sichereAdresse(link); return uri ? pdf.context.obj({ Type: 'Action', S: 'URI', URI: L.PDFString.of(uri) }) : null; }
      if (link === 'naechste') z = seitenZiel(Math.min(n - 1, si + 1));
      else if (link === 'vorherige') z = seitenZiel(Math.max(0, si - 1));
      else if (link === 'erste') z = seitenZiel(0);
      else if (link === 'letzte') z = seitenZiel(n - 1);
      else if (link.charAt(0) === '@') { var nr = -1; (doc.seiten || []).forEach(function (s, k) { if (s.id === link.slice(1)) nr = k; }); z = nr >= 0 ? seitenZiel(nr) : null; }
      else if (link.charAt(0) === '#') z = blockZiel(link.slice(1));
      return z ? pdf.context.obj({ Type: 'Action', S: 'GoTo', D: z }) : null;
    }
    messungen.forEach(function (d, si) {
      var page = seitenPdf[si], F = page.getWidth() / d.breite, H = page.getHeight(), ebenen = d.ebenen || [];
      function X(v) { return v * F; }
      function Y(v) { return H - v * F; }
      function annot(k, aktion, info) {
        var m = drehMatrix(info, X, Y);
        var ecken = [[k.x, k.y + k.h], [k.x + k.w, k.y + k.h], [k.x + k.w, k.y], [k.x, k.y]].map(function (p) { return anwenden(m, { x: X(p[0]), y: Y(p[1]) }); });
        var xs = ecken.map(function (p) { return p.x; }), ys = ecken.map(function (p) { return p.y; });
        var eintrag = { Type: 'Annot', Subtype: 'Link', Rect: [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)], Border: [0, 0, 0], F: 4, A: aktion };
        // QuadPoints: unten links, unten rechts, oben rechts, oben links (so lesen es die gängigen Programme)
        if (m) eintrag.QuadPoints = [ecken[0], ecken[1], ecken[2], ecken[3]].reduce(function (a, p) { return a.concat([p.x, p.y]); }, []);
        page.node.addAnnot(pdf.context.register(pdf.context.obj(eintrag)));
        anzahl++;
      }
      d.links.forEach(function (k) {
        var aktion;
        if (k.uri != null) {
          var uri = sichereAdresse(k.uri);
          if (!uri) return;
          aktion = pdf.context.obj({ Type: 'Action', S: 'URI', URI: L.PDFString.of(uri) });
        } else {
          var z = blockZiel(k.block);
          if (!z) return;
          aktion = pdf.context.obj({ Type: 'Action', S: 'GoTo', D: z });
        }
        annot(k, aktion, k.e != null && k.e >= 0 ? ebenen[k.e] : null);
      });
      ebenen.forEach(function (info) {
        if (!info.objekt || !info.link || !info.box) return;
        var aktion = objektAktion(info.link, si);
        if (!aktion) { ohneZiel++; return; }
        annot(info.box, aktion, info);
      });
    });
    if (ohneZiel && hinweise) hinweise.push(ohneZiel === 1 ? 'Ein Objekt hat einen Link oder Sprung, dessen Ziel es nicht mehr gibt; im PDF ist es nicht anklickbar.' : ohneZiel + ' Objekte haben einen Link oder Sprung, dessen Ziel es nicht mehr gibt; im PDF sind sie nicht anklickbar.');
    return anzahl;
  }
  /* Lesezeichen (Gliederung): alle Überschriften, nach Ebene verschachtelt, Sprung an die Stelle der Überschrift */
  function setzeLesezeichen(pdf, seitenPdf, messungen, doc) {
    var L = window.PDFLib, ctx = pdf.context, liste = LW.dossier.ueberschriften(doc).filter(function (u) { return u.seite >= 1 && u.seite <= seitenPdf.length; });
    if (!liste.length) return 0;
    var wurzel = { kinder: [], ebene: 0 }, stapel = [wurzel];
    liste.forEach(function (u) {
      while (stapel.length > 1 && stapel[stapel.length - 1].ebene >= u.ebene) stapel.pop();
      var knoten = { u: u, ebene: u.ebene, kinder: [], ref: ctx.nextRef() };
      stapel[stapel.length - 1].kinder.push(knoten); stapel.push(knoten);
    });
    var wurzelRef = ctx.nextRef();
    function zaehle(k) { return k.kinder.reduce(function (n, c) { return n + 1 + zaehle(c); }, 0); }
    function baue(k, elternRef) {
      k.kinder.forEach(function (c, i) {
        var d = { Title: L.PDFHexString.fromText(c.u.text), Parent: elternRef, Dest: zielArray(pdf, seitenPdf, messungen, doc, c.u.blockId) || ctx.obj([seitenPdf[c.u.si].ref, L.PDFName.of('Fit')]) };
        if (i > 0) d.Prev = k.kinder[i - 1].ref;
        if (i < k.kinder.length - 1) d.Next = k.kinder[i + 1].ref;
        if (c.kinder.length) { d.First = c.kinder[0].ref; d.Last = c.kinder[c.kinder.length - 1].ref; d.Count = zaehle(c); }
        ctx.assign(c.ref, ctx.obj(d));
        baue(c, c.ref);
      });
    }
    baue(wurzel, wurzelRef);
    ctx.assign(wurzelRef, ctx.obj({ Type: 'Outlines', First: wurzel.kinder[0].ref, Last: wurzel.kinder[wurzel.kinder.length - 1].ref, Count: zaehle(wurzel) }));
    pdf.catalog.set(L.PDFName.of('Outlines'), wurzelRef);
    pdf.catalog.set(L.PDFName.of('PageMode'), L.PDFName.of('UseOutlines'));
    return liste.length;
  }

  /* ======================= Formularfelder ======================= */
  var DUNKEL = [0x2C / 255, 0x10 / 255, 0x0E / 255];
  var FELD_PT = 11;            // feste Schriftgrösse im Feld (nicht «auto», damit Apple Vorschau es richtig zeigt)
  /* Zeichen, die beim Ausfüllen vorkommen können: ihre Breiten und ihre Unicode-Zuordnung gehören ins PDF */
  function ausfuellZeichen(hat) {
    var s = '', cp;
    function dazu(a, b) { for (cp = a; cp <= b; cp++) if (hat(cp)) s += String.fromCodePoint(cp); }
    dazu(0x20, 0x7E); dazu(0xA0, 0x17F); dazu(0x2010, 0x2026); dazu(0x2030, 0x203A); dazu(0x20AC, 0x20AC); dazu(0x2122, 0x2122);
    return s;
  }
  /* Echte Formularfelder aus den gemessenen Flächen. Aussehen: Rand in der Farbe des Feldrahmens im Editor (sonst hellgrau), Füllung wie dort.
     Arten: text, mehrzeilig, ankreuz, auswahl (Radiogruppe: Blöcke mit gleicher «gruppe» gehören zusammen, «wert» ist der Wert der Option).
     Vorbelegung: «vorgabe» (Text; bei Ankreuzfeldern true; bei «auswahl» gewaehlt: true; «angekreuzt» ist die im Werkzeug gewählte Option). Was beim Ausfüllen im Werkzeug in «wert» steht,
     kommt mit opt.mitWerten ins PDF («Als PDF speichern» und «Ausfüllbares PDF» setzen es; der Satz in 97-schutz.js sagt das den Lernenden). */
  function setzeFelder(pdf, seitenPdf, messungen, karte, ff, opt) {
    opt = opt || {};
    var L = window.PDFLib, form = pdf.getForm(), namen = {}, anzahl = 0, gruppen = {}, ohneZeichen = 0, gesetzt = opt.gesetzt || {};
    function eindeutig(n) {
      n = String(n || 'feld').replace(/[^A-Za-z0-9_-]+/g, '_') || 'feld';
      var k = n, i = 2; while (namen[k]) k = n + '_' + (i++);
      namen[k] = 1; return k;
    }
    function tu(feldObj, text) { text = String(text || '').trim(); if (text) feldObj.acroField.dict.set(L.PDFName.of('TU'), L.PDFHexString.fromText(text)); }
    messungen.forEach(function (d, si) {
      var page = seitenPdf[si], F = page.getWidth() / d.breite, H = page.getHeight(), hatFeld = false;
      d.felder.forEach(function (f) {
        var b = karte[f.blockId];
        if (!b || b.typ !== 'feld') return;
        gesetzt[f.blockId] = 1;
        var art = b.art === 'mehrzeilig' || b.art === 'ankreuz' || b.art === 'auswahl' ? b.art : 'text', feld;
        var rw = f.rand ? Math.min(1.5, Math.max(0.5, f.rand.w * F)) : 0.75;
        var lage = { x: f.x * F, y: H - (f.y + f.h) * F, width: f.w * F, height: f.h * F, borderWidth: rw,
          borderColor: f.rand ? L.rgb(f.rand.c.r, f.rand.c.g, f.rand.c.b) : L.rgb(0.72, 0.72, 0.72),
          backgroundColor: f.fuell ? L.rgb(f.fuell.r, f.fuell.g, f.fuell.b) : undefined, textColor: L.rgb(DUNKEL[0], DUNKEL[1], DUNKEL[2]) };
        if (art === 'auswahl') {
          var gn = String(b.gruppe || b.name || 'auswahl'), g = gruppen[gn];
          if (!g) { g = gruppen[gn] = { feld: form.createRadioGroup(eindeutig(gn)), optionen: {}, pflicht: false, vorgabe: null, gewaehlt: null }; tu(g.feld, gn); }
          var o = String(b.wert == null || b.wert === '' ? 'option' : b.wert).replace(/[^A-Za-z0-9_-]+/g, '_') || 'option', o0 = o, i = 2;
          while (g.optionen[o]) o = o0 + '_' + (i++);
          g.optionen[o] = 1;
          g.feld.addOptionToPage(o, page, lage);
          if (b.gewaehlt === true) g.vorgabe = o;                              // Vorgabe des Autors
          if (opt.mitWerten && b.angekreuzt === true) g.gewaehlt = o;          // M-02: im Werkzeug Ausgefülltes
          if (b.pflicht) g.pflicht = true;
          anzahl++; hatFeld = true;
          return;
        }
        var name = eindeutig(b.name);
        if (art === 'ankreuz') {
          feld = form.createCheckBox(name);
          feld.addToPage(page, lage);
          if (b.vorgabe === true || (opt.mitWerten && b.wert === true)) feld.check();
        } else {
          feld = form.createTextField(name);
          if (art === 'mehrzeilig') feld.enableMultiline();
          lage.font = ff;
          feld.addToPage(page, lage);
          feld.setFontSize(FELD_PT);
          var vor = typeof b.vorgabe === 'string' && b.vorgabe !== '' ? b.vorgabe : (opt.mitWerten && typeof b.wert === 'string' ? b.wert : '');
          if (vor) { try { ff.encodeText(vor); feld.setText(vor); } catch (e) { ohneZeichen++; } }
        }
        if (b.pflicht) feld.enableRequired();
        tu(feld, b.beschriftung || b.name);
        anzahl++; hatFeld = true;
      });
      if (hatFeld) page.node.set(L.PDFName.of('Tabs'), L.PDFName.of('S'));   // Tab-Taste folgt der Reihenfolge der Felder auf der Seite
    });
    Object.keys(gruppen).forEach(function (k) {
      var g = gruppen[k], w = g.gewaehlt || g.vorgabe;
      if (w) g.feld.select(w);
      if (g.pflicht) g.feld.enableRequired();
    });
    if (ohneZeichen && opt.hinweise) opt.hinweise.push(ohneZeichen === 1 ? 'Der Vorgabetext eines Feldes enthält Zeichen, die die Schrift nicht hat; das Feld bleibt leer.' : ohneZeichen + ' Vorgabetexte enthalten Zeichen, die die Schrift nicht hat; die Felder bleiben leer.');
    if (!anzahl) return 0;
    // Standard-Aussehen des Formulars: eingebettete Inter, 11 pt, dunkle Schrift. Programme, die das Feldbild beim Ausfüllen
    // neu zeichnen, finden die Schrift unter /DR.
    var acro = form.acroForm.dict, fontKey = ff.name;
    var dr = acro.lookup(L.PDFName.of('DR'));
    if (!dr) { dr = pdf.context.obj({}); acro.set(L.PDFName.of('DR'), dr); }
    var fd = dr.lookup(L.PDFName.of('Font'));
    if (!fd) { fd = pdf.context.obj({}); dr.set(L.PDFName.of('Font'), fd); }
    fd.set(L.PDFName.of(fontKey), ff.ref);
    var da = '/' + fontKey + ' ' + FELD_PT + ' Tf ' + DUNKEL.map(function (v) { return v.toFixed(3); }).join(' ') + ' rg';
    acro.set(L.PDFName.of('DA'), L.PDFString.of(da));
    form.getFields().forEach(function (feld) {
      if (feld instanceof L.PDFTextField) feld.acroField.dict.set(L.PDFName.of('DA'), L.PDFString.of(da));
    });
    form.updateFieldAppearances(ff);
    return anzahl;
  }

  /* ======================= Etappe 5: Video, Ton, Zeichnung als Bild ======================= */
  /* Video und Ton (typ 'medium'): das Vorschaubild (posterId) als Bild; ohne Vorschaubild das Bild des Rahmentyps (male/svg über alsPng).
     Zeichnung (typ 'zeichnung'): das Bild des Rahmentyps; kann er keines liefern, werden die Striche hier selbst gezeichnet. */
  function bytesAusDataUrl(d) { var b = atob(d.split(',')[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function zeichnungPng(r, ppmm) {
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round((+r.b || 1) * ppmm)); c.height = Math.max(1, Math.round((+r.h || 1) * ppmm));
    var g = c.getContext('2d'); g.scale(ppmm, ppmm); g.lineCap = 'round'; g.lineJoin = 'round';
    (r.striche || []).forEach(function (s) {
      var p = s && s.punkte || []; if (p.length < 2) return;
      g.globalAlpha = +s.deck > 0 && +s.deck <= 1 ? +s.deck : 1; g.strokeStyle = /^#[0-9a-fA-F]{6}$/.test(s.farbe || '') ? s.farbe : '#2C100E'; g.lineWidth = +s.breite > 0 ? +s.breite : 0.6;
      g.beginPath(); g.moveTo(p[0], p[1]);
      if (p.length < 4) g.lineTo(p[0] + 0.01, p[1]); else for (var i = 2; i + 1 < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    });
    var d = c.toDataURL('image/png');
    return { dataUrl: d, bytes: bytesAusDataUrl(d), bpx: c.width, hpx: c.height, mime: 'image/png' };
  }
  /* Spiegeln einer Form mit Text: die Form (ohne Text) kommt als Bild, der Text als eigenes Bild (nur der Text, Form unsichtbar). Beide werden ungespiegelt gemalt;
     gespiegelt wird beim Zeichnen nur das Formbild, so bleibt der Text lesbar. Voraussetzung: der Rahmentyp hat male (Leinwand). */
  function formTextGetrennt(r, doc, ppmm) {
    var def = LW.rahmentypen && LW.rahmentypen[r.typ];
    if (!def || !def.male) return null;
    function leinwand(f) {
      var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(r.b * ppmm)); c.height = Math.max(1, Math.round(r.h * ppmm));
      var ctx = c.getContext('2d'); ctx.scale(ppmm, ppmm); f(ctx); return c.toDataURL('image/png');
    }
    var ohne = Object.assign({}, r, { text: '' });
    var form = leinwand(function (ctx) { def.male(ohne, doc, ctx, r.b, r.h); });
    var nurText = leinwand(function (ctx) {
      var stumm = new Proxy(ctx, { get: function (t, k) { if (k === 'fill' || k === 'stroke') return function () {}; var v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set: function (t, k, v) { t[k] = v; return true; } });
      def.male(r, doc, stumm, r.b, r.h);
    });
    return { bytes: bytesAusDataUrl(form), mime: 'image/png', textBytes: bytesAusDataUrl(nurText) };
  }
  function objektAlsBild(r, doc, mitTextTrennung) {
    if (mitTextTrennung && r.typ === 'form' && (r.spiegelH || r.spiegelV) && String(r.text || '').trim()) {
      try { var g = formTextGetrennt(r, doc, 12); if (g) return Promise.resolve(g); } catch (e) { console.warn('LW PDF Formtext getrennt', e); }
    }
    var png = function () {
      return LW.objekte.alsPng(r, doc, { ppmm: 12 }).then(function (p) { if (!p || !p.bytes) throw new Error('leer'); return p; }, function (e) {
        if (r.typ === 'zeichnung') return zeichnungPng(r, 12);
        throw e;
      });
    };
    if (r.typ !== 'medium' || !r.posterId) return png();
    return LW.medien.hole(r.posterId).then(function (m) {
      if (!m || m.b64 == null) throw new Error('leer');
      return { bytes: m.bytes(), mime: m.typ, bpx: m.bpx, hpx: m.hpx };
    }).catch(png);
  }

  /* ======================= Das PDF ======================= */
  /* opt.formular: echte Formularfelder. Ergebnis: { pdf, hinweise: [Sätze für die Nutzerin] } */
  function baueDokument(doc, opt) {
    opt = opt || {};
    var behaelter = null, stil = null, messungen, regular = null, hinweise = [];
    function aufraeumen() { if (behaelter) behaelter.remove(); if (stil) stil.remove(); behaelter = stil = null; }
    return ladeBibliotheken().then(function () {
      return ttfSchnitt(false, false).then(function (t) { regular = t; });
    }).then(function () { return LW.lpPdf && LW.lpPdf.vorladen(); }).then(function () {   // Haken Lernpfad: Schrift Questrial vor dem Messen laden

      if (doc === LW.zustand.doc && E.syncAusDom) E.syncAusDom();
      // Vorlagen dieses Dokuments, enger gefasst als die des offenen Dokuments (es kann ein anderes Dokument sein)
      // Behelf: die Klasse «lw-feld» der Dialogfelder (30-editor.css, flex-direction: column) trifft auch die Ausfüllfelder auf der Seite.
      // Für das PDF gilt die Anordnung aus 60-kern.css (Beschriftung und Fläche in einer Zeile). Bitte an den Kern: dort beheben.
      var feldCss = '.lw-pdf-mess .lw-pdf-trennt,.lw-pdf-mess .lw-pdf-trennt *{-webkit-hyphens:manual !important;hyphens:manual !important}' +
        '.lw-pdf-mess .lw-seite .lw-feld{flex-direction:row}.lw-pdf-mess .lw-seite .lw-feld[data-art="mehrzeilig"]{flex-direction:column}' +
        '.lw-pdf-mess .lw-seite .lw-feld>span:first-child{font-weight:inherit;color:inherit}' +
        '.lw-pdf-mess .lw-pdf-ohne-vor::before{content:none !important}' +
        KASTEN_CSS;
      stil = el('style', { id: 'lw-pdf-vorlagen', text: LW.vorlagenCss(doc).split('.lw-seite [data-vorlage').join('.lw-pdf-mess .lw-seite [data-vorlage') + feldCss });
      document.head.appendChild(stil);
      behaelter = el('div', { 'aria-hidden': 'true', class: 'lw-pdf-mess' });
      behaelter.style.cssText = 'position:absolute;left:-20000px;top:0;zoom:1;pointer-events:none;';
      document.body.appendChild(behaelter);
      // Runde 3: beiliegende Schriften, die das Dokument nennt, vor dem Messen für die Anzeige laden (sonst misst der Browser die Ersatzschrift)
      var bildschirm = [];
      gebrauchteSchriften(doc).forEach(function (n) {
        ['400 16px', '700 16px', 'italic 400 16px', 'italic 700 16px'].forEach(function (a) { bildschirm.push(document.fonts.load(a + ' "' + n + '"')); });
      });
      return Promise.all([
        document.fonts.load('400 16px Inter'), document.fonts.load('700 16px Inter'), document.fonts.load('italic 400 16px Inter'), document.fonts.load('italic 700 16px Inter')
      ].concat(bildschirm).map(function (p) { return p.catch(function () { return null; }); })).then(function () { return document.fonts.ready; });
    }).then(function () {
      if (!regular.fk) regular.fk = window.fontkit.create(regular.sfnt);
      var hat = function (cp) { try { return regular.fk.hasGlyphForCodePoint(cp); } catch (e) { return true; } };
      doc = paginiereKaesten(doc, behaelter);
      var L = window.PDFLib, pdf, karte = blockKarte(doc), seiten = doc.seiten || [], n = seiten.length;
      return L.PDFDocument.create().then(function (p) {
        pdf = p; pdf.registerFontkit(window.fontkit);
        /* Runde 6: Seite für Seite. Jede Seite wird gemessen, ihre Bilder und Schriften werden geholt, sie wird gezeichnet, dann fallen die
           Messdaten und die Seite im Behälter weg. So wächst der Speicher nicht mit der Seitenzahl (nur mit den Bildern im PDF selbst). */
        var metrik = { asc: regular.asc, desc: regular.desc }, fonts = {}, fontArb = {}, eingebettet = {};
        var extra = { bilder: {}, zeichenBilder: {}, objekte: new Map(), eingebettet: eingebettet };
        var z = { fehlen: 0, kaputt: 0, objBildFehlt: 0, objKaputt: 0, medienZahl: 0, unbekannt: 0, alsBild: {}, fehlend: {}, schriftFehler: {}, schriftEcht: {}, standard: false, svgRaster: 0, svgGrund: {}, svgGedeckelt: 0 };
        var gesehen = {}, objGesehen = new Map(), zbArbeit = {}, medien = {}, seitenPdf = [], slim = [];
        var felderAn = !!opt.formular, fo = { felderAn: felderAn, karte: karte };
        function fort(i, text) { if (opt.fortschritt) { try { opt.fortschritt(n ? i / n : 1, text); } catch (e) { /* Anzeige darf den Export nicht stören */ } } }
        function schrift(k) {
          if (fontArb[k]) return fontArb[k];
          var lpf = LW.lpPdf && LW.lpPdf.schrift(k, pdf);   // Haken Lernpfad: Questrial
          if (lpf) return (fontArb[k] = lpf.then(function (f) { fonts[k] = f; }));
          if (k.length > 2 && k.charAt(2) === 'e') {   // Runde 3: beiliegende Schrift (Century Gothic, freie Schriften), echt eingebettet
            return (fontArb[k] = eingebettetLaden(pdf, k).then(function (e) { fonts[k] = e.font; eingebettet[k] = e; z.schriftEcht[e.name] = 1; }, function (e) {
              console.warn('LW PDF Schrift', k, e);
              z.schriftFehler[k.slice(4)] = 1;   // ohne fonts[k]: der Text dieser Schrift steht in Inter (wort())
            }));
          }
          if (k.length > 2) {   // Standardschrift des PDF (Helvetica, Times, Courier)
            var sn = PDF_STANDARD[k.charAt(2)], ix = (k.charAt(1) === 'f' ? 1 : 0) + (k.charAt(0) === 'k' ? 2 : 0);
            z.standard = true;
            return (fontArb[k] = pdf.embedFont(L.StandardFonts[sn[ix]]).then(function (f) { fonts[k] = f; }));
          }
          return (fontArb[k] = ttfSchnitt(k.charAt(0) === 'k', k.charAt(1) === 'f').then(function (t) {
            return pdf.embedFont(t.sfnt, { subset: true }).then(function (f) { fonts[k] = f; });
          }));
        }
        /* Ein Bild aus der Ablage als Eintrag { kind, img | modell, nb, nh }: JPEG/PNG höchstens DPI_BILD in der Darstellungsgrösse (needFn(medium) -> pt),
           SVG als Vektor oder, wenn nicht möglich, mit mindestens 600 dpi gerastert. Je Medium einmal; braucht eine spätere Seite es grösser, kommt eine grössere Fassung dazu. */
        function medienEintrag(mid, needFn) {
          var c = medien[mid] || (medien[mid] = { p: LW.medien.hole(mid), pt: -1, e: null });
          return c.p.then(function (m) {
            if (!m) return 'fehlt';
            var need = Math.max(1, needFn(m));
            if (c.e && c.pt >= need * 0.95) return c.e;
            c.pt = need;
            c.e = einbettenMedium(m, need);
            return c.e;
          }, function () { return 'fehlt'; });
        }
        function einbettenMedium(m, needPt) {
          if (m.typ === 'image/svg+xml') {
            return Promise.resolve().then(function () {
              var text = m.b64 != null ? new TextDecoder().decode(m.bytes()) : '';
              var wurzel = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
              var mod = svgLies(wurzel, {});
              if (mod.ok) { z.svgVektorMedien = (z.svgVektorMedien || 0) + 1; return { kind: 'svg', modell: mod, nb: mod.vb[2], nh: mod.vb[3] }; }
              z.svgGrund[mod.grund] = 1;
              var g = svgRasterGroesse(needPt, needPt * mod.vb[3] / mod.vb[2]);
              return LW.objekte.svgZuPng(text, g.b, g.h).then(function (png) {
                z.svgRaster++; if (g.gedeckelt) z.svgGedeckelt++;
                return pdf.embedPng(png.bytes).then(function (img) { return { kind: 'raster', img: img, nb: mod.vb[2], nh: mod.vb[3] }; });
              });
            }).then(null, function () { return 'kaputt'; });
          }
          return bildSchaerfen(m, needPt).then(function (b) {
            return (b.typ === 'image/jpeg' ? pdf.embedJpg(b.bytes) : pdf.embedPng(b.bytes)).then(function (img) { return { kind: 'raster', img: img, nb: m.bpx || img.width, nh: m.hpx || img.height }; });
          }).then(null, function () { return 'kaputt'; });
        }
        function seitenArbeit(m, F) {
          var arbeit = [], keys = { rn: true };
          m.woerter.forEach(function (w) { keys[fontKey(w.st)] = true; keys[(w.st.kursiv ? 'k' : 'r') + (w.st.fett ? 'f' : 'n')] = true; });
          Object.keys(keys).forEach(function (k) { arbeit.push(schrift(k)); });
          // Bilder (Blocktyp «Bild»)
          m.bilder.forEach(function (b) {
            if (gesehen[b.blockId]) return;
            gesehen[b.blockId] = 1;
            var blk = karte[b.blockId];
            if (!blk || !blk.medienId) { z.fehlen++; return; }
            arbeit.push(medienEintrag(blk.medienId, function (med) { var p = passeEin(b.fit, med.bpx, med.hpx, b.w, b.h, b.pos); return Math.max(p.w, 1) * F; }).then(function (e) {
              if (e === 'fehlt') z.fehlen++; else if (e === 'kaputt') z.kaputt++; else extra.bilder[b.blockId] = e;
            }));
          });
          // Objekte (freie Bilder, Formen, Masterelemente …): freie Bilder wie Blockbilder (mit object-fit); der Rest als Vektor (info.vek) oder als Bild des Rahmentyps
          (m.ebenen || []).forEach(function (info) {
            var r = info.rahmen;
            if (!info.objekt || !r || objGesehen.has(r)) return;
            if (r.typ !== 'bild' && !(LW.rahmentypen && LW.rahmentypen[r.typ])) return;   // unbekannter Typ: schon als «unbekannt» gezählt
            if (info.vek) return;   // Vektor: nichts einzubetten (gilt je Seite; Masterelemente erneut gemessen)
            objGesehen.set(r, 1);
            if (r.typ === 'medium') z.medienZahl++;
            if (r.typ === 'bild' && r.medienId && info.bild) {
              arbeit.push(medienEintrag(r.medienId, function (med) { var q = info.bild, p = passeEin(q.fit, med.bpx, med.hpx, q.box.w, q.box.h, q.pos); return Math.max(p.w, 1) * F; }).then(function (e) {
                if (e === 'fehlt' || e === 'kaputt') z.objBildFehlt++; else extra.objekte.set(r, e);
              }));
              return;
            }
            arbeit.push(Promise.resolve().then(function () { return objektAlsBild(r, doc, true); }).then(function (pn) {
              if (!pn || !pn.bytes) throw new Error('leer');
              return (pn.mime === 'image/jpeg' ? pdf.embedJpg(pn.bytes) : pdf.embedPng(pn.bytes)).then(function (img) {
                var ent = { kind: 'raster', img: img, nb: img.width, nh: img.height };
                if (!pn.textBytes) { extra.objekte.set(r, ent); return; }
                return pdf.embedPng(pn.textBytes).then(function (ti) { ent.textImg = ti; extra.objekte.set(r, ent); });
              });
            }).catch(function (e) {
              console.warn('LW PDF Objekt ' + r.typ, e);
              if (r.typ === 'bild') z.objBildFehlt++; else z.objKaputt++;
            }));
          });
          // Inline-SVG, das nicht als Vektor geht: scharf gerastert
          (m.svgs || []).forEach(function (it) {
            if (it.modell.ok) return;
            z.svgGrund[it.modell.grund] = 1;
            if (!it.roh || !LW.objekte || !LW.objekte.svgZuPng) return;
            var g = svgRasterGroesse(it.w * F, it.h * F);
            arbeit.push(LW.objekte.svgZuPng(it.roh, g.b, g.h).then(function (png) { return pdf.embedPng(png.bytes); }).then(function (img) { it.img = img; z.svgRaster++; if (g.gedeckelt) z.svgGedeckelt++; }, function () { /* bleibt leer */ }));
            it.roh = null;
          });
          // Zeichen ohne Glyphe
          m.zeichen.forEach(function (zc) {
            if (zc.bild) { z.alsBild[zc.t] = 1; if (!(zc.bild in zbArbeit)) zbArbeit[zc.bild] = pdf.embedPng(zc.bild).then(function (img) { extra.zeichenBilder[zc.bild] = img; }, function () { z.fehlend[zc.t] = 1; delete z.alsBild[zc.t]; }); arbeit.push(zbArbeit[zc.bild]); }
            else z.fehlend[zc.t] = 1;
          });
          return Promise.all(arbeit);
        }
        var pausen = function () { return new Promise(function (ja) { setTimeout(ja, 0); }); };
        /* BUG-20/PERF-14 (Haken Lernpfad): Die Unterlagen aller Seiten entstehen in EINEM Aufruf von LW.lpPdf.einbetten, damit die Schriften je Familie nur
           einmal als Base64 in die Unterlage kommen (faceCache) und X.parallel Unterlagen gleichzeitig gerechnet werden. Dafür werden die Seiten eines
           Lernpfad-Dossiers zuerst alle gemessen (vorab); gezeichnet wird danach wie sonst Seite für Seite. Andere Dokumente: unverändert Seite für Seite. */
        var vorab = null, lpFehler = 0;
        function vorabMessen() {
          if (!(LW.lpPdf && doc.lernpfad && seiten.some(function (sx) { return sx && sx.lp; }))) return Promise.resolve();
          vorab = [];
          function eine(i) {
            if (i >= n) return Promise.resolve();
            fort(i / 2, 'Seite ' + (i + 1) + ' von ' + n + ' wird gemessen');
            vorab.push(messeSeite(seiten[i], doc, behaelter, hat, fo));
            return pausen().then(function () { return eine(i + 1); });
          }
          return eine(0).then(function () {
            fort(n / 2, 'Hintergründe der Lernpfad-Seiten');
            return LW.lpPdf.einbetten(pdf, vorab, extra);
          }).then(function (f) { lpFehler = typeof f === 'number' ? f : (LW.lpPdf.letzterFehler || 0); });
        }
        function seite(i) {
          if (i >= n) return Promise.resolve();
          fort(vorab ? (n + i) / 2 : i, 'Seite ' + (i + 1) + ' von ' + n);
          // K-13d: Grösse je Seite (Abschnitt hoch/quer, LW.dossier.seitenFormat; das Seitenelement hat dieselbe Grösse, 07-dossier.js schmuecke)
          var si0 = (doc.seiten || []).indexOf(seiten[i]), pf = doc.art === 'dokument' && si0 >= 0 && LW.dossier && LW.dossier.seitenFormat ? LW.dossier.seitenFormat(doc, si0) : doc.format;
          var m = vorab ? vorab[i] : messeSeite(seiten[i], doc, behaelter, hat, fo), page = pdf.addPage([pf.b * MM, pf.h * MM]), F = page.getWidth() / m.breite;
          if (vorab) vorab[i] = null;   // nach dem Zeichnen hält nur noch slim die schlanken Messdaten
          z.unbekannt += m.unbekannt;
          // NO-05: Wasserzeichen als Bild je Seitengrösse (hoch/quer), einmal eingebettet
          var wzSchl = pf.b + 'x' + pf.h, wzArbeit = Promise.resolve();
          extra.wzBild = null;
          if (LW.seitengestalt && LW.seitengestalt.wasserzeichen(doc)) {
            extra.wzBilder = extra.wzBilder || {};
            if (!(wzSchl in extra.wzBilder)) {
              var wzUrl = LW.seitengestalt.wasserzeichenPng(doc, pf.b, pf.h, 150);
              extra.wzBilder[wzSchl] = wzUrl ? pdf.embedPng(wzUrl) : Promise.resolve(null);
            }
            wzArbeit = Promise.resolve(extra.wzBilder[wzSchl]).then(function (img) { extra.wzBild = img; });
          }
          return Promise.all([seitenArbeit(m, F), wzArbeit]).then(function () {
            zeichneSeite(pdf, page, m, fonts, metrik, extra);
            seitenPdf.push(page);
            // Schwere Messdaten sofort freigeben; Links, Blöcke, Felder und die Ebenen (für Links an Objekten) bleiben
            m.flaechen = m.linien = m.woerter = m.bilder = m.zeichen = m.svgs = null; m.raster = null;
            (m.ebenen || []).forEach(function (info) { info.fl = info.ln = info.bild = info.vek = null; });
            slim.push(m);
            return pausen();
          }).then(function () { return seite(i + 1); });
        }
        return vorabMessen().then(function () { return seite(0); }).then(function () {
          aufraeumen();
          fort(n, 'Links, Lesezeichen und Felder');
          if (lpFehler) hinweise.push(lpFehler === 1 ? 'Bei einer Lernpfad-Seite liess sich der Hintergrund (Flächen, Bilder, Symbole) nicht rechnen. Im PDF steht dort nur der Text. Versuche es noch einmal; hilft das nicht, melde die Seite.' : 'Bei ' + lpFehler + ' Lernpfad-Seiten liess sich der Hintergrund (Flächen, Bilder, Symbole) nicht rechnen. Im PDF steht dort nur der Text. Versuche es noch einmal; hilft das nicht, melde die Seiten.');
          if (z.standard) hinweise.push('Gewählte Schriften (Arial, Verdana, Georgia, Times New Roman, Courier New) stehen im PDF als Helvetica, Times oder Courier, den Standardschriften jedes PDF-Programms. In der Datei eingebettet ' + (Object.keys(z.schriftEcht).length ? 'sind Inter und ' + Object.keys(z.schriftEcht).sort().map(function (nm) { return '«' + nm + '»'; }).join(', ') + '.' : 'ist nur Inter.'));
          Object.keys(z.schriftFehler).sort().forEach(function (nm) { hinweise.push('Die Schrift «' + nm + '» liess sich nicht laden. Der Text in dieser Schrift steht im PDF in Inter. Lade die Seite neu und versuche es noch einmal; hilft das nicht, fehlt die Schriftdatei im Ordner «schriften» neben dem Werkzeug.'); });
          if (z.unbekannt) hinweise.push(z.unbekannt === 1 ? 'Ein Inhalt, den diese Fassung des Werkzeugs nicht kennt, fehlt im PDF (an seiner Stelle bleibt Platz frei).' : z.unbekannt + ' Inhalte, die diese Fassung des Werkzeugs nicht kennt, fehlen im PDF (an ihrer Stelle bleibt Platz frei).');
          if (z.fehlen) hinweise.push(z.fehlen === 1 ? 'Ein Bild fehlt in der Ablage; im PDF steht an seiner Stelle ein leerer Rahmen.' : z.fehlen + ' Bilder fehlen in der Ablage; im PDF steht an ihrer Stelle je ein leerer Rahmen.');
          if (z.kaputt) hinweise.push(z.kaputt === 1 ? 'Ein Bild liess sich nicht lesen; im PDF steht an seiner Stelle ein leerer Rahmen.' : z.kaputt + ' Bilder liessen sich nicht lesen; im PDF steht an ihrer Stelle je ein leerer Rahmen.');
          if (z.objBildFehlt) hinweise.push(z.objBildFehlt === 1 ? 'Ein freies Bild fehlt in der Ablage oder liess sich nicht lesen; im PDF bleibt an seiner Stelle Platz frei.' : z.objBildFehlt + ' freie Bilder fehlen in der Ablage oder liessen sich nicht lesen; im PDF bleibt an ihrer Stelle Platz frei.');
          if (z.objKaputt) hinweise.push(z.objKaputt === 1 ? 'Ein Objekt liess sich nicht in ein Bild umrechnen; im PDF bleibt an seiner Stelle Platz frei.' : z.objKaputt + ' Objekte liessen sich nicht in ein Bild umrechnen; im PDF bleibt an ihrer Stelle Platz frei.');
          // Etappe 5: Video und Ton stehen als Vorschaubild; Übergänge und Animationen entfallen ohne Hinweis (das PDF zeigt den Endzustand der Folie)
          if ((doc.seiten || []).some(function (sx) { return sx && sx.aufnahme && sx.aufnahme.medienId; })) hinweise.push('Sprachaufnahmen sind im PDF nicht enthalten.');
          if (Array.isArray(doc.kommentare) && doc.kommentare.length) hinweise.push('Kommentare sind im PDF nicht enthalten.');
          if (z.medienZahl) hinweise.push('Video/Audio ist im PDF nur als Bild enthalten: ' + (z.medienZahl === 1 ? 'Ein Video oder Ton steht' : z.medienZahl + ' Videos oder Töne stehen') + ' dort als Vorschaubild.');
          // Runde 6: SVG-Grafik, die nicht als Vektor ging (Verlauf, Marker, Filter …), steht gerastert (mindestens 600 dpi in der Darstellungsgrösse) im PDF
          if (z.svgRaster) hinweise.push((z.svgRaster === 1 ? 'Eine SVG-Grafik steht' : z.svgRaster + ' SVG-Grafiken stehen') + ' als scharfes Bild (600 dpi) im PDF, nicht als Vektor: ' + Object.keys(z.svgGrund).filter(Boolean).join(', ') + (z.svgGedeckelt ? '. Bei ' + z.svgGedeckelt + ' sehr grossen Grafiken ist die Auflösung begrenzt.' : '.'));
          var zb = Object.keys(z.alsBild), zf = Object.keys(z.fehlend);
          if (zb.length) hinweise.push('Diese Zeichen hat die Schrift Inter nicht; sie stehen im PDF als kleines Bild, nicht als suchbarer Text: ' + zb.join(' '));
          if (zf.length) hinweise.push('Diese Zeichen kann das PDF nicht zeigen: ' + zf.join(' '));
          if (!seitenPdf.length) sicherInhalt(pdf.addPage([doc.format.b * MM, doc.format.h * MM]));
          try { setzeLinks(pdf, seitenPdf, slim, doc, hinweise); } catch (e) { console.error('LW PDF Links', e); hinweise.push('Die anklickbaren Links konnten nicht in das PDF übernommen werden.'); }
          try { setzeLesezeichen(pdf, seitenPdf, slim, doc); } catch (e) { console.error('LW PDF Lesezeichen', e); hinweise.push('Die Lesezeichen konnten nicht in das PDF übernommen werden.'); }
          var weiter = Promise.resolve();
          if (opt.formular) {
            // ganze Schrift (nicht nur die benutzten Zeichen), damit beim Ausfüllen jedes Zeichen da ist
            weiter = pdf.embedFont(regular.sfnt, { subset: false }).then(function (ff) {
              ff.encodeText(ausfuellZeichen(hat));
              var gesetzt = {};
              if (!setzeFelder(pdf, seitenPdf, slim, karte, ff, { mitWerten: !!opt.mitWerten, hinweise: hinweise, gesetzt: gesetzt })) throw fehlerDe('Dieses Dokument hat keine Ausfüllfelder. Füge zuerst ein Feld ein.');
              // Felder, die nicht ins PDF kamen (Fläche ohne Grösse, ausgeblendet, nicht auf einer Seite): mit Namen melden
              var weg = Object.keys(karte).filter(function (id) { return karte[id].typ === 'feld' && !gesetzt[id]; });
              if (weg.length) {
                console.warn('LW PDF Felder fehlen', weg.map(function (id) { return karte[id].name + ' (' + id + ')'; }));
                hinweise.push((weg.length === 1 ? 'Ein Ausfüllfeld fehlt' : weg.length + ' Ausfüllfelder fehlen') + ' im PDF (nicht sichtbar oder ohne Fläche): ' + weg.slice(0, 8).map(function (id) { return '«' + (karte[id].name || id) + '»'; }).join(', ') + (weg.length > 8 ? ' …' : '') + '.');
              }
            });
          }
          return weiter.then(function () {
            metadaten(pdf, doc.titel || 'Ohne Titel', doc);
            return { pdf: pdf, hinweise: hinweise };
          });
        });
      });
    }).catch(function (e) { aufraeumen(); throw deutsch(e); });
  }
  function metadaten(pdf, titel, doc) {
    pdf.setTitle(titel, { showInWindowTitleBar: true });
    pdf.setCreator('Lernwerkzeug'); pdf.setProducer('Lernwerkzeug (pdf-lib)');
    pdf.setLanguage(String((doc && doc.sprache) || 'de-CH'));
    pdf.setCreationDate(new Date()); pdf.setModificationDate(new Date());
  }

  /* Schnittstelle für andere Module (Seriendruck): PDF eines beliebigen Dokuments als Bytes, ohne Download.
     opt.art: 'pdf' (Standard) | 'formular'. Hinweise (fehlende Bilder, Zeichen) danach in LW.pdf.letzterBericht.
     Runde 6: opt.felder === 'auto': hat das Dokument Ausfüllfelder, sind sie im PDF echte Formularfelder (so ruft «Als PDF speichern» auf); sonst bleiben sie
     flach wie bisher (Seriendruck, Handzettel, Broschüre). opt.fortschritt(anteil 0..1, text) meldet jede Seite. opt.mitWerten: im Werkzeug Ausgefülltes (block.wert) ins PDF. */
  PDF.bytes = function (doc, opt) {
    opt = opt || {};
    if (!doc || !doc.seiten) return Promise.reject(fehlerDe('Es ist kein Dokument da.'));
    var formular = opt.art === 'formular';
    if (formular && !hatFelder(doc)) return Promise.reject(fehlerDe('Dieses Dokument hat keine Ausfüllfelder. Füge zuerst ein Feld ein.'));
    if (!formular && opt.felder === 'auto' && hatFelder(doc)) formular = true;
    return baueDokument(doc, { formular: formular, fortschritt: opt.fortschritt, mitWerten: !!opt.mitWerten }).then(function (r) {
      PDF.letzterBericht = r.hinweise;
      return r.pdf.save({ updateFieldAppearances: false });
    }).then(function (b) { return b instanceof Uint8Array ? b : new Uint8Array(b); }, function (e) { throw deutsch(e); });
  };
  PDF.letzterBericht = [];
  /* Schrift Inter als TrueType für andere Module (Handzettel): lädt pdf-lib und fontkit, dann Promise wie intern (Rückgabe von woff2ZuTtf), je Schnitt einmal gerechnet */
  PDF.schrift = function (kursiv, fett) { return ladeBibliotheken().then(function () { return ttfSchnitt(!!kursiv, !!fett); }); };
  /* Reine Umrechnungen für den Test (material-bau/werkzeug/export_test.js); im Werkzeug nicht benutzt */
  PDF.intern = { eckenRadien: eckenRadien, rundOps: rundOps, passeEin: passeEin, positionLesen: positionLesen, svgLies: svgLies, svgZeichne: svgZeichne, matLesen: matLesen, rechteckPfad: rechteckPfad,
    svgRasterGroesse: svgRasterGroesse, zeichneSeite: zeichneSeite, setzeFelder: setzeFelder, umwandeln: umwandeln, kapitaelchen: kapitaelchen, eingebettetWahl: eingebettetWahl, eingebetteteSchrift: eingebetteteSchrift, familieVon: familieVon, gebrauchteSchriften: gebrauchteSchriften };
  PDF.intern.drehMatrix = drehMatrix; PDF.intern.spiegelMatrix = spiegelMatrix;   // für test-export-spiegeln.js
  PDF.erzeuge = function (doc) { return PDF.bytes(doc || LW.zustand.doc, { art: 'pdf' }); };

  /* ======================= Broschüre ======================= */
  var A4_QUER = [841.89, 595.28];
  /* Reihenfolge der Seiten (0-basiert; -1 = leer) für doppelseitigen Druck, Wenden an der kurzen Kante */
  PDF.heftReihenfolge = function (anzahl) {
    var n = Math.max(4, Math.ceil(anzahl / 4) * 4), blaetter = [], k;
    function nr(i) { return i < anzahl ? i : -1; }
    for (k = 0; k < n / 4; k++) {
      blaetter.push([nr(n - 1 - 2 * k), nr(2 * k)]);          // vorn: links | rechts
      blaetter.push([nr(2 * k + 1), nr(n - 2 - 2 * k)]);      // hinten
    }
    return blaetter;
  };
  /* A4 (Vorschau): Was beim Einbetten der Seiten (Broschüre, Doppelseiten) verloren geht. Eingebettete Seiten tragen keine Links,
     keine Lesezeichen und keine Formularfelder. -> Liste der Wörter (leer, wenn nichts verloren geht). L = window.PDFLib */
  PDF.verlustBeimEinbetten = function (quelle, L) {
    var w = [], link = L.PDFName.of('Link'), art = L.PDFName.of('Subtype');
    var links = quelle.getPages().some(function (pg) {
      var a = pg.node.Annots && pg.node.Annots();
      if (!a || !a.size || !a.size()) return false;
      return a.asArray().some(function (ref) { var d = quelle.context.lookup(ref); return !!d && d.get && d.get(art) === link; });   // Feld-Widgets zählen nicht als Link
    });
    if (links) w.push('Links');
    if (quelle.catalog.get(L.PDFName.of('Outlines'))) w.push('Lesezeichen');
    if (quelle.catalog.get(L.PDFName.of('AcroForm'))) w.push('Formularfelder');
    return w;
  };
  /* Satz für den Bericht. wo = 'in der Broschüre' | 'im PDF mit Doppelseiten'. Alle drei Wörter sind Mehrzahl («fehlen»). Wortlaut nach Opus B (Freigabe B). */
  PDF.verlustSatz = function (w, wo) {
    if (!w.length) return null;
    var liste = w.length === 1 ? w[0] : w.slice(0, -1).join(', ') + ' und ' + w[w.length - 1];
    return liste + ' fehlen ' + wo + '. Brauchst du sie, speichere mit ‹Als PDF speichern›.';
  };
  /* ---------- K1: Was geht beim Export verloren? (aus dem Dokument gelesen, ohne den Export auszuführen) ----------
     Blöcke nur über LW.rahmenBloecke. Die Wörter folgen den Berichten der Exporte; Beleg je Fall im Kommentar. */
  function vorabBloecke(doc) {
    var l = [];
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { LW.rahmenBloecke(r, doc).forEach(function (b) { if (b) l.push(b); }); }); });
    return l;
  }
  function vorabHtml(b) {
    if (LW.dossier && LW.dossier.htmlStellen) return LW.dossier.htmlStellen(b).map(function (st) { return String(st.html || ''); });
    return [String(b.html || '')];
  }
  function vorabEbene(doc) {   // Anzahl Objekte, die nicht in die Ausgabe kommen (wie 45-export-word.js «wegZahl», 42-export-pptx.js «weg»)
    var n = 0;
    if (LW.ebenen && LW.ebenen.ausgabe) (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { if (r && !LW.ebenen.ausgabe(doc, r)) n++; }); });
    return n;
  }
  /* Zahlen, die mehrere Ziele brauchen. Word und PowerPoint rufen das auch (LW.pdf.vorabZahlen). */
  PDF.vorabZahlen = function (doc) {
    var z = { aufnahmen: 0, medien: 0, kommentare: 0, ebenenWeg: 0, felder: 0, links: 0, ueberschriften: 0, verzeichnisse: 0, querverweise: 0, spruenge: 0 };
    if (!doc) return z;
    (doc.seiten || []).forEach(function (s) {
      if (s && s.aufnahme && s.aufnahme.medienId) z.aufnahmen++;   // 40-export-pdf.js:1725
      (s && s.rahmen || []).forEach(function (r) {
        if (!r) return;
        if (r.typ === 'medium') z.medien++;   // 40-export-pdf.js:1727
        var l = String(r.link || '').trim();
        if (l) { z.links++; if (!/^(https?:|mailto:)/i.test(l)) z.spruenge++; }   // 40-export-pdf.js:1336 (Objektlinks); 45-export-word.js:1198
      });
    });
    if (Array.isArray(doc.kommentare) && doc.kommentare.length) z.kommentare = doc.kommentare.length;   // 40-export-pdf.js:1726
    z.ebenenWeg = vorabEbene(doc);
    vorabBloecke(doc).forEach(function (b) {
      if (b.typ === 'feld' && b.art !== 'ankreuz') z.felder++;   // 45-export-word.js:983-1004
      if (b.typ === 'verzeichnis') { z.verzeichnisse++; z.links++; }   // 40-export-pdf.js:767 (Verzeichniseinträge sind Links); 42-export-pptx.js:1933
      vorabHtml(b).forEach(function (h) {
        if (/<a\b[^>]*\bhref\s*=\s*["']\s*[^"'\s]/i.test(h)) z.links++;   // 40-export-pdf.js:755
        if (h.indexOf('data-lw-ref') >= 0) { z.querverweise++; z.links++; }   // 40-export-pdf.js:762; 42-export-pptx.js:1934
      });
    });
    var ue = LW.dossier && LW.dossier.ueberschriften ? LW.dossier.ueberschriften(doc).length : vorabBloecke(doc).filter(function (b) {
      var v = (doc.vorlagen || {})[b.vorlage];
      return (b.typ === 'absatz' || !b.typ) && v && +v.ebene > 0 && String(b.html || '').replace(/<[^>]*>/g, '').trim();
    }).length;
    z.ueberschriften = ue;   // 40-export-pdf.js:1360 (Lesezeichen = alle Überschriften)
    return z;
  };
  /* ziel 'pdf' | 'broschuere' | 'doppelseiten' -> Sätze. Broschüre und Doppelseiten: erst das normale PDF, dann eingebettete Seiten
     ohne Links, Lesezeichen und Formularfelder (PDF.verlustBeimEinbetten, 40-export-pdf.js:1803). */
  PDF.vorabVerlust = function (doc, ziel) {
    var out = [];
    if (!doc || !doc.seiten) return out;
    if (ziel === 'broschuere' && doc.art !== 'dokument') return out;                          // 40-export-pdf.js:1859 (nur Dokumente)
    if (ziel === 'doppelseiten' && !(LW.bogenAktiv && LW.bogenAktiv(doc))) return out;       // 40-export-pdf.js:1893 (nur mit Doppelseiten)
    var z = PDF.vorabZahlen(doc);
    if (z.aufnahmen) out.push('Sprachaufnahmen sind im PDF nicht enthalten.');
    if (z.kommentare) out.push('Kommentare sind im PDF nicht enthalten.');
    if (z.medien) out.push((z.medien === 1 ? 'Ein Video oder Ton steht' : z.medien + ' Videos oder Töne stehen') + ' im PDF nur als Vorschaubild.');
    if (ziel === 'broschuere' || ziel === 'doppelseiten') {
      var w = [];
      if (z.links) w.push('Links');
      if (z.ueberschriften) w.push('Lesezeichen');
      if (z.felder) w.push('Formularfelder');   // «Als PDF speichern» macht aus Ausfüllfeldern echte Formularfelder (felder 'auto'), die Broschüre nicht
      var satz = PDF.verlustSatz(w, ziel === 'broschuere' ? 'in der Broschüre' : 'im PDF mit Doppelseiten');
      if (satz) out.unshift(satz);
    }
    return out;
  };
  /* K1: Sammelfunktion. ziel 'pdf' | 'broschuere' | 'doppelseiten' | 'docx' | 'pptx' -> Liste von Sätzen (leer, wenn nichts verloren geht) */
  LW.exportVerlust = function (doc, ziel) {
    try {
      if (ziel === 'docx') return LW.docxExport && LW.docxExport.vorabVerlust ? LW.docxExport.vorabVerlust(doc) : [];
      if (ziel === 'pptx') return LW.pptx && LW.pptx.vorabVerlust ? LW.pptx.vorabVerlust(doc) : [];
      if (ziel === 'pdf' || ziel === 'broschuere' || ziel === 'doppelseiten') return PDF.vorabVerlust(doc, ziel);
    } catch (e) { console.error('LW exportVerlust', e); }
    return [];
  };
  PDF.broschuere = function (doc, opt) {
    doc = doc || LW.zustand.doc;
    if (!doc) return Promise.reject(fehlerDe('Es ist kein Dokument offen.'));
    if (doc.art !== 'dokument') return Promise.reject(fehlerDe('Die Broschüre gibt es nur für Dokumente, nicht für Präsentationen.'));
    var L, hinweise;
    return PDF.bytes(doc, { art: 'pdf', fortschritt: opt && opt.fortschritt }).then(function (bytes) {
      hinweise = PDF.letzterBericht;
      L = window.PDFLib;
      return Promise.all([L.PDFDocument.load(bytes), L.PDFDocument.create()]);
    }).then(function (zwei) {
      var quelle = zwei[0], heft = zwei[1], seiten = quelle.getPages();
      var verlust = PDF.verlustSatz(PDF.verlustBeimEinbetten(quelle, L), 'in der Broschüre');
      if (verlust) hinweise = (hinweise || []).concat([verlust]);
      seiten.forEach(sicherInhalt);
      return heft.embedPages(seiten).then(function (eingebettet) {
        PDF.heftReihenfolge(seiten.length).forEach(function (blatt) {
          var page = heft.addPage(A4_QUER), hb = A4_QUER[0] / 2;
          blatt.forEach(function (idx, pos) {
            if (idx < 0) return;
            var q = seiten[idx], pw = q.getWidth(), ph = q.getHeight(), sk = Math.min(hb / pw, A4_QUER[1] / ph);
            page.drawPage(eingebettet[idx], { x: pos * hb + (hb - pw * sk) / 2, y: (A4_QUER[1] - ph * sk) / 2, xScale: sk, yScale: sk });
          });
          sicherInhalt(page);
        });
        metadaten(heft, (doc.titel || 'Ohne Titel') + ' (Broschüre)', doc);
        return heft.save();
      });
    }).then(function (b) { PDF.letzterBericht = hinweise || []; return b; }, function (e) { throw deutsch(e); });
  };

  /* ======================= Doppelseiten (NF-04, EX-NF04, M2-F) =======================
     Druckbogen (doc.bogen, 11b-bogen.js von M1-5) als Seitenpaare: Je Bogen ein PDF-Blatt mit linker und rechter Seite nebeneinander in
     Originalgrösse, direkt aneinander (Entscheid David: kein Bundsteg im PDF). Eine Seite ohne Gegenüber (erste rechte, letzte linke) steht allein auf einem
     Blatt in Seitengrösse. Seiten verschiedener Höhe (Abschnitt quer) stehen oben bündig. Gebaut wie die Broschüre: erst das normale PDF, dann
     die Seiten als eingebettete Seiten platzieren (darum ohne Links, Lesezeichen und Formularfelder; Meldung). */
  PDF.doppelPlan = function (doc, breiten) {
    var steg = 0;   // Entscheid David 28.11.: im PDF liegen die Seiten direkt aneinander (Druckbogen), der Bundsteg gilt nur in der Ansicht
    return (LW.boegen ? LW.boegen(doc) : []).map(function (paar) {
      var x = 0, teile = paar.map(function (e, k) { var t = { index: e.index, lage: e.lage, x: x }; x += breiten[e.index] + (k === 0 && paar.length > 1 ? steg : 0); return t; });
      return { teile: teile, breite: x };
    });
  };
  PDF.doppelseiten = function (doc, opt) {
    doc = doc || LW.zustand.doc;
    if (!doc) return Promise.reject(fehlerDe('Es ist kein Dokument offen.'));
    if (!LW.bogenAktiv || !LW.bogenAktiv(doc)) return Promise.reject(fehlerDe('Dieses Dokument hat keine Doppelseiten. Schalte sie zuerst unter «Doppelseiten» ein.'));
    var L, hinweise;
    return PDF.bytes(doc, { art: 'pdf', fortschritt: opt && opt.fortschritt }).then(function (bytes) {
      hinweise = (PDF.letzterBericht || []).slice();
      L = window.PDFLib;
      return Promise.all([L.PDFDocument.load(bytes), L.PDFDocument.create()]);
    }).then(function (zwei) {
      var quelle = zwei[0], ziel = zwei[1], seiten = quelle.getPages();
      if (seiten.length !== (doc.seiten || []).length) throw fehlerDe('Die Seiten des PDF passen nicht zu den Seiten des Dokuments.');
      var verloren = PDF.verlustSatz(PDF.verlustBeimEinbetten(quelle, L), 'im PDF mit Doppelseiten');
      seiten.forEach(sicherInhalt);
      return ziel.embedPages(seiten).then(function (eingebettet) {
        var breiten = seiten.map(function (pg) { return pg.getWidth(); });
        PDF.doppelPlan(doc, breiten).forEach(function (blatt) {
          var h = Math.max.apply(null, blatt.teile.map(function (t) { return seiten[t.index].getHeight(); }));
          var page = ziel.addPage([blatt.breite, h]);
          blatt.teile.forEach(function (t) {
            var q = seiten[t.index];
            page.drawPage(eingebettet[t.index], { x: t.x, y: h - q.getHeight(), xScale: 1, yScale: 1 });
          });
          sicherInhalt(page);
        });
        if (verloren) hinweise.push(verloren);
        metadaten(ziel, (doc.titel || 'Ohne Titel') + ' (Doppelseiten)', doc);
        return ziel.save();
      });
    }).then(function (b) { PDF.letzterBericht = hinweise || []; return b; }, function (e) { throw deutsch(e); });
  };

  /* ======================= Befehle ======================= */
  function dateiname(doc, zusatz, fassung) {
    var t = String(doc.titel || 'Ohne Titel').replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Ohne Titel';
    return t + (fassung ? ' (' + fassung + ')' : '') + (zusatz || '') + '.pdf';
  }
  var WIE = {
    pdf: { name: 'Das PDF', zusatz: '', start: 'PDF wird erstellt …' },
    broschuere: { name: 'Die Broschüre', zusatz: '-Broschuere', start: 'Broschüre wird erstellt …' },
    doppelseiten: { name: 'Das PDF mit Doppelseiten', zusatz: ' (Doppelseiten)', start: 'PDF mit Doppelseiten wird erstellt …' },
    formular: { name: 'Das ausfüllbare PDF', zusatz: ' (ausfüllbar)', start: 'Ausfüllbares PDF wird erstellt …' }
  };
  function exportiere(wie) {
    var doc = LW.zustand.doc, w = WIE[wie], fassung = '';
    if (!doc) return false;
    // Fassung für den Export (Lehrperson, Lernende oder alles): erst den getippten Text ins Modell, dann filtern
    if (E.syncAusDom) E.syncAusDom();
    fassung = LW.fassung.zusatzName(doc);
    doc = LW.fassung.fuerExport(doc);
    if (PDF.laeuft) { ui.toast('Es wird schon eine PDF-Datei erstellt. Einen Moment bitte.', 'hinweis'); return false; }
    PDF.laeuft = true;
    var fort = ui.fortschritt ? ui.fortschritt(w.start) : null;
    if (!fort) ui.toast(w.start, 'hinweis');
    var dname = dateiname(doc, w.zusatz, fassung);
    // Fortschritt je Seite im Toast («Seite 12 von 115»)
    var meldung = fort ? function (anteil, text) { fort.text(w.start.replace(/ …$/, '') + ': ' + text); fort.anteil(anteil); } : null;
    // «Als PDF speichern» gibt Ausfüllfelder als echte Formularfelder aus, sobald das Dokument welche hat (felder: 'auto'); die Broschüre bleibt flach
    // Davids Entscheid 28.11.2026: Was im Werkzeug in die Felder geschrieben wurde (block.wert), steht im PDF in den Feldern (mitWerten).
    (wie === 'broschuere' ? PDF.broschuere(doc, { fortschritt: meldung }) : wie === 'doppelseiten' ? PDF.doppelseiten(doc, { fortschritt: meldung }) : PDF.bytes(doc, { art: wie === 'formular' ? 'formular' : 'pdf', felder: wie === 'pdf' ? 'auto' : null, fortschritt: meldung, mitWerten: true })).then(function (bytes) {
      var hinweise = (PDF.letzterBericht || []).slice();
      return LW.herunterladen(dname, bytes).then(function (ok) {
        var fertigText = w.name + ' ist gespeichert: ' + dname;
        if (ok === false) { if (fort) fort.weg(); return; }
        if (hinweise.length && ui.bericht) {
          if (fort) fort.weg();
          ui.toast(fertigText + '. Einiges wurde nicht ganz übernommen.', 'ok', { dauer: 15000, knoepfe: [{ text: 'Bericht zeigen', aktion: function () {
            ui.bericht('Nicht ganz übernommen', hinweise.map(function (t) { return { art: 'hinweis', text: t }; }), { einleitung: dname + ' wurde gespeichert. Diese Stellen sind im PDF anders als im Dokument:' });
          } }] });
        } else if (hinweise.length) {
          if (fort) fort.weg();
          ui.toast('Nicht ganz übernommen: ' + hinweise.join(' '), 'hinweis', { dauer: 15000 });
        } else if (fort) fort.fertig(fertigText, 'ok');
      });
    }).catch(function (e) {
      console.error('LW PDF', e);
      var was = w.name + ' konnte nicht erstellt werden';
      /* e.de ist schon ein fertiger deutscher Satz: direkt zeigen (über ui.fehler stünde er doppelt da) */
      if (fort && e && e.de) { fort.weg(); ui.toast(was + ': ' + e.message, 'fehler'); }
      else if (fort) fort.fehler(was, e);
      else ui.toast(was + ': ' + deutsch(e).message, 'fehler');
    }).then(function () { PDF.laeuft = false; });
    return true;
  }
  function docDa() { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }
  function formularAktiv() {
    var g = docDa(); if (g !== true) return g;
    return hatFelder(LW.zustand.doc) ? true : 'Dieses Dokument hat keine Ausfüllfelder. Füge zuerst ein Feld ein.';
  }
  LW.befehl('export.pdf', { titel: 'Als PDF speichern', funktion: 'W38', aktiv: docDa, ausfuehren: function () { return exportiere('pdf'); } });
  LW.befehl('export.broschuere', {
    titel: 'Als Broschüre speichern (PDF)', funktion: 'W38',
    aktiv: function () {
      var g = docDa(); if (g !== true) return g;
      return LW.zustand.doc.art === 'dokument' ? true : 'Die Broschüre gibt es nur für Dokumente, nicht für Präsentationen.';
    },
    ausfuehren: function () { return exportiere('broschuere'); }
  });
  function doppelAktiv() {
    var g = docDa(); if (g !== true) return g;
    return LW.bogenAktiv && LW.bogenAktiv(LW.zustand.doc) ? true : 'Dieses Dokument hat keine Doppelseiten. Schalte sie zuerst unter «Doppelseiten» ein.';
  }
  LW.befehl('export.pdf-doppelseiten', {
    titel: 'Als Doppelseiten speichern (PDF)', funktion: 'W38', aktiv: doppelAktiv,
    ausfuehren: function () { return doppelAktiv() === true ? exportiere('doppelseiten') : false; }
  });
  LW.befehl('export.pdf-formular', {
    titel: 'Ausfüllbares PDF für Lernende speichern', funktion: 'W38', aktiv: formularAktiv,
    ausfuehren: function () { return formularAktiv() === true ? exportiere('formular') : false; }
  });
  LW.befehl('export.pdf-dialog', {
    titel: 'PDF, Broschüre, Drucken …', funktion: 'W38', aktiv: docDa,
    ausfuehren: function () {
      var doc = LW.zustand.doc, istDok = doc.art === 'dokument', dlg;
      function weg(id) { return function () { dlg.schliessen(); LW.fuehreAus(id); }; }
      var drucken;
      // Drucken gibt es nur in der installierten App (LW.app.drucken, Befehl «app.drucken» ist dann aktiv); im Browser ehrlich sagen, dass es gesperrt ist.
      if (LW.app && LW.app.drucken && LW.befehlAktiv('app.drucken') === true) {
        drucken = el('div', { class: 'lw-feldgruppe' }, [
          el('h3', { text: 'Drucken' }),
          el('p', { class: 'lw-text-leise', text: 'Druckt das Dokument über die App.' }),
          ui.knopf('Drucken', '', function () { dlg.schliessen(); LW.app.drucken(); }, 'download')
        ]);
      } else {
        drucken = el('div', { class: 'lw-feldgruppe' }, [
          el('h3', { text: 'Drucken' }),
          el('div', { class: 'lw-hinweis lw-hinweis--hinweis' }, [
            ui.sym('warnung'),
            el('span', { class: 'lw-hinweis-text' }, [el('span', { class: 'lw-hinweis-art', text: 'Hinweis: ' }),
              'Direktes Drucken ist hier nicht verfügbar. Speichere das Dokument mit «Als PDF speichern» und drucke die Datei danach in einem PDF-Programm.'])
          ])
        ]);
      }
      var knoBr = ui.knopf('Als Broschüre speichern', '', istDok ? weg('export.broschuere') : function () {}, 'pdf');
      if (!istDok) { knoBr.setAttribute('aria-disabled', 'true'); knoBr.title = 'Nur für Dokumente'; }
      var teile = [
        el('div', { class: 'lw-feldgruppe' }, [
          el('h3', { text: 'Als PDF speichern' }),
          el('p', { class: 'lw-text-leise', text: 'Eine PDF-Datei mit allen Seiten. Der Text bleibt auswählbar und durchsuchbar.' + (hatFelder(doc) ? ' Die Ausfüllfelder sind im PDF ausfüllbar.' : '') }),
          ui.knopf('Als PDF speichern', 'haupt', weg('export.pdf'), 'pdf')
        ]),
        el('div', { class: 'lw-feldgruppe' }, [
          el('h3', { text: 'Als Broschüre speichern' }),
          el('p', { class: 'lw-text-leise', text: istDok
            ? 'Je zwei Seiten verkleinert nebeneinander auf A4 quer, in Heftreihenfolge. Beidseitig drucken, Wenden an der kurzen Kante, dann die Blätter in der Mitte falten. Die Seitenzahl wird mit leeren Seiten auf ein Vielfaches von 4 aufgefüllt.'
            : 'Die Broschüre gibt es nur für Dokumente, nicht für Präsentationen.' }),
          knoBr
        ])
      ];
      if (LW.bogenAktiv && LW.bogenAktiv(doc)) {
        teile.splice(1, 0, el('div', { class: 'lw-feldgruppe' }, [
          el('h3', { text: 'Als Doppelseiten speichern' }),
          el('p', { class: 'lw-text-leise', text: 'Linke und rechte Seite nebeneinander auf einem Blatt, wie in der Ansicht «Doppelseiten», in Originalgrösse. Zum Ansehen am Bildschirm; für die Druckerei die einzelnen Seiten speichern.' }),
          ui.knopf('Als Doppelseiten speichern', '', weg('export.pdf-doppelseiten'), 'pdf')
        ]));
      }
      if (hatFelder(doc)) {
        teile.push(el('div', { class: 'lw-feldgruppe' }, [
          el('h3', { text: 'Ausfüllbares PDF' }),
          el('p', { class: 'lw-text-leise', text: 'Die Ausfüllfelder werden zu Formularfeldern. Lernende können das PDF am Computer oder Tablet ausfüllen und speichern.' }),
          ui.knopf('Ausfüllbares PDF speichern', '', weg('export.pdf-formular'), 'pdf')
        ]));
      }
      teile.push(drucken);
      dlg = ui.dialog({
        titel: 'PDF und Drucken', breite: 520, klasse: 'lw-dialog--pdf',
        inhalt: el('div', { class: 'lw-feldgruppe' }, teile),
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }]
      });
      return true;
    }
  });

  LW.funktionEcht('W38', 'export.pdf-dialog');
})();
