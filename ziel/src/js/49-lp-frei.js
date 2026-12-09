/* == 49-lp-frei.js: Lernpfad-Dossier «Frei gestalten»: jedes Element des Dossiers wird ein eigener, frei beweglicher Rahmen (Runde 6) ==
   LW.lpFrei.uebernimm(htmlText, dateiname, opt) -> Promise<{ docId, bericht, doc }>
   Vorgehen (Vertrag: pruefung/lernpfad/VERTRAG.md): Das HTML wird bereinigt (wie 35-htmldossier.js) und in einem unsichtbaren Rahmen (sandbox ohne
   allow-scripts, mit allow-same-origin zum Messen) wirklich gerendert, mit der Century Gothic des Werkzeugs. Je Seite (.page, 210 x 297 mm) wird
   Element für Element gemessen (getBoundingClientRect, getComputedStyle) und in Rahmen der Seite umgesetzt:
     - Flächen, Ränder, Eckenradius, Hintergrundfarbe, Verlauf (erste oder mittlere Farbe), Hintergrundbild  -> Rahmen mit rahmen.stil / Bildrahmen
     - Text: zusammenhängende Textstücke -> Textrahmen mit Absatz, Formatvorlagen lp-… aus wiederkehrenden Stilen
     - img, Inline-SVG (currentColor durch die gerechnete Farbe ersetzt) -> LW.medien (Hash, jedes Bild nur einmal) + Bildrahmen
     - textarea / Checkbox / Radio -> Block «feld» in einem Textrahmen an der Stelle des Feldes
     - Links href="#id" -> rahmen.link = '@<seitenId>'; Register, Fussleiste, Kopf je Seite mit name und gruppe
     - ::before / ::after mit Inhalt werden vor dem Messen in echte Elemente umgesetzt (Schrittzähler, Pfeile, Linien, Balken)
   Stapelreihenfolge = Malreihenfolge. Dokument art 'dokument', A4, OHNE Hauptrahmen (nur freie Rahmen). Nichts wird still weggelassen:
   bericht.uebersprungen und bericht.vereinfacht nennen jeden Grund mit Anzahl.
   Reine Hilfsfunktionen (Umrechnung, Farben, Formatvorlagen, Feldnamen, Bericht) stehen unter LW.lpFrei._t und werden mit
   material-bau/werkzeug/test-lpfrei.js in Node geprüft. Der Rest läuft nur im Browser. Besitzer: Übernahme frei (Runde 6). */
(function () {
  'use strict';
  var LW = window.LW, F = LW.lpFrei = {}, T = F._t = {};

  var PX_MM = 25.4 / 96;            // Millimeter je CSS-Pixel
  var RAND_IN_INNEN = false;        // true: Randbreite zählt zum Innenabstand (nur nötig, falls die Kontur nicht in den Rahmen hineinzeichnet)
  var SCHRIFT_WEG = 'Century Gothic';

  /* ================================================================ Reine Hilfsfunktionen (ohne DOM) ================================================================ */
  function rund(z, n) { var f = Math.pow(10, n == null ? 2 : n); return Math.round(z * f) / f; }
  function erweitere(a, b) { var k; for (k in b) if (Object.prototype.hasOwnProperty.call(b, k)) a[k] = b[k]; return a; }
  T.rund = rund;
  function hex2(z) { z = Math.max(0, Math.min(255, Math.round(+z))); return ('0' + z.toString(16)).slice(-2).toUpperCase(); }
  T.hexAusRgb = function (r, g, b) { return '#' + hex2(r) + hex2(g) + hex2(b); };

  /* Pixel -> Millimeter. faktor = mm je px dieser Seite (210 / gemessene Seitenbreite); ohne faktor die CSS-Umrechnung 25,4 / 96. */
  T.mm = function (px, faktor) { return rund(px * (faktor || PX_MM), 2); };
  T.pt = function (px) { return rund(px * 0.75, 1); };

  /* Farbe aus CSS-Text (rgb(), rgba(), Leerzeichen-Schreibweise, color(srgb …), #hex, transparent) -> { hex: '#RRGGBB', a: 0..1 } oder null */
  T.parseFarbe = function (s) {
    s = String(s == null ? '' : s).trim().toLowerCase();
    if (!s) return null;
    if (s === 'transparent') return { hex: '#000000', a: 0 };
    var m = /^#([0-9a-f]{3,8})$/.exec(s), h;
    if (m) {
      h = m[1];
      if (h.length === 3 || h.length === 4) h = h.replace(/./g, '$&$&');
      if (h.length !== 6 && h.length !== 8) return null;
      return { hex: '#' + h.slice(0, 6).toUpperCase(), a: h.length === 8 ? rund(parseInt(h.slice(6), 16) / 255, 3) : 1 };
    }
    m = /^rgba?\(\s*([\d.]+)(%?)\s*[,\s]\s*([\d.]+)(%?)\s*[,\s]\s*([\d.]+)(%?)\s*(?:[,\/]\s*([\d.]+)(%?)\s*)?\)$/.exec(s);
    if (m) {
      var k = function (v, p) { return p ? parseFloat(v) * 2.55 : parseFloat(v); };
      var a = m[7] == null ? 1 : (m[8] ? parseFloat(m[7]) / 100 : parseFloat(m[7]));
      return { hex: T.hexAusRgb(k(m[1], m[2]), k(m[3], m[4]), k(m[5], m[6])), a: rund(Math.max(0, Math.min(1, a)), 3) };
    }
    m = /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)(%?)\s*)?\)$/.exec(s);
    if (m) {
      var a2 = m[4] == null ? 1 : (m[5] ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
      return { hex: T.hexAusRgb(parseFloat(m[1]) * 255, parseFloat(m[2]) * 255, parseFloat(m[3]) * 255), a: rund(Math.max(0, Math.min(1, a2)), 3) };
    }
    return null;
  };
  function farbTokens(text) {
    var re = /rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8}\b|\btransparent\b/gi, out = [], m, f;
    while ((m = re.exec(text))) { f = T.parseFarbe(m[0]); if (f) out.push(f); }
    return out;
  }
  /* Verlauf aus background-image: erste (bei 3 oder mehr Farben die mittlere) sichtbare Farbe als Füllung. -> { art, farben, gewaehlt } oder null */
  T.verlauf = function (bg) {
    bg = String(bg || '');
    if (!/gradient\(/i.test(bg)) return null;
    var art = /repeating-/i.test(bg) ? 'repeating' : /radial-/i.test(bg) ? 'radial' : /conic-/i.test(bg) ? 'conic' : 'linear';
    var farben = farbTokens(bg), sichtbar = farben.filter(function (f) { return f.a > 0.02; });
    return { art: art, farben: farben, gewaehlt: sichtbar.length ? sichtbar[sichtbar.length >= 3 ? Math.floor(sichtbar.length / 2) : 0] : null };
  };
  function teileKomma(s) {
    var out = [], d = 0, cur = '', i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (c === '(') d++; else if (c === ')') d--;
      if (c === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += c;
    }
    out.push(cur.trim());
    return out;
  }
  /* Waagrechter Verlauf mit harten Kanten (Fortschrittsbalken: Farbe A bis 35 %, Farbe B danach) -> Streifen [{ von, bis, farbe }] (Anteile 0..1) oder null */
  T.harteStreifen = function (bg, breitePx) {
    var m = /^\s*linear-gradient\((.*)\)\s*$/i.exec(String(bg || ''));
    if (!m) return null;
    var t = teileKomma(m[1]);
    if (!/^(90deg|to right)$/i.test(t[0])) return null;
    t = t.slice(1);
    var stops = [], ok = true;
    t.forEach(function (s) {
      var mm = /^(rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8}|transparent)\s*(.*)$/i.exec(s);
      if (!mm) { ok = false; return; }
      var f = T.parseFarbe(mm[1]), pos = mm[2].trim() ? mm[2].trim().split(/\s+/) : [];
      if (!f || !pos.length) { ok = false; return; }
      pos.forEach(function (p) {
        var v;
        if (/%$/.test(p)) v = parseFloat(p) / 100; else if (/px$/.test(p) && breitePx > 0) v = parseFloat(p) / breitePx; else if (/^0+(\.0+)?$/.test(p)) v = 0; else { ok = false; return; }
        stops.push({ f: f, p: Math.max(0, Math.min(1, v)) });
      });
    });
    if (!ok || stops.length < 2) return null;
    var segs = [], i, cur = { von: 0, bis: stops[0].p, farbe: stops[0].f };
    for (i = 1; i < stops.length; i++) {
      var a = stops[i - 1], b = stops[i];
      if (a.f.hex === b.f.hex && a.f.a === b.f.a) { cur.bis = b.p; continue; }
      if (Math.abs(a.p - b.p) > 0.0005) return null;   // weicher Übergang: kein Streifen
      segs.push(cur); cur = { von: b.p, bis: b.p, farbe: b.f };
    }
    segs.push(cur);
    segs[0].von = 0; segs[segs.length - 1].bis = 1;
    for (i = 1; i < segs.length; i++) segs[i].von = segs[i - 1].bis;
    segs = segs.filter(function (s) { return s.bis - s.von > 0.0005; });
    return segs.length >= 2 ? segs : null;
  };
  /* Erster Schatten aus box-shadow: 'rgba(..) 0px 4px 18px 0px' -> { farbe, a, x, y, blur, spread } (px) oder null (kein Schatten, inset) */
  T.schatten = function (s) {
    s = String(s || '');
    if (!s || s === 'none') return null;
    var erst = teileKomma(s)[0];
    if (/inset/i.test(erst)) return null;
    var f = farbTokens(erst)[0];
    if (!f) return null;
    var z = erst.replace(/rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8}\b/gi, ' ').match(/-?[\d.]+/g) || [];
    if (z.length < 2) return null;
    return { farbe: f.hex, a: f.a, x: parseFloat(z[0]), y: parseFloat(z[1]), blur: parseFloat(z[2] || 0), spread: parseFloat(z[3] || 0) };
  };
  /* Strichart aus border-style */
  T.strichart = function (s) {
    s = String(s || '').toLowerCase();
    if (!s || s === 'none' || s === 'hidden') return null;
    return s === 'dashed' ? 'gestrichelt' : s === 'dotted' ? 'gepunktet' : 'voll';
  };
  /* Eckenradius einer Ecke in Pixel: '8px', '8px 4px' oder '50%' (Anteil der kleineren Seite), begrenzt auf die halbe kleinere Seite */
  T.eckePx = function (wert, b, h) {
    var m = /^\s*([\d.]+)(px|%)?/.exec(String(wert || ''));
    if (!m) return 0;
    var v = parseFloat(m[1]);
    if (m[2] === '%') v = Math.min(v / 100 * b, v / 100 * h);
    return Math.max(0, Math.min(v, Math.min(b, h) / 2));
  };
  /* Radius-Ausdruck für rahmen.stil.radius: vier Pixelwerte [oL, oR, uR, uL] -> mm (eine Zahl, wenn alle gleich; null, wenn alle 0) */
  T.radiusMm = function (px4, faktor) {
    var mm = px4.map(function (p) { return rund(p * (faktor || PX_MM), 2); });
    if (!mm.some(function (v) { return v > 0; })) return null;
    return mm.every(function (v) { return v === mm[0]; }) ? mm[0] : mm;
  };
  /* Ecken um grad (Vielfache von 90, im Uhrzeigersinn) weiterdrehen: Eintrag j landet auf Platz j + grad/90 */
  T.radienDrehen = function (r4, grad) {
    var s = ((Math.round(grad / 90) % 4) + 4) % 4, out = [0, 0, 0, 0], j;
    for (j = 0; j < 4; j++) out[(j + s) % 4] = r4[j];
    return out;
  };
  T.normGrad = function (d) { d = d % 360; if (d > 180) d -= 360; if (d <= -180) d += 360; return rund(d, 1); };
  T.ausrichtung = function (ta) { return { center: 'mitte', '-webkit-center': 'mitte', right: 'rechts', '-webkit-right': 'rechts', end: 'rechts', justify: 'block' }[String(ta || '').toLowerCase()] || null; };
  T.zeilenhoehe = function (lhPx, fsPx) {
    if (!(fsPx > 0)) return 1.4;
    if (!lhPx || isNaN(lhPx)) return 1.2;   // line-height: normal
    return Math.max(1, Math.min(2.5, rund(lhPx / fsPx, 2)));
  };
  T.laufweitePt = function (lsPx) { return lsPx && !isNaN(lsPx) ? rund(lsPx * 0.75, 2) : 0; };
  T.gewicht = function (w) { w = String(w || '').toLowerCase(); if (w === 'bold' || w === 'bolder') return 700; var n = parseInt(w, 10); return isNaN(n) ? 400 : n; };
  T.familie = function (f) { return String(f || '').split(',')[0].replace(/^\s*["']|["']\s*$/g, '').trim() || 'Inter'; };
  T.slug = function (t) {
    return String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  };
  /* currentColor durch die gerechnete Farbe ersetzen (SVG als Bild kennt die Textfarbe der Seite nicht) */
  T.svgMitFarbe = function (svg, hex) { return String(svg).replace(/currentColor/gi, hex); };
  /* Einfacher, stabiler Hash (cyrb53) für gleiche Bilder -> ein Medium */
  T.hash = function (s) {
    s = String(s);
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, i, ch;
    for (i = 0; i < s.length; i++) {
      ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };
  T.esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  /* Inhalt eines CSS-content-Werts -> { text, ok }; unterstützt Zeichenketten, counter(), attr(); anderes (url(), quotes) ist nicht ok */
  T.inhaltText = function (content, holeZaehler, holeAttr) {
    content = String(content || '');
    if (!content || content === 'none' || content === 'normal') return { text: '', ok: true, leer: true };
    var re = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|counters?\(\s*([^),\s]+)[^)]*\)|attr\(\s*([^)\s]+)\s*\)|(\S+)/g, m, text = '', ok = true;
    while ((m = re.exec(content))) {
      if (m[1] != null || m[2] != null) {
        text += (m[1] != null ? m[1] : m[2]).replace(/\\([0-9a-fA-F]{1,6})\s?|\\(.)/g, function (x, hx, c) { return hx ? String.fromCodePoint(parseInt(hx, 16)) : c; });
      } else if (m[3] != null) text += holeZaehler ? String(holeZaehler(m[3])) : '';
      else if (m[4] != null) text += holeAttr ? String(holeAttr(m[4]) || '') : '';
      else ok = false;
    }
    return { text: text, ok: ok, leer: false };
  };

  /* ---------- Formatvorlagen ---------- */
  var NAMEN = {
    'tag:h1': 'Seitentitel', 'tag:h2': 'Titel 2', 'tag:h3': 'Zwischentitel', 'tag:h4': 'Kleintitel', 'tag:p': 'Fliesstext', 'tag:li': 'Listentext',
    'tag:td': 'Tabellentext', 'tag:th': 'Tabellenkopf', 'tag:label': 'Feldbeschriftung', 'tag:dt': 'Glossarbegriff', 'tag:dd': 'Glossartext',
    'tag:q': 'Zitat', 'tag:figcaption': 'Bildlegende', 'tag:em': 'Hervorhebung',
    'cls:kopf': 'Kopfzeile', 'cls:pnr2': 'Seitenzahl', 'cls:tab': 'Fussreiter', 'cls:nm': 'Stationsname', 'cls:pg': 'Stationsseite', 'cls:d': 'Stationspunkt',
    'cls:ti': 'Bandtitel', 'cls:tag': 'Bandmarke', 'cls:ref': 'Bandverweis', 'cls:k': 'Stufenmarke', 'cls:lzt': 'Lernzieltext', 'cls:over': 'Vorzeile',
    'cls:sub': 'Untertitel', 'cls:date': 'Terminmarke', 'cls:n': 'Stationsnummer', 'cls:tt': 'Stationstitel', 'cls:mm': 'Stationsinfo', 'cls:num': 'Agendanummer',
    'cls:state': 'Agendastatus', 'cls:thsrc': 'Quellenzeile', 'cls:cap': 'Bildlegende', 'cls:kq': 'Kernfrage', 'cls:keyline': 'Kernsatz',
    'cls:next-a': 'Weiterverweis', 'cls:mtz': 'Metazeile', 'cls:mts': 'Metazeile', 'cls:mtm': 'Metazeile', 'cls:aintro': 'Auftragstext', 'cls:sft': 'Zusatztext',
    'cls:hs': 'Hilfetext', 'cls:rbh': 'Fadentitel', 'cls:op-txt': 'Openertext', 'cls:tit': 'Literaturtitel', 'cls:ico': 'Symbolzeile', 'cls:pl': 'Seitenverweis',
    'cls:tfc': 'Eingabetext', 'cls:lz': 'Lernzieltext', 'cls:lzbar': 'Lernzieltext', 'cls:offen': 'Eingabetitel', 'cls:fw': 'Fertigtext', 'cls:sf': 'Zusatztext',
    'cls:help': 'Hilfetext', 'cls:notes': 'Notizen', 'cls:wc-lit-sec': 'Literaturgruppe', 'cls:legend': 'Legendentext', 'cls:goto': 'Weiterverweis'
  };
  var ALLGEMEIN = { 'tag:span': 1, 'tag:div': 1, 'tag:b': 1, 'tag:i': 1, 'tag:a': 1, 'tag:section': 1, 'tag:strong': 1 };
  function ersatzName(st) {
    var g = st.groesse;
    if (g >= 22) return 'Grosstitel';
    if (g >= 14) return 'Titel';
    if (g >= 11.5) return st.fett ? 'Betonter Text' : 'Text';
    if (g >= 9.5) return st.fett ? 'Kleintext fett' : 'Kleintext';
    return 'Kleinstschrift';
  }
  T.vorlagenSchluessel = function (st) {
    return [st.schrift, rund(st.groesse, 1), st.fett ? 1 : 0, st.kursiv ? 1 : 0, st.farbe, rund(st.zeilenhoehe, 2), rund(st.laufweite || 0, 2), st.versal ? 1 : 0].join('|');
  };
  /* Sammelt Stile von Absätzen; fertig() bildet daraus doc.vorlagen mit Ids lp-… und sprechenden Namen, setzt block.vorlage. */
  T.neuerSammler = function () {
    var gr = {}, liste = [], bloecke = [];
    return {
      reg: function (block, st, etikett) {
        var k = T.vorlagenSchluessel(st), g = gr[k];
        if (!g) { g = gr[k] = { key: k, st: st, n: 0, voten: {}, nr: liste.length }; liste.push(g); }
        g.n += 1;
        if (etikett) g.voten[etikett] = (g.voten[etikett] || 0) + 1;
        block.vorlage = k;
        bloecke.push({ block: block, key: k });
        return k;
      },
      fertig: function () {
        var sort = liste.slice().sort(function (a, b) { return b.n - a.n || a.nr - b.nr; });
        var belegtName = {}, belegtId = {}, vorlagen = {}, karte = {}, wieder = 0;
        sort.forEach(function (g) {
          var labels = Object.keys(g.voten).sort(function (a, b) { return g.voten[b] - g.voten[a]; });
          var basis = null, i;
          for (i = 0; i < labels.length && !basis; i++) if (NAMEN[labels[i]] && !ALLGEMEIN[labels[i]]) basis = NAMEN[labels[i]];
          if (!basis) basis = ersatzName(g.st);
          var name = basis, zus = 2;
          if (belegtName[name]) name = basis + ' ' + String(rund(g.st.groesse, 1)).replace('.', ',') + ' pt';
          while (belegtName[name]) { name = basis + ' ' + zus; zus += 1; }
          belegtName[name] = 1;
          var id = 'lp-' + (T.slug(name) || 'stil'), z2 = 2, id0 = id;
          while (belegtId[id]) { id = id0 + '-' + z2; z2 += 1; }
          belegtId[id] = 1;
          var v = { id: id, name: name, art: 'absatz', schrift: g.st.schrift, groesse: g.st.groesse, fett: !!g.st.fett, kursiv: !!g.st.kursiv, farbe: g.st.farbe,
            zeilenhoehe: g.st.zeilenhoehe, davor: 0, danach: 0, ebene: 0, fest: false };
          if (g.st.laufweite) v.laufweite = g.st.laufweite;
          if (g.st.versal) v.versal = 'gross';
          var top = labels[0], eb = top === 'tag:h1' || top === 'cls:ti' ? 1 : top === 'tag:h2' ? 2 : 0;
          if (eb) v.ebene = eb;
          vorlagen[id] = v; karte[g.key] = id;
          if (g.n >= 3) wieder += 1;
        });
        bloecke.forEach(function (b) { b.block.vorlage = karte[b.key]; });
        return { vorlagen: vorlagen, karte: karte, anzahl: sort.length, wiederkehrend: wieder, selten: sort.length - wieder };
      }
    };
  };

  /* ---------- E11: Gliederung nach Teilen ----------
     Eine Seite gehört zu einem Teil, wenn ihr aktiver Reiter im Daumenregister (.thumbs a.on) auf eine Seite mit Opener zeigt,
     oder (ohne Register) wenn sie selbst einen Opener hat oder nach einem Opener steht. Opener-Titel = Ebene 1, Seitentitel im Teil = Ebene 2. */
  T.teilVonSeite = function (pageEl, seitenEl) {
    if (pageEl.querySelector('.opener')) return true;
    var on = pageEl.querySelector('.thumbs a.on[href^="#"]');
    if (on) { var z = pageEl.ownerDocument.getElementById(on.getAttribute('href').slice(1)); return !!(z && z.querySelector && z.querySelector('.opener')); }
    if (pageEl.querySelector('.thumbs')) return false;
    var i = seitenEl.indexOf(pageEl);
    for (var j = i - 1; j >= 0; j--) if (seitenEl[j].querySelector('.opener')) return true;
    return false;
  };
  T.gliederungNachTeilen = function (doc) {
    var V = doc.vorlagen, kopien = {}, n = { opener: 0, teil: 0 };
    doc.seiten.forEach(function (sd) {
      (sd.rahmen || []).forEach(function (r) {
        (r.bloecke || []).forEach(function (b) {
          var gl = b._gl; delete b._gl;
          var v = gl && V[b.vorlage];
          if (!v || +v.ebene !== 1) return;
          if (gl === 'opener') { n.opener += 1; return; }
          var id = v.id + '-im-teil';
          if (!kopien[id]) {
            var k = JSON.parse(JSON.stringify(v)); k.id = id; k.name = v.name + ' (im Teil)'; k.ebene = 2;
            V[id] = kopien[id] = k;
          }
          b.vorlage = id; n.teil += 1;
        });
      });
    });
    return { opener: n.opener, imTeil: n.teil };
  };

  /* ---------- Feldnamen ---------- */
  T.seitenKey = function (id, index, belegt) {
    var k = String(id || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || ('s' + (index + 1));
    var k0 = k, n = 2;
    while (belegt[k]) { k = k0 + '_' + n; n += 1; }
    belegt[k] = 1;
    return k;
  };
  /* Eindeutiger Feldname: <seite>_<kürzel><n>, nur a-z, 0-9, _ (PDF-tauglich); belegt = { name: 1 } über das ganze Dokument */
  T.feldName = function (seitenKey, kuerzel, belegt) {
    var n = 1;
    while (belegt[seitenKey + '_' + kuerzel + n]) n += 1;
    var name = seitenKey + '_' + kuerzel + n;
    belegt[name] = 1;
    return name;
  };
  T.feldZeilen = function (hMm) { return Math.max(2, Math.min(12, Math.floor(hMm / 7 + 0.05))); };
  /* Art des Felds aus Element und Höhe: textarea -> mehrzeilig (ab 10,5 mm Höhe, sonst einzeilig), checkbox -> ankreuz, radio -> auswahl */
  T.feldArt = function (tag, typ, hMm) {
    if (tag === 'textarea') return hMm < 14 ? 'text' : 'mehrzeilig';
    typ = String(typ || 'text').toLowerCase();
    if (typ === 'checkbox') return 'ankreuz';
    if (typ === 'radio') return 'auswahl';
    if (typ === 'text' || typ === 'search' || typ === 'email' || typ === 'tel' || typ === 'url' || typ === 'number') return 'text';
    return null;
  };

  /* ---------- Bericht ---------- */
  T.neuerBericht = function () {
    return {
      seiten: 0,
      rahmen: { gesamt: 0, text: 0, bild: 0, form: 0 },
      flaechen: 0, linien: 0, textrahmen: 0,
      bilder: { rahmen: 0, verschieden: 0, hintergrund: 0 },
      svg: { rahmen: 0, verschieden: 0 },
      felder: { mehrzeilig: 0, text: 0, ankreuz: 0, auswahl: 0, gruppen: 0 },
      formatvorlagen: { anzahl: 0, wiederkehrend: 0, selten: 0 },
      verlaeufe: { gesamt: 0, linear: 0, repeating: 0, radial: 0, conic: 0, streifen: 0 },
      links: { rahmen: 0, ueberlagerung: 0, extern: 0, ohneZiel: 0 },
      gruppen: 0, pseudo: 0, senkrecht: 0, loesungsSeiten: 0,
      schrift: { century: false },
      uebersprungen: {}, vereinfacht: {}, hinweise: [],
      dauerMs: 0
    };
  };
  T.zaehle = function (obj, grund, beispiel) {
    var e = obj[grund] || (obj[grund] = { n: 0, beispiel: '' });
    e.n += 1;
    if (!e.beispiel && beispiel) e.beispiel = String(beispiel).replace(/\s+/g, ' ').slice(0, 60);
  };
  function wort(n, eins, mehr) { return n + ' ' + (n === 1 ? eins : mehr); }
  /* Zeilen für den Berichtsdialog: [{ art: 'ok' | 'hinweis', text }] */
  T.berichtZeilen = function (b) {
    var z = [], r = b.rahmen;
    function ok(t) { z.push({ art: 'ok', text: t }); }
    function hin(t) { z.push({ art: 'hinweis', text: t }); }
    ok(wort(b.seiten, 'Seite', 'Seiten') + ', jede mit freien Rahmen und ohne Hauptrahmen.');
    ok(r.gesamt + ' Rahmen: ' + r.text + ' Textrahmen (davon ' + b.flaechen + ' reine Flächen oder Rahmen), ' + r.bild + ' Bildrahmen, ' + r.form + ' Linien/Formen.');
    ok('Bilder: ' + b.bilder.rahmen + ' Bildrahmen mit ' + b.bilder.verschieden + ' verschiedenen Bildern (davon ' + b.bilder.hintergrund + ' aus CSS-Hintergründen).');
    ok('Symbole und Grafiken (SVG): ' + b.svg.rahmen + ' Rahmen mit ' + b.svg.verschieden + ' verschiedenen Vorlagen.');
    ok('Felder: ' + b.felder.mehrzeilig + ' mehrzeilig, ' + b.felder.text + ' einzeilig, ' + b.felder.ankreuz + ' Ankreuzfelder, ' + b.felder.auswahl + ' Auswahlfelder in ' + b.felder.gruppen + ' Gruppen.');
    ok('Formatvorlagen: ' + b.formatvorlagen.anzahl + ' (' + b.formatvorlagen.wiederkehrend + ' wiederkehrend, ' + b.formatvorlagen.selten + ' selten).');
    ok('Verläufe: ' + b.verlaeufe.gesamt + ' (als Einzelfarbe ' + (b.verlaeufe.gesamt - b.verlaeufe.streifen) + ', in Streifen zerlegt ' + b.verlaeufe.streifen + ').');
    ok('Links: ' + b.links.rahmen + ' Rahmen mit Sprung auf eine Seite, ' + b.links.ueberlagerung + ' davon als unsichtbare Fläche über einem Wort, ' + b.links.extern + ' nach aussen.');
    if (b.links.ohneZiel) hin(wort(b.links.ohneZiel, 'Link', 'Links') + ' ohne Zielseite (Ziel nicht gefunden).');
    ok(b.gruppen + ' Gruppen (Daumenregister, Fussleiste, Kopf je Seite). ' + b.pseudo + ' Pseudo-Elemente (Zähler, Pfeile, Linien, Balken) als echte Elemente übernommen.');
    if (b.loesungsSeiten) ok(wort(b.loesungsSeiten, 'Lösungsseite', 'Lösungsseiten') + ' als «Nur Lehrperson» markiert: Sie fehlen in der Fassung für Lernende (Export, Schau, Ansicht «Lernende»).');
    if (b.senkrecht) ok(wort(b.senkrecht, 'senkrechter Text (Reiter)', 'senkrechte Texte (Reiter)') + ', gedreht und mittig gesetzt.');
    if (!b.schrift.century) hin('Die Century Gothic des Werkzeugs liess sich nicht laden. Die Lage wurde mit einer Ersatzschrift gemessen und kann leicht abweichen.');
    Object.keys(b.vereinfacht).forEach(function (g) { var e = b.vereinfacht[g]; hin('Vereinfacht: ' + g + ' (' + e.n + 'x' + (e.beispiel ? ', z. B. ' + e.beispiel : '') + ').'); });
    Object.keys(b.uebersprungen).forEach(function (g) { var e = b.uebersprungen[g]; hin('Nicht übernommen: ' + g + ' (' + e.n + 'x' + (e.beispiel ? ', z. B. ' + e.beispiel : '') + ').'); });
    (b.hinweise || []).forEach(function (t) { hin(t); });
    return z;
  };
  T.textBericht = function (b) { return T.berichtZeilen(b).map(function (x) { return (x.art === 'hinweis' ? '⚠ ' : '') + x.text; }).join('\n'); };
  F.berichtZeilen = T.berichtZeilen;
  F.textBericht = T.textBericht;

  /* ================================================================ Ab hier: Browser (DOM) ================================================================ */
  var NICHT_SICHTBAR = { script: 1, style: 1, link: 1, meta: 1, head: 1, title: 1, template: 1, noscript: 1, base: 1, iframe: 1, object: 1, embed: 1, frame: 1, frameset: 1, applet: 1, source: 1, track: 1, wbr: 1, datalist: 1, option: 1, optgroup: 1 };
  var ATOME = { img: 1, svg: 1, input: 1, textarea: 1, select: 1, button: 1, canvas: 1, video: 1, audio: 1, picture: 1, progress: 1, meter: 1 };
  var OHNE_PSEUDO = { img: 1, input: 1, textarea: 1, select: 1, br: 1, hr: 1, svg: 1, canvas: 1, video: 1, audio: 1, col: 1, wbr: 1, area: 1, embed: 1 };
  var KOPIERT = ['display', 'position', 'top', 'right', 'bottom', 'left', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
    'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'box-sizing',
    'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
    'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
    'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
    'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'color', 'opacity', 'transform', 'transform-origin', 'z-index',
    'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'text-decoration-line', 'vertical-align',
    'white-space', 'float', 'clear', 'overflow-x', 'overflow-y', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-self', 'justify-self', 'order', 'writing-mode', 'justify-content', 'align-items', 'align-content', 'flex-direction', 'flex-wrap', 'column-gap', 'row-gap', 'text-indent', 'grid-template-columns', 'place-items'];

  function bereinige(htmlText) {
    if (LW.htmlDossier && LW.htmlDossier.bereinige) { var b = LW.htmlDossier.bereinige(htmlText); return { html: b.html, titel: b.titel, seiten: b.seiten, stand: b.stand }; }
    /* Gleichwertiger Notbehelf (35-htmldossier.js fehlt): keine Skripte, keine Ereignisse, nichts von aussen */
    var d = new DOMParser().parseFromString(String(htmlText || ''), 'text/html'), st = { skripte: 0, ereignisse: 0, aussen: 0 };
    Array.prototype.forEach.call(d.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, base, portal, noscript, template, meta[http-equiv], link'), function (x) { if (x.parentNode) x.parentNode.removeChild(x); st.skripte++; });
    Array.prototype.forEach.call(d.querySelectorAll('*'), function (x) {
      Array.prototype.slice.call(x.attributes).forEach(function (a) {
        var n = a.name.toLowerCase(), v = a.value.trim();
        if (/^on/.test(n) || n === 'srcdoc' || n === 'formaction' || n === 'action' || n === 'srcset' || n === 'ping' || n === 'background') { x.removeAttribute(a.name); st.ereignisse++; return; }
        if ((n === 'src' || n === 'poster') && !/^data:/i.test(v)) { x.removeAttribute(a.name); st.aussen++; return; }
        if ((n === 'href' || n === 'xlink:href') && !/^(#|https?:|mailto:|data:image\/)/i.test(v)) { x.removeAttribute(a.name); st.aussen++; return; }
        if (n === 'style' && /url\(\s*(?!['"]?\s*(?:data:|#))/i.test(v)) { x.setAttribute('style', v.replace(/url\(\s*(?!['"]?\s*(?:data:|#))[^)]*\)/gi, 'none')); st.aussen++; }
      });
    });
    Array.prototype.forEach.call(d.querySelectorAll('style'), function (s) {
      s.textContent = s.textContent.replace(/@import[^;]*;?/gi, '').replace(/image-set\([^;}]*\)/gi, 'none').replace(/url\(\s*(?!['"]?\s*(?:data:|#))[^)]*\)/gi, 'none');
    });
    var m = d.createElement('meta'); m.setAttribute('http-equiv', 'Content-Security-Policy');
    m.setAttribute('content', "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; media-src data:");
    d.head.insertBefore(m, d.head.firstChild);
    return { html: '<!DOCTYPE html>\n' + d.documentElement.outerHTML, titel: (d.title || '').trim(), seiten: d.querySelectorAll('section.page').length, stand: st };
  }

  function schriftCss(B) {
    if (!LW.holeDatei || !LW.SCHRIFT_DATEIEN || !LW.SCHRIFT_DATEIEN[SCHRIFT_WEG] || !LW.medien) return Promise.resolve('');
    var d = LW.SCHRIFT_DATEIEN[SCHRIFT_WEG];
    function laden(pfad) { return LW.holeDatei(pfad).then(function (ab) { return LW.medien.b64AusBytes(new Uint8Array(ab)); }); }
    return Promise.all([laden(d.normal), laden(d.fett)]).then(function (b) {
      B.schrift.century = true;
      return '@font-face{font-family:"' + SCHRIFT_WEG + '";src:url(data:font/ttf;base64,' + b[0] + ') format("truetype");font-weight:100 599;font-style:normal}' +
        '@font-face{font-family:"' + SCHRIFT_WEG + '";src:url(data:font/ttf;base64,' + b[1] + ') format("truetype");font-weight:600 900;font-style:normal}';
    }).then(null, function () { return ''; });
  }
  var MESS_CSS = 'html,body{margin:0 !important;zoom:1 !important}.page{margin:0 0 20px 0 !important;box-shadow:none !important}' +
    '[data-lw-pe~="b"][data-lw-pe]::before{content:none !important}[data-lw-pe~="a"][data-lw-pe]::after{content:none !important}' +
    '*,*::before,*::after{animation:none !important;transition:none !important}';

  function rendere(html, fontCss) {
    return new Promise(function (ok, nein) {
      var fr = document.createElement('iframe'), ende = false;
      fr.setAttribute('sandbox', 'allow-same-origin');
      fr.setAttribute('aria-hidden', 'true'); fr.setAttribute('tabindex', '-1'); fr.title = 'Messen';
      fr.style.cssText = 'position:fixed;left:-20000px;top:0;width:1000px;height:1400px;border:0;visibility:hidden;pointer-events:none';
      var zus = '<style id="lw-frei">' + fontCss + MESS_CSS + '</style>';
      var h = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, function () { return zus + '</head>'; }) : zus + html;
      var timer = setTimeout(function () { if (!ende) { ende = true; fr.remove(); nein(new Error('Das Dossier liess sich nicht rechnen (Zeit überschritten).')); } }, 120000);
      fr.addEventListener('load', function () {
        if (ende) return;
        var fd = fr.contentDocument, win = fr.contentWindow;
        if (fd && fd.URL === 'about:blank' && !fd.querySelector('.page')) return;   // leeres Dokument vor dem srcdoc
        if (!fd || !win) { ende = true; clearTimeout(timer); fr.remove(); nein(new Error('Das Dossier liess sich nicht rechnen.')); return; }
        var f = fd.fonts && fd.fonts.load ? Promise.all(['400 12px "Century Gothic"', '700 12px "Century Gothic"'].map(function (s) { return fd.fonts.load(s).catch(function () {}); })) : Promise.resolve();
        f.then(function () { return fd.fonts && fd.fonts.ready; }).then(function () {
          return Promise.all(Array.prototype.map.call(fd.images, function (img) { return img.complete ? null : (img.decode ? img.decode().catch(function () {}) : null); }));
        }).then(function () { ende = true; clearTimeout(timer); ok({ frame: fr, fd: fd, win: win }); }, function (e) { ende = true; clearTimeout(timer); fr.remove(); nein(e); });
      });
      fr.srcdoc = h;   // vor dem Einhängen setzen: sonst meldet das leere about:blank zuerst «load» (gemessen: keine Seiten gefunden)
      document.body.appendChild(fr);
    });
  }
  function warte() { return new Promise(function (ok) { setTimeout(ok, 0); }); }

  /* ---------- Geometrie ---------- */
  function rr(r) { return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; }
  function schnitt(a, b) {
    var r = { left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) };
    return r.right - r.left > 0.01 && r.bottom - r.top > 0.01 ? r : null;
  }
  function zahl(w) { var z = parseFloat(w); return isNaN(z) ? 0 : z; }
  function mmRect(K, r) { return { x: rund((r.left - K.pr.left) * K.f, 2), y: rund((r.top - K.pr.top) * K.f, 2), b: rund((r.right - r.left) * K.f, 2), h: rund((r.bottom - r.top) * K.f, 2) }; }
  function drehungVon(el, K) {
    var grad = 0, e = el;
    while (e && e !== K.pageEl && e.nodeType === 1) {
      var t = K.win.getComputedStyle(e).transform;
      var m = t && t !== 'none' ? /^matrix\(\s*([-\d.e]+)\s*,\s*([-\d.e]+)/.exec(t) : null;
      if (m) grad += Math.atan2(parseFloat(m[2]), parseFloat(m[1])) * 180 / Math.PI;
      e = e.parentNode;
    }
    return rund(grad, 1);
  }
  function kurz(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > (n || 28) ? t.slice(0, (n || 28) - 1) + '…' : t; }
  function etikett(el) {
    var cl = el.classList, i;
    for (i = 0; cl && i < cl.length; i++) if (NAMEN['cls:' + cl[i]]) return 'cls:' + cl[i];
    return 'tag:' + el.tagName.toLowerCase();
  }
  function skip(K, grund, el) { T.zaehle(K.B.uebersprungen, grund, el && el.nodeType === 1 ? '<' + el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '') + '>' : ''); }
  function vereinfacht(K, grund, el) { T.zaehle(K.B.vereinfacht, grund, el && el.nodeType === 1 ? '<' + el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '') + '>' : ''); }

  /* ---------- Rahmen anlegen ---------- */
  function anreichern(ctx, r, name) {
    if (ctx.gruppe) { r.gruppe = ctx.gruppe.id; r.name = ctx.gruppe.name + (name ? ': ' + name : ''); } else if (name) r.name = name;
    if (ctx.link) { r.link = ctx.link; }
    return r;
  }
  function stilBereinigt(st) {
    var o = {}, k;
    for (k in st) if (st[k] != null && st[k] !== false) o[k] = st[k];
    return o;
  }
  function stilDeck(st, ctx, alpha) {
    var d = (alpha == null ? 1 : alpha) * (ctx.op == null ? 1 : ctx.op);
    if (d < 0.995) st.deckkraft = rund(Math.max(0, d), 2);
    return st;
  }
  function textRahmen(K, ctx, g, bloecke, stil, name) {
    var r = LW.neuerRahmen(g.x, g.y, g.b, g.h, bloecke);
    r.stil = stilBereinigt(stil || {});
    if (g.dreh) r.drehung = g.dreh;
    anreichern(ctx, r, name);
    K.out.push(r); K.B.rahmen.text += 1; K.B.rahmen.gesamt += 1;
    if (ctx.link) K.B.links.rahmen += 1;
    return r;
  }
  function leererBlock() { return LW.neuerBlock('standard', ''); }
  function formRahmen(K, ctx, g, form, farbe, breitePt, name, alpha) {
    var r = { id: LW.neueId('r'), typ: 'form', platzhalter: null, rolle: 'frei', bloecke: [], x: g.x, y: g.y, b: g.b, h: g.h,
      form: form, fuellung: null, linie: farbe, linienbreite: breitePt, text: '', textfarbe: '#000000', textgroesse: 12, fett: false };
    if (g.dreh) r.drehung = g.dreh;
    var st = stilDeck({}, ctx, alpha); if (st.deckkraft != null) r.stil = st;
    anreichern(ctx, r, name);
    K.out.push(r); K.B.rahmen.form += 1; K.B.rahmen.gesamt += 1; K.B.linien += 1;
    if (ctx.link) K.B.links.rahmen += 1;
    return r;
  }
  function bildRahmen(K, ctx, g, quelle, opt) {
    var r = { id: LW.neueId('r'), typ: 'bild', platzhalter: null, rolle: 'frei', bloecke: [], x: g.x, y: g.y, b: g.b, h: g.h, medienId: null,
      alt: opt.alt || '', dekorativ: !opt.alt };
    if (opt.einpassen && opt.einpassen !== 'strecken') r.einpassen = opt.einpassen;
    if (opt.bildlage && (opt.bildlage.x !== 0.5 || opt.bildlage.y !== 0.5)) r.bildlage = opt.bildlage;
    if (g.dreh) r.drehung = g.dreh;
    var st = opt.stil || {};
    if (Object.keys(st).length) r.stil = stilBereinigt(st);
    anreichern(ctx, r, opt.name);
    K.out.push(r); K.B.rahmen.bild += 1; K.B.rahmen.gesamt += 1;
    if (ctx.link) K.B.links.rahmen += 1;
    quelle.rahmen = r;
    K.medien.push(quelle);
    return r;
  }

  /* ---------- Dekoration: Füllung, Rand, Radius, Verlauf, Hintergrundbild ---------- */
  function seitenBreite(cs, s) { var w = zahl(cs['border' + s + 'Width']); return /^(none|hidden)$/.test(cs['border' + s + 'Style']) ? 0 : w; }
  function dekoration(el, cs, rect, K) {
    var d = { hat: false, fuell: null, alpha: 1, verlauf: null, segs: null, bild: null, kontur: null, gleich: false, seiten: [], radiusPx: [0, 0, 0, 0], schatten: false, outline: false };
    var b = rect.right - rect.left, h = rect.bottom - rect.top;
    var bg = parseFarbe2(cs.backgroundColor);
    if (bg && bg.a > 0.02) { d.fuell = bg.hex; d.alpha = bg.a; }
    var bi = cs.backgroundImage || 'none';
    if (bi !== 'none') {
      var u = /url\(\s*(["']?)(data:[^"')]+)\1\s*\)/i.exec(bi);
      if (u) d.bild = { src: u[2], groesse: cs.backgroundSize, lage: cs.backgroundPosition, wiederholt: cs.backgroundRepeat };
      var v = T.verlauf(bi);
      if (v) {
        d.verlauf = v;
        d.segs = v.art === 'linear' ? T.harteStreifen(bi.replace(/^.*?(linear-gradient\(.*\)).*$/i, '$1'), b) : null;
        if (!d.segs && v.gewaehlt) { d.fuell = v.gewaehlt.hex; d.alpha = v.gewaehlt.a; }
      }
    }
    var sd = ['Top', 'Right', 'Bottom', 'Left'], i;
    for (i = 0; i < 4; i++) {
      var w = seitenBreite(cs, sd[i]), f = parseFarbe2(cs['border' + sd[i] + 'Color']);
      d.seiten.push({ w: w, farbe: f && f.a > 0.02 ? f.hex : null, a: f ? f.a : 1, art: T.strichart(cs['border' + sd[i] + 'Style']) });
    }
    var s0 = d.seiten[0];
    d.gleich = s0.w > 0.2 && s0.farbe && d.seiten.every(function (s) { return s.w > 0.2 && Math.abs(s.w - s0.w) < 0.05 && s.farbe === s0.farbe && s.art === s0.art; });
    if (d.gleich) d.kontur = { farbe: s0.farbe, breite: rund(s0.w * 0.75, 2), art: s0.art, a: s0.a };
    d.radiusPx = [eckeVon(cs.borderTopLeftRadius, b, h), eckeVon(cs.borderTopRightRadius, b, h), eckeVon(cs.borderBottomRightRadius, b, h), eckeVon(cs.borderBottomLeftRadius, b, h)];
    d.schatten = !!T.schatten(cs.boxShadow); d.schattenText = cs.boxShadow;
    d.outline = !!cs.outlineStyle && cs.outlineStyle !== 'none' && zahl(cs.outlineWidth) > 0;
    var seitenLinien = !d.gleich && d.seiten.some(function (s) { return s.w > 0.2 && s.farbe; });
    d.hat = !!(d.fuell || d.bild || d.kontur || d.segs || seitenLinien);
    d.seitenLinien = seitenLinien;
    return d;
  }
  function parseFarbe2(s) { return T.parseFarbe(s); }
  function eckeVon(w, b, h) { return T.eckePx(w, b, h); }

  /* Umgesetzte Dekoration zählen: Verläufe, Schatten, Umrisse */
  function dekoGezaehlt(el, d, K) {
    if (el.__lwDeko) return; el.__lwDeko = 1;
    if (d.verlauf) {
      K.B.verlaeufe.gesamt += 1; K.B.verlaeufe[d.verlauf.art] += 1;
      if (d.segs) { K.B.verlaeufe.streifen += 1; vereinfacht(K, 'Verlauf mit harten Kanten in farbige Streifen zerlegt', el); }
      else if (d.verlauf.art === 'repeating') vereinfacht(K, 'Linienmuster (repeating-linear-gradient) als Einzelfarbe', el);
      else if (d.verlauf.gewaehlt) vereinfacht(K, 'Verlauf (' + d.verlauf.art + ') als Einzelfarbe', el);
      else vereinfacht(K, 'Verlauf ohne sichtbare Farbe ausgelassen', el);
    }
    if (d.schatten) vereinfacht(K, 'Schatten (box-shadow) als halbtransparente Fläche dahinter angedeutet', el);
    if (d.outline) skip(K, 'Aussenlinie (outline, z. B. gestrichelter Innenrand der Cover-Box)', el);
  }

  function stilVonDeko(d, f, op, dreh) {
    var st = {};
    if (d.fuell && !d.segs) st.fuellung = d.fuell;
    if (d.kontur) st.kontur = { farbe: d.kontur.farbe, breite: d.kontur.breite, art: d.kontur.art };
    var rad = d.radiusPx;
    if (dreh) rad = T.radienDrehen(T.radienDrehen(rad, dreh.total), -dreh.frame);
    var rm = T.radiusMm(rad, f);
    if (rm != null) st.radius = rm;
    return st;
  }

  /* Schatten andeuten: halbtransparente Fläche hinter dem Element, um Versatz und Unschärfe vergrössert */
  function schattenRahmen(K, ctx, rect, s, d) {
    if (!s || s.a <= 0.01) return;
    var e = s.spread + s.blur / 3;
    var rs = { left: rect.left + s.x - e, right: rect.right + s.x + e, top: rect.top + s.y - e, bottom: rect.bottom + s.y + e };
    var cl = schnitt(rs, { left: K.pr.left, top: K.pr.top, right: K.pr.right, bottom: K.pr.top + 297 / K.f });
    if (!cl) return;
    var rad = d.radiusPx.map(function (v) { return v > 0 ? v + e : 0; });
    var st = { fuellung: s.farbe, innen: [0, 0, 0, 0] }, rm = T.radiusMm(rad, K.f);
    if (rm != null) st.radius = rm;
    stilDeck(st, { op: ctx.op }, Math.min(1, s.a * 0.8));
    var c2 = { gruppe: ctx.gruppe, link: null, op: ctx.op };
    textRahmen(K, c2, mmRect(K, cl), [leererBlock()], st, 'Schatten'); K.B.flaechen += 1;
  }
  function flaechenRahmen(K, ctx, el, rect, d, name) {
    var cl = schnitt(rect, ctx.clip);
    if (!cl) { skip(K, 'Fläche ausserhalb des sichtbaren Bereichs', el); return false; }
    var g = mmRect(K, cl), alpha = d.alpha * (d.kontur && !d.fuell ? d.kontur.a : 1);
    if (d.segs) {
      d.segs.forEach(function (s) {
        var w = cl.right - cl.left, rs = { left: cl.left + w * s.von, right: cl.left + w * s.bis, top: cl.top, bottom: cl.bottom }, gs = mmRect(K, rs);
        var st = stilDeck({ fuellung: s.farbe.hex, innen: [0, 0, 0, 0] }, ctx, s.farbe.a);
        var r = textRahmen(K, ctx, gs, [leererBlock()], st, name || 'Fläche'); K.B.flaechen += 1;
      });
      return true;
    }
    if (d.bild) { return bildDeko(K, ctx, el, cl, g, d, name); }
    if (d.fuell || d.kontur) {
      var st2 = stilVonDeko(d, K.f, ctx.op); st2.innen = [0, 0, 0, 0];
      stilDeck(st2, ctx, alpha);
      textRahmen(K, ctx, g, [leererBlock()], st2, name || 'Fläche'); K.B.flaechen += 1;
    }
    return true;
  }
  function bildDeko(K, ctx, el, cl, g, d, name) {
    var gr = String(d.bild.groesse || '').toLowerCase(), ein = gr.indexOf('cover') >= 0 ? 'fuellen' : gr.indexOf('contain') >= 0 ? 'einpassen' : 'fuellen';
    if (gr.indexOf('cover') < 0 && gr.indexOf('contain') < 0) vereinfacht(K, 'Hintergrundbild mit fester Grösse oder Wiederholung als füllendes Bild', el);
    var lage = lageVon(d.bild.lage);
    var st = stilVonDeko({ fuell: null, kontur: d.kontur, radiusPx: radiusVonVorfahr(el, cl, K, d.radiusPx), segs: null }, K.f, ctx.op);
    stilDeck(st, ctx, 1);
    K.B.bilder.hintergrund += 1; K.B.bilder.rahmen += 1;
    bildRahmen(K, ctx, g, { art: 'raster', src: d.bild.src, name: 'dossier-hintergrund' }, { einpassen: ein, bildlage: lage, stil: st, name: name || 'Hintergrundbild', alt: '' });
    return true;
  }
  /* Ein Hintergrundbild ohne eigenen Radius erbt die abgerundeten Ecken des Elternelements mit overflow:hidden, wenn es dieses ausfüllt */
  function radiusVonVorfahr(el, cl, K, eigen) {
    if (eigen.some(function (v) { return v > 0; })) return eigen;
    var p = el.parentNode, n = 0;
    while (p && p !== K.pageEl && p.nodeType === 1 && n < 4) {
      var pcs = K.win.getComputedStyle(p);
      if (pcs.overflowX !== 'visible') {
        var pr = p.getBoundingClientRect();
        if (Math.abs(pr.left - cl.left) < 1.5 && Math.abs(pr.right - cl.right) < 1.5 && Math.abs(pr.top - cl.top) < 1.5 && Math.abs(pr.bottom - cl.bottom) < 1.5) {
          var b = pr.width, h = pr.height;
          return [eckeVon(pcs.borderTopLeftRadius, b, h), eckeVon(pcs.borderTopRightRadius, b, h), eckeVon(pcs.borderBottomRightRadius, b, h), eckeVon(pcs.borderBottomLeftRadius, b, h)];
        }
      }
      p = p.parentNode; n += 1;
    }
    return eigen;
  }
  function lageVon(pos) {
    var m = /^\s*([\d.]+)%\s+([\d.]+)%/.exec(String(pos || ''));
    if (m) return { x: Math.max(0, Math.min(1, parseFloat(m[1]) / 100)), y: Math.max(0, Math.min(1, parseFloat(m[2]) / 100)) };
    return { x: 0.5, y: 0.5 };
  }
  /* Einzelne Seitenlinien (nur oben, nur links …) als Linien-Formen */
  function seitenLinienRahmen(K, ctx, el, rect, d) {
    var cl = schnitt(rect, ctx.clip); if (!cl) return;
    var namen = ['oben', 'rechts', 'unten', 'links'];
    d.seiten.forEach(function (s, i) {
      if (s.w <= 0.2 || !s.farbe) return;
      if (s.art === 'gestrichelt' || s.art === 'gepunktet') vereinfacht(K, 'Gestrichelte oder gepunktete Seitenlinie als durchgezogene Linie', el);
      var bw = s.w * K.f, g, cx, cy;
      if (i === 0 || i === 2) {
        g = { x: rund((cl.left - K.pr.left) * K.f, 2), y: rund(((i === 0 ? cl.top : cl.bottom - s.w) - K.pr.top) * K.f, 2), b: rund((cl.right - cl.left) * K.f, 2), h: rund(bw, 2) };
      } else {
        var len = (cl.bottom - cl.top) * K.f;
        cx = ((i === 3 ? cl.left + s.w / 2 : cl.right - s.w / 2) - K.pr.left) * K.f; cy = ((cl.top + cl.bottom) / 2 - K.pr.top) * K.f;
        g = { x: rund(cx - len / 2, 2), y: rund(cy - bw / 2, 2), b: rund(len, 2), h: rund(bw, 2), dreh: 90 };
      }
      formRahmen(K, ctx, g, 'linie', s.farbe, rund(s.w * 0.75, 2), 'Linie ' + namen[i], s.a);
    });
  }

  /* ---------- Inline-HTML eines Textstücks ---------- */
  function stilVonText(cs) {
    var fs = zahl(cs.fontSize);
    return { schrift: T.familie(cs.fontFamily), groesse: T.pt(fs), fett: T.gewicht(cs.fontWeight) >= 600, kursiv: /italic|oblique/.test(cs.fontStyle),
      farbe: (T.parseFarbe(cs.color) || { hex: '#000000' }).hex, zeilenhoehe: T.zeilenhoehe(zahl(cs.lineHeight), fs), laufweite: T.laufweitePt(zahl(cs.letterSpacing)),
      versal: cs.textTransform === 'uppercase' };
  }
  function baueHtml(knoten, ccs, K) {
    var toks = [], anker = [], basis = stilVonText(ccs), pre = /^pre/.test(ccs.whiteSpace);
    function fmt(c, z) {
      var t = [];
      var fam = T.familie(c.fontFamily), gr = T.pt(zahl(c.fontSize)), col = (T.parseFarbe(c.color) || { hex: z.farbe }).hex;
      var anders = false;
      if (fam !== z.schrift) { t.push('font-family:"' + fam + '",sans-serif'); anders = true; }
      if (Math.abs(gr - z.groesse) > 0.25) { t.push('font-size:' + gr + 'pt'); anders = true; }
      if (col !== z.farbe) { t.push('color:' + col); anders = true; }
      return anders ? '<span data-fmt="1" style="' + t.join(';') + '">' : '';
    }
    function lauf(n, z) {
      if (n.nodeType === 3) {
        var s = n.nodeValue;
        if (!pre) s = s.replace(/[ \t\n\r\f]+/g, ' ');
        if (z.versal && !basis.versal) s = s.toUpperCase();
        toks.push({ t: s });
        return;
      }
      if (n.nodeType !== 1) return;
      var tag = n.tagName.toLowerCase();
      if (tag === 'br') { toks.push({ h: '<br>' }); return; }
      var c = K.win.getComputedStyle(n);
      if (c.display === 'none') return;
      var neu = { fett: z.fett, kursiv: z.kursiv, farbe: z.farbe, groesse: z.groesse, schrift: z.schrift, versal: c.textTransform === 'uppercase', unter: z.unter };
      var auf = '', zu = '', w = T.gewicht(c.fontWeight) >= 600, it = /italic|oblique/.test(c.fontStyle);
      var ul = /underline/.test(c.textDecorationLine || '');
      if (w && !z.fett) { auf += '<b>'; zu = '</b>' + zu; } neu.fett = w;
      if (it && !z.kursiv) { auf += '<i>'; zu = '</i>' + zu; } neu.kursiv = it;
      if (ul && !z.unter) { auf += '<u>'; zu = '</u>' + zu; } neu.unter = ul;
      var va = c.verticalAlign;
      if (tag === 'sub' || va === 'sub') { auf += '<sub>'; zu = '</sub>' + zu; }
      else if (tag === 'sup' || va === 'super') { auf += '<sup>'; zu = '</sup>' + zu; }
      else {
        var f = fmt(c, z);
        if (f) { auf += f; zu = '</span>' + zu; neu.farbe = (T.parseFarbe(c.color) || { hex: z.farbe }).hex; neu.groesse = T.pt(zahl(c.fontSize)); neu.schrift = T.familie(c.fontFamily); }
      }
      if (tag === 'a' && n.getAttribute('href')) anker.push(n);
      if (auf) toks.push({ h: auf });
      var k;
      for (k = n.firstChild; k; k = k.nextSibling) lauf(k, neu);
      if (zu) toks.push({ h: zu });
    }
    var z0 = { fett: basis.fett, kursiv: basis.kursiv, farbe: basis.farbe, groesse: basis.groesse, schrift: basis.schrift, versal: basis.versal, unter: /underline/.test(ccs.textDecorationLine || '') };
    knoten.forEach(function (n) { lauf(n, z0); });
    // Leerraum wie im Browser zusammenfassen; am Anfang und Ende wegschneiden
    var i, davor = true, html = '', text = '';
    for (i = 0; i < toks.length; i++) {
      var tk = toks[i];
      if (tk.t != null) {
        var s = tk.t;
        if (!pre && davor) s = s.replace(/^ +/, '');
        if (!pre && s.length && s.charAt(s.length - 1) === ' ') davor = true; else if (s.length) davor = false;
        if (s) { html += T.esc(s); text += s; }
      } else { html += tk.h; if (tk.h === '<br>') davor = true; }
    }
    if (!pre) { html = html.replace(/ +(<\/?(?:b|i|u|sub|sup|span)[^>]*>)*$/, function (m) { return m.replace(/^ +/, ''); }); html = html.replace(/(<br>) +/g, '$1'); text = text.replace(/ +$/, ''); }
    var sichtbar = text.replace(/[​­ ]/g, '').length > 0;
    return { html: html, text: text, anker: anker, leer: !sichtbar };
  }

  /* ---------- Textstück -> Textrahmen ---------- */
  function zeilenAus(liste) {
    var rs = [], i, zeilen = [];
    for (i = 0; i < liste.length; i++) if (liste[i].width > 0.3 && liste[i].height > 0.3) rs.push(liste[i]);
    rs.sort(function (a, b) { return a.top - b.top || a.left - b.left; });
    rs.forEach(function (r) {
      var cy = (r.top + r.bottom) / 2, z = null, j;
      for (j = 0; j < zeilen.length; j++) if (cy > zeilen[j].t && cy < zeilen[j].b) { z = zeilen[j]; break; }
      if (z) { z.l = Math.min(z.l, r.left); z.r = Math.max(z.r, r.right); z.t = Math.min(z.t, r.top); z.b = Math.max(z.b, r.bottom); }
      else zeilen.push({ l: r.left, r: r.right, t: r.top, b: r.bottom });
    });
    return zeilen;
  }
  function lineHeightPx(cs) { var lh = zahl(cs.lineHeight), fs = zahl(cs.fontSize); return cs.lineHeight === 'normal' || !lh ? fs * 1.2 : lh; }

  function textLauf(knoten, cont, ccs, K, ctx, merge) {
    var h = baueHtml(knoten, ccs, K);
    if (h.leer) return false;
    var rg = K.fd.createRange(), name = kurz(h.text, 28);
    try { rg.setStartBefore(knoten[0]); rg.setEndAfter(knoten[knoten.length - 1]); } catch (e) { return false; }
    var zeilen = zeilenAus(rg.getClientRects());
    var senkrecht = /^vertical/.test(ccs.writingMode || '');
    var cr = cont.getBoundingClientRect();
    if (!zeilen.length && !senkrecht) { skip(K, 'Text ohne gemessene Zeile (nicht sichtbar)', cont); return false; }
    var block = LW.neuerBlock('standard', LW.saeubern ? LW.saeubern(h.html) : h.html);
    var aus = T.ausrichtung(ccs.textAlign);
    if (!aus && /flex|grid/.test(ccs.display)) { var jc = ccs.justifyContent; aus = jc === 'center' ? 'mitte' : (jc === 'flex-end' || jc === 'end' || jc === 'right') ? 'rechts' : null; }
    if (aus) block.ausrichtung = aus;
    K.sammler.reg(block, stilVonText(ccs), etikett(cont));
    if (K.teil) block._gl = cont.closest && cont.closest('.opener') ? 'opener' : 'teil';   // E11: Gliederung nach Teilen (aufgelöst in T.gliederungNachTeilen)
    var drehTotal = drehungVon(cont, K), g, stil = { innen: [0, 0, 0, 0] }, dreh = 0;
    var lh = lineHeightPx(ccs);

    if (senkrecht || Math.abs(drehTotal) > 0.5) {
      // Gedrehte oder senkrechte Textstücke: Lage aus der ungedrehten Layout-Grösse, Mitte aus dem sichtbaren Rechteck
      var lw = cont.offsetWidth || cr.width, lhh = cont.offsetHeight || cr.height;
      var cx = (cr.left + cr.right) / 2, cy = (cr.top + cr.bottom) / 2, fb = senkrecht ? lhh : lw, fh = senkrecht ? lw : lhh;
      dreh = T.normGrad(drehTotal + (senkrecht ? 90 : 0));
      g = { x: rund((cx - fb / 2 - K.pr.left) * K.f, 2), y: rund((cy - fh / 2 - K.pr.top) * K.f, 2), b: rund(fb * K.f, 2), h: rund(fh * K.f, 2), dreh: dreh || undefined };
      if (senkrecht) { block.ausrichtung = 'mitte'; stil.vertikal = 'mitte'; K.B.senkrecht += 1; }
      if (merge) {
        var d0 = merge.d;
        erweitere(stil, stilVonDeko(d0, K.f, ctx.op, { total: drehTotal, frame: dreh }));
        if (d0.fuell) stil.fuellung = d0.fuell;
        stil.innen = [0, 0, 0, 0];
      }
      stilDeck(stil, ctx, merge ? merge.d.alpha : 1);
      textRahmen(K, ctx, g, [block], stil, name);
      // Fläche ist mit dem gedrehten Rahmen übernommen: sonst legt besuche() sie nochmals ungedreht ÜBER den Text (Daumenregister ohne Schrift)
      if (merge) { merge.erledigt = true; K.B.merged = (K.B.merged || 0) + 1; }
      return true;
    }

    var einzeilig = zeilen.length === 1, L0 = zeilen[0], Lz = zeilen[zeilen.length - 1];
    var h0 = L0.b - L0.t, hz = Lz.b - Lz.t, oben = L0.t - (lh - h0) / 2, unten = Lz.b + (lh - hz) / 2;
    var ccsPad = { t: zahl(ccs.paddingTop), r: zahl(ccs.paddingRight), b: zahl(ccs.paddingBottom), l: zahl(ccs.paddingLeft) };
    var bw = { t: zahl(ccs.borderTopWidth), r: zahl(ccs.borderRightWidth), b: zahl(ccs.borderBottomWidth), l: zahl(ccs.borderLeftWidth) };
    if (merge) {
      var box = schnitt(rr(cr), ctx.clip);
      if (!box) { skip(K, 'Text ausserhalb des sichtbaren Bereichs', cont); return false; }
      g = mmRect(K, box);
      var d1 = merge.d, px = function (v) { return rund(v * K.f, 2); };
      var zus = RAND_IN_INNEN ? bw : { t: 0, r: 0, b: 0, l: 0 };
      var innen = [px(ccsPad.t + zus.t), px(ccsPad.r + zus.r), px(ccsPad.b + zus.b), px(ccsPad.l + zus.l)];
      // etwas Luft für die Zeilenumbrüche, wenn der Rahmen sonst genau so breit wie der Text ist
      if (einzeilig) { if (innen[1] > 1.4) innen[1] = rund(innen[1] - 0.5, 2); if (innen[3] > 1.4) innen[3] = rund(innen[3] - 0.5, 2); }
      var gapT = oben - (cr.top + bw.t + ccsPad.t), gapB = (cr.bottom - bw.b - ccsPad.b) - unten;
      if (gapT > 1.5 && gapB > 1.5 && Math.abs(gapT - gapB) < Math.max(2, 0.3 * Math.min(gapT, gapB))) stil.vertikal = 'mitte';
      else if (gapT > 1.5 && gapB < 1.5) stil.vertikal = 'unten';
      stil.innen = innen;
      erweitere(stil, stilVonDeko(d1, K.f, ctx.op));
      stil.innen = innen;
      stilDeck(stil, ctx, d1.alpha);
      textRahmen(K, ctx, g, [block], stil, name);
      merge.erledigt = true;
      K.B.merged = (K.B.merged || 0) + 1;
    } else {
      var x0, w0, slack = Math.max(1.5 / K.f, 0.04 * (L0.r - L0.l));
      if (einzeilig || cr.width < 1) {
        var l = Math.min.apply(null, zeilen.map(function (z) { return z.l; })), r = Math.max.apply(null, zeilen.map(function (z) { return z.r; }));
        if (aus === 'mitte') { x0 = l - slack / 2; w0 = r - l + slack; } else if (aus === 'rechts') { x0 = l - slack; w0 = r - l + slack; } else { x0 = l; w0 = r - l + slack; }
      } else {
        x0 = cr.left + bw.l + ccsPad.l;
        var ein = L0.l - x0, fsPx = zahl(ccs.fontSize);
        if (ein > 2 && fsPx > 0 && (!aus || aus === 'block')) {   // erste Zeile steht rechts von einer Nummer-Pille: mit Geviertstrichen einrücken
          var em = Math.round(ein / fsPx * 2) / 2, pre = new Array(Math.floor(em) + 1).join('\u2003') + (em % 1 ? '\u2002' : '');
          block.html = pre + block.html;
        }
        w0 = cr.width - bw.l - bw.r - ccsPad.l - ccsPad.r + 1 / K.f;
      }
      var rect = { left: x0, right: x0 + w0, top: oben, bottom: unten };
      var teil = schnitt(rect, ctx.clip);
      if (!teil) { skip(K, 'Text ausserhalb des sichtbaren Bereichs', cont); return false; }
      if (rect.bottom > ctx.clip.bottom + 2 || rect.right > ctx.clip.right + 2) vereinfacht(K, 'Text ragt über den sichtbaren Rand (bleibt vollständig erhalten)', cont);
      g = mmRect(K, rect);
      stilDeck(stil, ctx, 1);
      textRahmen(K, ctx, g, [block], stil, name);
    }
    // Links im Text: unsichtbare Fläche über dem Wort, da der Sprung am Rahmen hängt
    h.anker.forEach(function (a) {
      var z = linkZiel(a.getAttribute('href'), K);
      if (!z) return;
      var rl = a.getClientRects(), r0 = rl.length ? rl[0] : null;
      if (!r0 || r0.width < 1) return;
      var gg = mmRect(K, rr(r0)), ov = LW.neuerRahmen(gg.x, gg.y, gg.b, gg.h, [leererBlock()]);
      ov.stil = { innen: [0, 0, 0, 0] }; ov.link = z; ov.name = 'Link: ' + kurz(a.textContent, 20);
      if (ctx.gruppe) ov.gruppe = ctx.gruppe.id;
      K.out.push(ov); K.B.rahmen.text += 1; K.B.rahmen.gesamt += 1; K.B.links.rahmen += 1; K.B.links.ueberlagerung += 1;
    });
    return true;
  }

  /* ---------- Links ---------- */
  function linkZiel(href, K) {
    href = String(href || '').trim();
    if (!href) return null;
    if (/^(https?:|mailto:)/i.test(href)) { K.B.links.extern += 1; return href; }
    if (href.charAt(0) !== '#') return null;
    var id = href.slice(1), s = K.idZuSeite[id];
    if (s === undefined) {
      var z = id ? K.fd.getElementById(id) : null, p = z && z.closest ? z.closest('.page') : null, idx = p ? K.seitenEl.indexOf(p) : -1;
      s = idx >= 0 ? K.seitenIds[idx] : null; K.idZuSeite[id] = s;
    }
    if (!s) { K.B.links.ohneZiel += 1; return null; }
    return '@' + s;
  }

  /* ---------- Felder ---------- */
  function feldRahmen(K, ctx, el, cs, rect) {
    var tag = el.tagName.toLowerCase(), typ = el.getAttribute('type');
    var cl = schnitt(rect, ctx.clip);
    if (!cl) { skip(K, 'Feld ausserhalb des sichtbaren Bereichs', el); return; }
    var cell = el.closest ? el.closest('td,th') : null;
    if (cell) {   // Feld in einer Tabellenzelle: in die Zelle einpassen (Rand und etwas Innenabstand)
      var zr = cell.getBoundingClientRect(), ins = 0.6 / K.f;
      rect = { left: Math.max(rect.left, zr.left + ins), top: Math.max(rect.top, zr.top + ins), right: Math.min(rect.right, zr.right - ins), bottom: Math.min(rect.bottom, zr.bottom - ins) };
      if (rect.right - rect.left < 1 || rect.bottom - rect.top < 1) { skip(K, 'Feld in zu kleiner Tabellenzelle', el); return; }
    }
    var g = mmRect(K, rect);
    var art = T.feldArt(tag, typ, g.h);
    if (!art) { skip(K, 'Eingabeelement vom Typ «' + (typ || tag) + '» (nur Text, Ankreuzen und Auswahl werden Felder)', el); return; }
    var block = { id: LW.neueId('b'), typ: 'feld', art: art, name: '', beschriftung: '', zeilen: art === 'mehrzeilig' ? T.feldZeilen(g.h) : 1, pflicht: false };
    var kuerzel = art === 'ankreuz' ? 'cb' : art === 'auswahl' ? 'rb' : 'tf';
    block.name = T.feldName(K.key, kuerzel, K.namen);
    if (art === 'auswahl') {
      var gn = T.slug(el.getAttribute('name') || '') || 'gruppe', gk = K.key + '_' + gn.replace(/-/g, '_');
      if (!K.radioGruppen[gk]) { K.radioGruppen[gk] = 0; K.B.felder.gruppen += 1; }
      K.radioGruppen[gk] += 1;
      block.gruppe = gk;
      block.wert = T.slug(el.getAttribute('value') || '').replace(/-/g, '_') || ('w' + K.radioGruppen[gk]);
    }
    K.B.felder[art] += 1;
    var d = dekoration(el, cs, rect, K);
    dekoGezaehlt(el, d, K);
    var st = stilVonDeko(d, K.f, ctx.op); st.innen = [0, 0, 0, 0];
    stilDeck(st, ctx, d.fuell ? d.alpha : 1);
    var r = textRahmen(K, ctx, g, [block], st, (art === 'mehrzeilig' ? 'Textfeld' : art === 'text' ? 'Eingabezeile' : art === 'ankreuz' ? 'Ankreuzfeld' : 'Auswahlfeld'));
    var al = el.getAttribute('aria-label'); if (al) r.alt = al;
    // Beschriftungen, die sich mit dem Feld überdecken, liegen darüber: Feld unter sie schieben (bis zur ersten Fläche oder zum Bild darunter)
    var ix = K.out.length - 1, ziel = ix, j, neuOben = r.y;
    for (j = ix - 1; j >= 0; j--) {
      var f = K.out[j];
      if (f.x >= r.x + r.b || f.x + f.b <= r.x || f.y >= r.y + r.h || f.y + f.h <= r.y) continue;
      var textig = f.typ === 'text' && !f.link && f.bloecke.some(function (b) { return b.typ === 'absatz' && b.html; });
      if (textig) {
        ziel = j;
        if (f.y + f.h < r.y + r.h * 0.6 && f.y + f.h > neuOben) neuOben = f.y + f.h;   // Beschriftung (Legende) am oberen Rand: Feld beginnt darunter
      } else break;
    }
    if (neuOben > r.y + 0.05 && r.h - (neuOben - r.y) >= 4) {
      r.h = rund(r.h - (neuOben - r.y), 2); r.y = rund(neuOben, 2);
      if (art === 'mehrzeilig') block.zeilen = T.feldZeilen(r.h);
      vereinfacht(K, 'Feld oben gekürzt, weil eine Beschriftung seinen oberen Rand überdeckt', el);
    }
    if (ziel !== ix) { K.out.splice(ix, 1); K.out.splice(ziel, 0, r); }
  }

  /* ---------- Bilder und SVG ---------- */
  function dekoFuerAtom(K, ctx, el, cs, rect) {
    var d = dekoration(el, cs, rect, K);
    dekoGezaehlt(el, d, K);
    var st = {};
    if (d.hat) { st = stilVonDeko(d, K.f, ctx.op); stilDeck(st, ctx, d.fuell ? d.alpha : 1); }
    else stilDeck(st, ctx, 1);
    return st;
  }
  function bildAtom(K, ctx, el, cs, rect) {
    var cl = schnitt(rect, ctx.clip);
    if (!cl) { skip(K, 'Bild ausserhalb des sichtbaren Bereichs', el); return; }
    var src = el.getAttribute('src') || '';
    if (!/^data:image\//i.test(src)) { skip(K, 'Bild ohne eingebettete Daten', el); return; }
    var g = mmRect(K, rect), fit = cs.objectFit, ein = fit === 'cover' ? 'fuellen' : (fit === 'contain' || fit === 'scale-down') ? 'einpassen' : 'strecken';
    var st = dekoFuerAtom(K, ctx, el, cs, rect);
    if (rect.left < ctx.clip.left - 1 || rect.right > ctx.clip.right + 1 || rect.top < ctx.clip.top - 1 || rect.bottom > ctx.clip.bottom + 1) vereinfacht(K, 'Bild ragt über den sichtbaren Rand (nicht beschnitten)', el);
    var svg = /^data:image\/svg\+xml/i.test(src);
    if (svg) { K.B.svg.rahmen += 1; } else K.B.bilder.rahmen += 1;
    bildRahmen(K, ctx, g, { art: svg ? 'svgdaten' : 'raster', src: src, name: el.getAttribute('alt') || 'bild', farbe: (T.parseFarbe(cs.color) || { hex: '#000000' }).hex }, { einpassen: ein, bildlage: lageVon(cs.objectPosition), stil: st, alt: el.getAttribute('alt') || '', name: svg ? 'Symbol' : 'Bild' });
  }
  function svgText(el, cs, rect, K) {
    var farbe = (T.parseFarbe(cs.color) || { hex: '#000000' }).hex, cl = el.cloneNode(true), orig = el.querySelectorAll('*'), kl = cl.querySelectorAll('*'), i;
    cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    cl.setAttribute('width', String(rund(rect.right - rect.left, 2))); cl.setAttribute('height', String(rund(rect.bottom - rect.top, 2)));
    cl.removeAttribute('class'); cl.removeAttribute('style');
    function stile(o, k) {
      var c = K.win.getComputedStyle(o), t = [];
      t.push('fill:' + c.fill, 'stroke:' + c.stroke, 'stroke-width:' + c.strokeWidth);
      if (c.opacity !== '1') t.push('opacity:' + c.opacity);
      if (c.strokeLinecap && c.strokeLinecap !== 'butt') t.push('stroke-linecap:' + c.strokeLinecap);
      if (c.strokeLinejoin && c.strokeLinejoin !== 'miter') t.push('stroke-linejoin:' + c.strokeLinejoin);
      if (c.strokeDasharray && c.strokeDasharray !== 'none') t.push('stroke-dasharray:' + c.strokeDasharray);
      if (k.tagName.toLowerCase() === 'text' || k.tagName.toLowerCase() === 'tspan') {
        t.push('font-family:' + c.fontFamily, 'font-size:' + c.fontSize, 'font-weight:' + c.fontWeight, 'text-anchor:' + c.textAnchor);
      }
      ['markerStart', 'markerMid', 'markerEnd'].forEach(function (p) { if (c[p] && c[p] !== 'none') t.push(p.replace(/[A-Z]/g, function (m) { return '-' + m.toLowerCase(); }) + ':' + c[p]); });
      k.setAttribute('style', t.join(';'));
    }
    stile(el, cl);
    for (i = 0; i < orig.length && i < kl.length; i++) stile(orig[i], kl[i]);
    return T.svgMitFarbe(new XMLSerializer().serializeToString(cl), farbe);
  }
  function svgAtom(K, ctx, el, cs, rect) {
    var cl = schnitt(rect, ctx.clip);
    if (!cl) { skip(K, 'Grafik ausserhalb des sichtbaren Bereichs', el); return; }
    if (rect.right - rect.left < 0.5 || rect.bottom - rect.top < 0.5) { skip(K, 'Grafik ohne Grösse', el); return; }
    var g = mmRect(K, rect), text;
    try { text = svgText(el, cs, rect, K); } catch (e) { skip(K, 'Grafik liess sich nicht umwandeln', el); return; }
    K.B.svg.rahmen += 1;
    var alt = el.getAttribute('aria-label') || '';
    bildRahmen(K, ctx, g, { art: 'svg', text: text, breite: rect.right - rect.left, hoehe: rect.bottom - rect.top, name: 'svg' }, { einpassen: 'strecken', stil: stilDeck({}, ctx, 1), alt: alt, name: alt ? kurz(alt, 24) : 'Symbol' });
  }

  /* ---------- Pseudo-Elemente: in echte Elemente umsetzen, damit sie gemessen werden ---------- */
  function zaehlerWert(el, name, K) {
    var p = el.parentNode, s, n = 0, start = 0, pc = p && p.nodeType === 1 ? K.win.getComputedStyle(p).counterReset : '';
    var m = new RegExp('(?:^|\\s)' + name.replace(/[^a-zA-Z0-9_-]/g, '') + '(?:\\s+(-?\\d+))?').exec(pc || '');
    if (m) start = m[1] != null ? parseInt(m[1], 10) : 0;
    for (s = p ? p.firstElementChild : null; s; s = s.nextElementSibling) {
      var ci = K.win.getComputedStyle(s).counterIncrement || '', mi = new RegExp('(?:^|\\s)' + name.replace(/[^a-zA-Z0-9_-]/g, '') + '(?:\\s+(-?\\d+))?').exec(ci);
      if (mi) n += mi[1] != null ? parseInt(mi[1], 10) : 1;
      if (s === el) break;
    }
    return start + n;
  }
  function pseudosEinsetzen(pageEl, K) {
    var alle = [pageEl].concat(Array.prototype.slice.call(pageEl.querySelectorAll('*')));
    alle.forEach(function (el) {
      var tag = el.tagName.toLowerCase();
      if (OHNE_PSEUDO[tag] || el.namespaceURI === 'http://www.w3.org/2000/svg') return;
      ['before', 'after'].forEach(function (wo) {
        var pcs = K.win.getComputedStyle(el, '::' + wo), content = pcs.content;
        if (!content || content === 'none' || content === 'normal' || pcs.display === 'none') return;
        var inh = T.inhaltText(content, function (nm) { return zaehlerWert(el, nm, K); }, function (a) { return el.getAttribute(a); });
        if (!inh.ok) { skip(K, 'Pseudo-Element mit Bild oder Anführungszeichen im Inhalt', el); return; }
        var sp = K.fd.createElement('span');
        sp.setAttribute('data-lw-pseudo', wo);
        KOPIERT.forEach(function (p) { try { sp.style.setProperty(p, pcs.getPropertyValue(p)); } catch (e) { /* Eigenschaft unbekannt */ } });
        if (pcs.display === 'inline') { sp.style.removeProperty('width'); sp.style.removeProperty('height'); }
        sp.textContent = inh.text;
        el.setAttribute('data-lw-pe', (el.getAttribute('data-lw-pe') || '') + (wo === 'before' ? ' b' : ' a'));
        if (wo === 'before') el.insertBefore(sp, el.firstChild); else el.appendChild(sp);
        K.B.pseudo += 1;
      });
    });
  }

  /* ---------- Baum durchlaufen ---------- */
  function reinerText(n, cs, K) {
    if (cs.display !== 'inline' || cs.position !== 'static' || cs.cssFloat !== 'none') return false;
    var d = dekoration(n, cs, n.getBoundingClientRect(), K);
    if (d.hat || d.seitenLinien) {
      if (n.getClientRects().length > 1) {
        if (!n.__lwMehr) { n.__lwMehr = 1; vereinfacht(K, 'Hintergrund oder Rand eines umbrochenen Textstücks nicht übernommen', n); }
      } else return false;
    }
    var c;
    for (c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== 1) continue;
      var t = c.tagName.toLowerCase();
      if (t === 'br') continue;
      if (ATOME[t]) return false;
      var c2 = K.win.getComputedStyle(c);
      if (c2.display === 'none') continue;
      if (!reinerText(c, c2, K)) return false;
    }
    return true;
  }
  function klassiere(el, K) {
    var items = [], n, i = 0;
    for (n = el.firstChild; n; n = n.nextSibling, i++) {
      if (n.nodeType === 3) { items.push({ n: n, art: /[^ \t\n\r\f]/.test(n.nodeValue) ? 'text' : 'ws', schicht: 0, z: 0, i: i }); continue; }
      if (n.nodeType !== 1) continue;
      var tag = n.tagName.toLowerCase();
      if (NICHT_SICHTBAR[tag]) { skip(K, 'Element ohne Darstellung (' + tag + ')', n); continue; }
      var cs = K.win.getComputedStyle(n);
      if (cs.display === 'none') { skip(K, 'ausgeblendet (display:none)', n); continue; }
      var pos = cs.position, abs = pos === 'absolute' || pos === 'fixed', art;
      if (tag === 'br') art = 'br';
      else if (ATOME[tag]) art = 'atom';
      else if (abs || cs.display !== 'inline' || cs.cssFloat !== 'none') art = 'block';
      else art = reinerText(n, cs, K) ? 'inline' : 'block';
      var z = parseInt(cs.zIndex, 10); if (isNaN(z)) z = 0;
      var schicht = z < 0 ? -1 : z > 0 ? 2 : ((pos !== 'static' || parseFloat(cs.opacity) < 1 || (cs.transform && cs.transform !== 'none')) && art !== 'inline' && art !== 'br' ? 1 : 0);
      items.push({ n: n, art: art, schicht: schicht, z: z, i: i, abs: abs });
    }
    items.sort(function (a, b) { return a.schicht - b.schicht || (a.schicht === 2 ? a.z - b.z : 0) || a.i - b.i; });
    return items;
  }
  function gruppeFuer(el, K) {
    var cl = el.classList;
    if (!cl) return null;
    var art = cl.contains('thumbs') ? ['thumbs', 'Daumenregister'] : cl.contains('faden2') ? ['fuss', 'Fussleiste'] : cl.contains('kopf') ? ['kopf', 'Kopf'] : null;
    if (!art) return null;
    K.B.gruppen += 1;
    return { id: 'g_' + K.key + '_' + art[0], name: art[1] };
  }

  function besuche(el, K, ctx) {
    var tag = el.tagName.toLowerCase();
    var cs = K.win.getComputedStyle(el);
    var op = (ctx.op == null ? 1 : ctx.op) * (parseFloat(cs.opacity));
    if (isNaN(op)) op = ctx.op;
    if (op <= 0.005) { skip(K, 'unsichtbar (Deckkraft 0)', el); return; }
    var c2 = { clip: ctx.clip, gruppe: ctx.gruppe, link: ctx.link, op: op };
    var g = gruppeFuer(el, K); if (g) c2.gruppe = g;
    if (tag === 'a' && el.getAttribute('href')) { var lz = linkZiel(el.getAttribute('href'), K); if (lz) c2.link = lz; }
    var rect = rr(el.getBoundingClientRect());
    var sichtbar = cs.visibility === 'visible';
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
      var pad = { left: rect.left + zahl(cs.borderLeftWidth), top: rect.top + zahl(cs.borderTopWidth), right: rect.right - zahl(cs.borderRightWidth), bottom: rect.bottom - zahl(cs.borderBottomWidth) };
      var cl = schnitt(pad, c2.clip);
      if (!cl) { skip(K, 'abgeschnittener Bereich (overflow) ohne sichtbaren Teil', el); return; }
      c2.clip = cl;
    }
    if (tag === 'svg') { if (sichtbar) svgAtom(K, c2, el, cs, rect); return; }
    if (tag === 'img') { if (sichtbar) bildAtom(K, c2, el, cs, rect); return; }
    if (tag === 'input' || tag === 'textarea') { if (sichtbar) feldRahmen(K, c2, el, cs, rect); return; }
    if (tag === 'select' || tag === 'canvas' || tag === 'video' || tag === 'audio' || tag === 'picture' || tag === 'progress' || tag === 'meter') { skip(K, 'Element «' + tag + '» wird nicht unterstützt', el); return; }
    if (rect.right - rect.left <= 0 && rect.bottom - rect.top <= 0 && cs.display !== 'contents' && !el.firstChild) { skip(K, 'Element ohne Fläche', el); return; }

    var items = klassiere(el, K);
    var d = sichtbar ? dekoration(el, cs, rect, K) : { hat: false, seitenLinien: false, alpha: 1, segs: null, bild: null, gleich: false };
    if (sichtbar) dekoGezaehlt(el, d, K);
    var textish = function (it) { return it.art === 'text' || it.art === 'inline' || it.art === 'br' || it.art === 'ws'; };
    var hatText = items.some(function (it) { return it.art === 'text' || it.art === 'inline'; });
    var mergbar = !!(sichtbar && d.hat && hatText && d.alpha >= 0.99 && !d.segs && !d.bild && (d.gleich || !d.seitenLinien) &&
      items.every(function (it) { return it.abs || textish(it); }));
    var merge = mergbar ? { d: d, erledigt: false } : null;
    if (sichtbar && d.schatten) schattenRahmen(K, c2, rect, T.schatten(d.schattenText), d);
    if (sichtbar && d.hat && !mergbar) {
      flaechenRahmen(K, c2, el, rect, d, null);
      if (d.seitenLinien) seitenLinienRahmen(K, c2, el, rect, d);
    } else if (sichtbar && mergbar && d.seitenLinien) seitenLinienRahmen(K, c2, el, rect, d);
    if (sichtbar && cs.display === 'list-item' && cs.listStyleType !== 'none') vereinfacht(K, 'Aufzählungszeichen (::marker) nicht übernommen', el);

    var lauf = [];
    function flush() {
      if (!lauf.length) return;
      if (sichtbar) textLauf(lauf, el, cs, K, c2, merge && !merge.erledigt ? merge : null);
      lauf = [];
    }
    items.forEach(function (it) {
      if (it.art === 'text' || it.art === 'inline' || it.art === 'br') lauf.push(it.n);
      else if (it.art === 'ws') { if (lauf.length) lauf.push(it.n); }
      else { flush(); besuche(it.n, K, c2); }
    });
    flush();
    if (merge && !merge.erledigt && sichtbar) {   // Text war nicht sichtbar: Fläche trotzdem behalten
      flaechenRahmen(K, c2, el, rect, d, null);
    }
  }

  /* ---------- Eine Seite ---------- */
  function seiteMachen(K) {
    var pageEl = K.pageEl, cs = K.win.getComputedStyle(pageEl);
    pseudosEinsetzen(pageEl, K);
    K.teil = T.teilVonSeite(pageEl, K.seitenEl);
    var pr = pageEl.getBoundingClientRect();
    K.pr = pr; K.f = 210 / pr.width;
    if (pr.height * K.f > 297.5) K.B.hinweise.push('Seite ' + (K.index + 1) + ' («' + (pageEl.id || '') + '») ist höher als 297 mm (' + rund(pr.height * K.f, 1) + ' mm): der Teil darunter wurde abgeschnitten.');
    var bg = T.parseFarbe(cs.backgroundColor);
    var ctx = { clip: { left: pr.left, top: pr.top, right: pr.right, bottom: Math.min(pr.bottom, pr.top + 297 / K.f) }, gruppe: null, link: null, op: 1 };
    {
      var r = textRahmen(K, ctx, { x: 0, y: 0, b: 210, h: 297 }, [leererBlock()], { fuellung: bg && bg.a > 0.02 ? bg.hex : '#FFFFFF', innen: [0, 0, 0, 0] }, 'Seitenhintergrund');
      r.gesperrt = true; K.B.flaechen += 1;
    }
    var items = klassiere(pageEl, K), lauf = [];
    items.forEach(function (it) {
      if (it.art === 'text' || it.art === 'inline' || it.art === 'br') lauf.push(it.n);
      else if (it.art !== 'ws') { if (lauf.length) { textLauf(lauf, pageEl, cs, K, ctx, null); lauf = []; } besuche(it.n, K, ctx); }
    });
    if (lauf.length) textLauf(lauf, pageEl, cs, K, ctx, null);
    feldUnterBeschriftung(K);
  }
  /* Nachlauf je Seite: Eine Beschriftung (Legende eines fieldset), die erst NACH ihrem Feld übernommen wurde, sieht feldRahmen() nicht.
     Im PDF liegt ein Formularfeld immer obenauf und würde sie durchschneiden. Darum das Feld oben bis unter die Beschriftung kürzen. */
  function feldUnterBeschriftung(K) {
    K.out.forEach(function (r, i) {
      var fb = r.typ === 'text' && (r.bloecke || []).filter(function (b) { return b.typ === 'feld'; })[0];
      if (!fb || (fb.art !== 'text' && fb.art !== 'mehrzeilig')) return;
      var neuOben = r.y;
      for (var j = i + 1; j < K.out.length; j++) {
        var f = K.out[j];
        if (f.drehung || f.x >= r.x + r.b || f.x + f.b <= r.x || f.y >= r.y + r.h || f.y + f.h <= r.y) continue;
        var textig = f.typ === 'text' && !f.link && (f.bloecke || []).some(function (b) { return b.typ === 'absatz' && b.html; });
        if (textig && f.y <= r.y + 0.5 && f.y + f.h < r.y + r.h * 0.6 && f.y + f.h > neuOben) neuOben = f.y + f.h;
      }
      if (neuOben > r.y + 0.05 && r.h - (neuOben - r.y) >= 4) {
        r.h = rund(r.h - (neuOben - r.y), 2); r.y = rund(neuOben, 2);
        if (fb.art === 'mehrzeilig') fb.zeilen = T.feldZeilen(r.h);
        vereinfacht(K, 'Feld oben gekürzt, weil eine Beschriftung seinen oberen Rand überdeckt', null);
      }
    });
  }

  /* ---------- Medien speichern (jedes Bild nur einmal) ---------- */
  var ablageFort = null;
  LW.an('ablage-fortschritt', function (x) { if (ablageFort && x && x.von) ablageFort(x); });

  function textAusDataUrl(src) {
    var m = /^data:image\/svg\+xml(?:;charset=[^;,]+)?(;base64)?,([\s\S]*)$/.exec(String(src).trim());
    if (!m) return null;
    try {
      if (m[1]) { var b = atob(m[2].replace(/\s+/g, '')), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new TextDecoder('utf-8').decode(u); }
      return decodeURIComponent(m[2]);
    } catch (e) { return null; }
  }
  function medienAufloesen(K, M, docId) {
    var warten = K.medien.slice(); K.medien = [];
    var kette = Promise.resolve();
    warten.forEach(function (q) {
      kette = kette.then(function () {
        var key, lade;
        if (q.art === 'raster') {
          key = 'r:' + T.hash(q.src);
          if (!M.cache[key]) lade = function () { return LW.medien.ausDataUrl(q.src, q.name || 'html-bild').then(function (m) { return LW.medien.speichere(m, docId); }).then(function (m) { return { id: m.id }; }); };
        } else {
          var svg = q.art === 'svg' ? q.text : T.svgMitFarbe(textAusDataUrl(q.src) || '', q.farbe || '#000000');
          if (!svg || svg.indexOf('<svg') < 0) { q.fehlt = 'Symbol (SVG) nicht lesbar'; return null; }
          key = 's:' + T.hash(svg);
          if (!M.cache[key]) lade = function () {
            var b = q.art === 'svg' ? q : { breite: 24, hoehe: 24 };
            var bpx = Math.max(1, Math.round((b.breite || 24) * 4)), hpx = Math.max(1, Math.round((b.hoehe || 24) * 4));
            var bytes = new TextEncoder().encode(svg);
            return LW.medien.speichere({ typ: 'image/svg+xml', b64: LW.medien.b64AusBytes(bytes), bpx: bpx, hpx: hpx, name: q.name || 'symbol.svg' }, docId).then(function (m) { return { id: m.id }; });
          };
        }
        if (lade) { M.cache[key] = lade().then(function (r) { return r; }, function (e) { return { fehler: e }; }); M.neu[key] = q.art === 'raster' ? 'r' : 's'; }
        return M.cache[key].then(function (r) { if (r.fehler) q.fehlt = 'Bild nicht lesbar oder in einem Format, das der Browser nicht zeigt'; else q.rahmen.medienId = r.id; });
      });
    });
    return kette.then(function () {
      // Rahmen ohne Bild entfernen (nichts still weglassen: im Bericht)
      warten.forEach(function (q) {
        if (!q.fehlt) return;
        var i = K.out.indexOf(q.rahmen);
        if (i >= 0) K.out.splice(i, 1);
        K.B.rahmen.bild -= 1; K.B.rahmen.gesamt -= 1;
        if (q.art === 'raster') { K.B.bilder.rahmen -= 1; if (q.name === 'dossier-hintergrund') K.B.bilder.hintergrund -= 1; } else K.B.svg.rahmen -= 1;
        T.zaehle(K.B.uebersprungen, q.fehlt, q.name);
      });
    });
  }

  /* ================================================================ Hauptablauf ================================================================ */
  F.uebernimm = function (htmlText, dateiname, opt) {
    opt = opt || {};
    var t0 = Date.now(), B = T.neuerBericht(), fort = typeof opt.fortschritt === 'function' ? opt.fortschritt : function () {};
    var bereinigt, doc, R = null, sammler = T.neuerSammler(), M = { cache: {}, neu: {} };
    function aufraeumen() { if (R && R.frame && R.frame.parentNode) R.frame.parentNode.removeChild(R.frame); R = null; ablageFort = null; }
    try { bereinigt = bereinige(htmlText); } catch (e) { return Promise.reject(e); }
    var titel = bereinigt.titel || String(dateiname || '').replace(/\.[^.]*$/, '') || 'Lernpfad-Dossier';
    doc = LW.neuesDokument(titel, 'dokument');
    doc.seiten = [];
    doc.raender = { o: 16, r: 12, u: 25, l: 12 };
    fort('Das Dossier wird vorbereitet …', 0.02);
    return schriftCss(B).then(function (fontCss) {
      fort('Das Dossier wird gerechnet …', 0.05);
      return rendere(bereinigt.html, fontCss);
    }).then(function (r) {
      R = r;
      var seitenEl = Array.prototype.slice.call(R.fd.querySelectorAll('.page'));
      if (!seitenEl.length) throw new Error('In der Datei gibt es keine Seiten (div oder section mit der Klasse «page»).');
      var seitenIds = seitenEl.map(function () { return LW.neueId('s'); }), belegtKey = {}, namen = {}, radio = {}, idZuSeite = {};
      var kette = Promise.resolve();
      seitenEl.forEach(function (pageEl, i) {
        kette = kette.then(warte).then(function () {
          fort('Seite ' + (i + 1) + ' von ' + seitenEl.length + ' wird gemessen …', 0.05 + 0.8 * (i / seitenEl.length));
          var K = { fd: R.fd, win: R.win, pageEl: pageEl, index: i, key: T.seitenKey(pageEl.id, i, belegtKey), B: B, out: [], medien: [], sammler: sammler, namen: namen,
            radioGruppen: radio, seitenEl: seitenEl, seitenIds: seitenIds, idZuSeite: idZuSeite, pr: null, f: 1 };
          seiteMachen(K);
          return medienAufloesen(K, M, doc.id).then(function () {
            var seite = { id: seitenIds[i], layout: 'text', notizen: '', rahmen: K.out };
            /* F3b: Lösungsseite (Band «LÖSUNG …» oder Seitenbeschriftung «Lösung · Anhang») gehört nur zur Lehrperson */
            if (LW.fassung && LW.fassung.istLoesungsKnoten && LW.fassung.istLoesungsKnoten(pageEl)) { seite.fassung = 'lehr'; B.loesungsSeiten += 1; }
            doc.seiten.push(seite);
          });
        });
      });
      return kette;
    }).then(function () {
      fort('Formatvorlagen werden gebildet …', 0.87);
      B.seiten = doc.seiten.length;
      var v = sammler.fertig();
      erweitere(doc.vorlagen, v.vorlagen);
      B.gliederung = T.gliederungNachTeilen(doc);
      B.formatvorlagen = { anzahl: v.anzahl, wiederkehrend: v.wiederkehrend, selten: v.selten };
      var keys = Object.keys(M.neu), nr = 0, ns = 0;
      keys.forEach(function (k) { if (M.neu[k] === 'r') nr += 1; else ns += 1; });
      B.bilder.verschieden = nr; B.svg.verschieden = ns;
      doc.herkunft = { art: 'lernpfad-frei', datei: String(dateiname || ''), am: LW.jetzt() };
      B.dauerMs = Date.now() - t0;
      aufraeumen();
      fort('Das Dokument wird gespeichert …', 0.9);
      ablageFort = function (x) { fort('Das Dokument wird gespeichert … ' + Math.round(x.fertig / x.von * 100) + ' %', 0.9 + 0.1 * Math.min(1, x.fertig / x.von)); };
      return LW.ablage.speichern(doc);
    }).then(function () {
      ablageFort = null;
      if (opt.oeffnen === false) return null;
      return LW.oeffne(doc.id);
    }).then(function () { return { docId: doc.id, bericht: B, doc: doc }; }, function (e) {
      aufraeumen();
      return Promise.resolve(LW.ablage.loeschen ? LW.ablage.loeschen(doc.id) : null).catch(function () {}).then(function () { throw e; });
    });
  };
})();
