/* == 13e-umfluss.js: Textumfluss um Objekte (K-07a Rechnen und Anzeige, K-07b Bedienung) ==
   Daten (alle optional; fehlen sie, ist alles wie bisher, das Dokument bleibt v2):
   - rahmen.umfluss = 'rechteck' | 'oben-unten' am Objekt (fehlt = Text läuft darunter durch, wie heute);
     'rechteck' = Text fliesst um das umgebende Rechteck (bei Drehung die Hülle), 'oben-unten' = Text nur über und unter dem Objekt.
     Liegt das Objekt mitten im Text, steht der Text nur auf der grösseren Seite (CSS fliesst nicht beidseitig, Entscheid K-07).
   - rahmen.umfluss = 'kontur' (K-07c, Word «Passend»): Text folgt dem Umriss der Form bzw. des freigestellten Bildes (Alphakanal). Der Umriss wird aus einer
     Rasterung (Canvas, gedreht und gespiegelt wie das Objekt) gewonnen, je Zeile (~1 mm) der äusserste Rand; daraus ein polygon() für shape-outside am Platzhalter,
     der Abstand steht in shape-margin. Ohne Umriss (Linien-Objekte, Zeichnung, Medium, Bild noch nicht geladen) gilt vorläufig 'rechteck'.
   - rahmen.umflussAbstand = Abstand zum Text in mm (fehlt = 3).
   - rahmen.umflussIgnorieren = true am Textrahmen: dieser Text weicht keinem Objekt aus.
   Wirkung (Bauplan, recherche.md:351): auf Text derselben Ebene und darunter; ohne Ebenen: auf Textrahmen, die in seite.rahmen VOR dem Objekt stehen.
   Anzeige: Vorne im Textrahmen stehen unsichtbare, nicht beschreibbare Platzhalter (Klasse lw-umfluss): je Hindernis ein Abstandhalter
   (Breite 0, Höhe = Weg zur Oberkante) und das Hindernis selbst (float links/rechts, oder über die ganze Breite). Der Browser macht daraus den Umfluss.
   Sie sind nie Teil des Modells: 10-editor.js (ordneRahmen, leseRahmen) überspringt sie; 10d-fluss.js misst mit ihnen (messkopie).
   Gerechnet wird in mm im Inhaltsfeld des Textrahmens (ohne Rand und Innenabstand). == */
(function () {
  'use strict';
  var LW = window.LW, U = LW.umfluss = {};
  LW.felder.registriereRahmen(['umfluss', 'umflussAbstand']);   // Standardfelder dieses Moduls: gelten für die Bildwerkzeuge (60-bilder.js) nicht als Fremddaten (F1)
  var ART = { 'rechteck': 'Quadrat', 'kontur': 'Passend', 'oben-unten': 'Oben und unten' };   // ENTWURF Wörter (Word: Quadrat, Passend, Oben und unten)
  var ABSTAND = 3, ABSTAENDE = [0, 2, 3, 5, 10];
  U.arten = ART;

  /* ---------- Reine Rechenfunktionen (ohne DOM, getestet in test-umfluss.js) ---------- */
  function huelle(r) {   // achsenparalleles Rechteck um das (vielleicht gedrehte) Objekt, wie huelle in 13-objekte.js
    var w = (+r.drehung || 0) * Math.PI / 180;
    if (!w) return { x: +r.x, y: +r.y, b: +r.b, h: +r.h };
    var c = Math.abs(Math.cos(w)), s = Math.abs(Math.sin(w)), b = r.b * c + r.h * s, h = r.b * s + r.h * c;
    return { x: r.x + r.b / 2 - b / 2, y: r.y + r.h / 2 - h / 2, b: b, h: h };
  }
  U.huelle = huelle;
  U.abstand = function (r) { var a = r && r.umflussAbstand; return a != null && isFinite(+a) ? Math.max(0, Math.min(50, +a)) : ABSTAND; };
  U.art = function (r) { return r && (r.umfluss === 'rechteck' || r.umfluss === 'oben-unten' || r.umfluss === 'kontur') ? r.umfluss : null; };

  /* Rahmen, die dem Textrahmen t auf dieser Seite im Weg stehen: [{ id, art, x, y, b, h }] in mm, Rahmenkoordinaten von t (Rand von t = 0), Abstand schon eingerechnet */
  U.hindernisse = function (doc, seite, t) {
    var aus = [];
    if (!doc || !seite || !t || t.umflussIgnorieren || +t.drehung) return aus;
    var folge = LW.ebenen ? LW.ebenen.zeichenfolge(doc, seite) : (seite.rahmen || []), ti = folge.indexOf(t);
    if (ti < 0) return aus;
    for (var i = ti + 1; i < folge.length; i++) {
      var r = folge[i], art = U.art(r);
      if (!art || r === t || r.verborgen) continue;
      if (LW.ebenen && LW.ebenen.sichtbar && !LW.ebenen.sichtbar(doc, r)) continue;
      var h = huelle(r), a = U.abstand(r);
      if (!isFinite(h.x + h.y + h.b + h.h) || h.b <= 0 || h.h <= 0) continue;
      var x = h.x - a - t.x, y = h.y - a - t.y, b = h.b + 2 * a, hh = h.h + 2 * a;
      if (x >= t.b || y >= t.h || x + b <= 0 || y + hh <= 0) continue;   // trifft den Textrahmen nicht
      var eintrag = { id: r.id, art: art, x: x, y: y, b: b, h: hh };
      if (art === 'kontur') eintrag.a = a;   // Abstand (mm): x, y, b, h enthalten ihn schon, der Umriss liegt darin um a eingerückt
      aus.push(eintrag);
    }
    return aus;
  };

  /* K-07c: Umrissprofil aus einer Alphamaske. alpha = Uint8Array (pw * ph, Zeile für Zeile), die Maske deckt die Hülle b x h mm (Objekt schon gedreht/gespiegelt).
     Ergebnis { b, h, dz, zeilen: [[xmin, xmax] | null, ...] } in mm ab der linken oberen Ecke der Hülle; je Streifen von dz mm der äusserste Rand (Streifen
     leer = null). null, wenn nichts deckt. */
  U.profilAusAlpha = function (alpha, pw, ph, b, h, schwelle) {
    var s = schwelle == null ? 40 : schwelle, n = Math.max(1, Math.min(120, Math.round(h / 1))), zeilen = [], any = false;
    for (var i = 0; i < n; i++) {
      var p0 = Math.floor(i * ph / n), p1 = Math.max(p0 + 1, Math.floor((i + 1) * ph / n)), lo = pw, hi = -1;
      for (var py = p0; py < p1 && py < ph; py++) {
        var o = py * pw;
        for (var px = 0; px < pw; px++) if (alpha[o + px] >= s) { if (px < lo) lo = px; break; }
        for (var qx = pw - 1; qx >= 0; qx--) if (alpha[o + qx] >= s) { if (qx > hi) hi = qx; break; }
      }
      if (hi < 0) zeilen.push(null); else { any = true; zeilen.push([lo * b / pw, (hi + 1) * b / pw]); }
    }
    return any ? { b: b, h: h, dz: h / n, zeilen: zeilen } : null;
  };
  /* Polygon (Punkte [x, y] in mm im Float-Kasten) für ein Hindernis mit Umriss: seite 'l' = Text rechts vom rechten Rand des Umrisses, 'r' = links vom linken Rand.
     (sx, sy) = Ecke der Hülle im Float-Kasten, bw = Breite des Float-Kastens. Der Rand des Kastens auf der Objektseite ist fest (links 0, rechts bw). */
  U.polygon = function (profil, seite, sx, sy, bw) {
    var pt = [], z = profil.zeilen, r1 = function (v) { return Math.round(v * 20) / 20; };
    function punkt(x, y) { x = r1(x); y = r1(y); var l = pt[pt.length - 1]; if (!l || l[0] !== x || l[1] !== y) pt.push([x, y]); }
    var rand = seite === 'r' ? bw : 0;
    punkt(rand, sy);
    for (var i = 0; i < z.length; i++) {
      var yT = sy + i * profil.dz, yB = sy + (i + 1) * profil.dz, x = rand;
      if (z[i]) x = seite === 'r' ? sx + z[i][0] : sx + z[i][1];
      punkt(x, yT); punkt(x, yB);
    }
    punkt(rand, sy + profil.h);
    return pt.length >= 3 ? pt : null;
  };

  /* Aus Hindernissen (mm, relativ zum Inhaltsfeld) die Platzhalter: [{ art: 'halter'|'hindernis', seite: 'l'|'r'|'b', b, h }] in Quellreihenfolge.
     feld = { b, h } = Inhaltsfeld. Reihenfolge nach Oberkante; ein Float darf nie höher stehen als ein früherer, darum rechnet der Abstandhalter
     mit der tatsächlichen Oberkante (letzteOben) und dem Ende der eigenen Seite (unten.l / unten.r). */
  U.platzhalter = function (hind, feld) {
    var B = feld.b, H = feld.h, liste = [];
    (hind || []).forEach(function (o) {
      var x0 = Math.max(0, o.x), y0 = Math.max(0, o.y), x1 = Math.min(B, o.x + o.b), y1 = Math.min(H, o.y + o.h);
      if (x1 - x0 <= 0.01 || y1 - y0 <= 0.01) return;
      var seite, breite;
      if (o.art === 'kontur' && !(o.profil && o.profil.zeilen && o.profil.zeilen.length)) o = { id: o.id, art: 'rechteck', x: o.x, y: o.y, b: o.b, h: o.h };   // ohne Umriss: Quadrat
      if (o.art === 'oben-unten') { seite = 'b'; breite = B; }
      else if (B - x1 >= x0) { seite = 'l'; breite = x1; }   // rechts ist mehr Platz: Hindernis links, Text rechts
      else { seite = 'r'; breite = B - x0; }
      liste.push({ seite: seite, breite: breite, y0: y0, y1: y1, o: o, x0: x0 });
    });
    liste.sort(function (a, b) { return a.y0 - b.y0; });
    var unten = { l: 0, r: 0 }, letzteOben = 0, aus = [];
    liste.forEach(function (o) {
      var kette = o.seite === 'b' ? Math.max(unten.l, unten.r) : unten[o.seite];
      var halterOben = Math.max(letzteOben, kette), oben = Math.max(o.y0, halterOben), hoehe = o.y1 - oben;
      if (hoehe <= 0.01) return;
      if (oben - halterOben > 0.01) aus.push({ art: 'halter', seite: o.seite, b: 0, h: oben - halterOben });
      var neu = { art: 'hindernis', seite: o.seite, b: o.breite, h: hoehe };
      if (o.o.art === 'kontur') {   // K-07c: Umriss als shape-outside; Kasten beginnt links bei 0 (Seite l) bzw. bei x0 (Seite r), oben bei `oben`
        var poly = U.polygon(o.o.profil, o.seite, o.o.x + o.o.a - (o.seite === 'r' ? o.x0 : 0), o.o.y + o.o.a - oben, o.breite);
        if (poly) { neu.art = 'kontur'; neu.poly = poly; neu.rand = o.o.a; }
      }
      aus.push(neu);
      letzteOben = oben;
      if (o.seite === 'b') { unten.l = unten.r = oben + hoehe; } else unten[o.seite] = oben + hoehe;
    });
    return aus;
  };

  /* ---------- Anzeige (nur im Browser) ---------- */
  var MM = 25.4 / 96;
  function mmVon(px) { return (parseFloat(px) || 0) * MM; }
  /* K-07c: Umriss des Objekts r als Profil (U.profilAusAlpha), in einem Zwischenspeicher. Formen: sofort (Canvas, Pfade aus LW.formen.pfad).
     Bilder: aus dem schon gezeichneten <img> im Dokument; ist es noch nicht geladen, wird nachgeladen und die Seite danach neu gezeichnet. */
  var PROFILE = {}, PROFILE_N = 0, LADEND = {};
  function schluessel(r) {
    return [r.id, r.typ, r.form || '', r.medienId || '', +r.b, +r.h, +r.drehung || 0, r.spiegelH ? 1 : 0, r.spiegelV ? 1 : 0, r.linienbreite || '', JSON.stringify(r.linie || '')].join('|');
  }
  function leinwand(r) {
    var hu = huelle(r), pp = Math.min(8, 320 / Math.max(hu.b, hu.h, 1)), pw = Math.max(1, Math.ceil(hu.b * pp)), ph = Math.max(1, Math.ceil(hu.h * pp));
    var c = document.createElement('canvas'); c.width = pw; c.height = ph;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.translate(pw / 2, ph / 2); g.rotate((+r.drehung || 0) * Math.PI / 180); g.scale(r.spiegelH ? -1 : 1, r.spiegelV ? -1 : 1);
    g.translate(-r.b * pp / 2, -r.h * pp / 2);
    return { g: g, pp: pp, pw: pw, ph: ph, hu: hu };
  }
  function ausLeinwand(k) {
    var d = k.g.getImageData(0, 0, k.pw, k.ph).data, a = new Uint8Array(k.pw * k.ph);
    for (var i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    return U.profilAusAlpha(a, k.pw, k.ph, k.hu.b, k.hu.h);
  }
  function formProfil(r, doc) {
    if (!LW.formen || !LW.formen.pfad || typeof Path2D === 'undefined') return null;
    var lw = +r.linienbreite; if (!isFinite(lw) || lw < 0) lw = 0;
    var lin = /^(linie|pfeil-linie|linie-zwei-pfeile|bogen|winkel-linie|stufen-linie)$/.test(r.form || '');
    if (!(LW.farbe && LW.farbe(doc, r.linie, lin ? '#2C100E' : null))) lw = 0; else if (lin && lw <= 0) lw = 1;
    var k = leinwand(r), p = LW.formen.pfad(r.form || 'rechteck', r.b, r.h, lw), PT = 25.4 / 72;
    k.g.scale(k.pp, k.pp); k.g.fillStyle = '#000'; k.g.strokeStyle = '#000'; k.g.lineWidth = Math.max(lw * PT, 0.25); k.g.lineJoin = 'round';
    p.teile.forEach(function (t) { var q = new Path2D(t.d); if (t.art !== 'linie') k.g.fill(q); if (t.art === 'linie' || lw > 0) k.g.stroke(q); });
    return ausLeinwand(k);
  }
  function bildProfil(r, img) {
    var k = leinwand(r);
    k.g.drawImage(img, 0, 0, r.b * k.pp, r.h * k.pp);
    try { return ausLeinwand(k); } catch (e) { return null; }   // verseuchte Leinwand (fremdes Bild): Quadrat
  }
  function merke(key, pr) { if (PROFILE_N > 300) { PROFILE = {}; PROFILE_N = 0; } PROFILE[key] = pr || false; PROFILE_N++; }
  function profilVon(r, seite, doc) {
    var key = schluessel(r);
    if (key in PROFILE) return PROFILE[key] || null;
    var pr = null;
    try {
      if (r.typ === 'form') pr = formProfil(r, doc);
      else if (r.typ === 'bild') {
        var im = document.querySelector('.lw-rahmen[data-rahmen="' + r.id + '"] img.lw-objekt-bild');
        if (im && im.complete && im.naturalWidth) pr = bildProfil(r, im);
        else {
          if (!LADEND[key] && LW.medien && r.medienId) {   // später: laden, Profil merken, Seite neu zeichnen
            LADEND[key] = true;
            LW.medien.hole(r.medienId).then(function (m) {
              if (!m || !m.dataUrl) return merke(key, null);
              var i2 = new Image();
              i2.onload = function () { merke(key, bildProfil(r, i2)); delete LADEND[key]; if (seite && LW.editor && LW.editor.zeichneSeiteNeu) LW.editor.zeichneSeiteNeu(seite.id); };
              i2.onerror = function () { merke(key, null); delete LADEND[key]; };
              i2.src = m.dataUrl;
            }).catch(function () { merke(key, null); delete LADEND[key]; });
          }
          return null;   // vorläufig Quadrat, nichts merken
        }
      }
    } catch (e) { console.error('LW Umfluss Umriss', e); pr = null; }
    merke(key, pr);
    return pr;
  }
  U.profilVon = profilVon;
  function el(p) {
    var e = document.createElement('div');
    e.className = 'lw-umfluss'; e.setAttribute('contenteditable', 'false'); e.setAttribute('aria-hidden', 'true');
    e.setAttribute('data-umfluss', p.art);
    var s = e.style;
    s.float = p.seite === 'r' ? 'right' : 'left';
    s.clear = p.seite === 'b' ? 'both' : p.seite === 'r' ? 'right' : 'left';
    s.width = p.b.toFixed(3) + 'mm'; s.height = p.h.toFixed(3) + 'mm';
    if (p.poly) {   // K-07c: Umriss; Safari kennt shape-outside ab 10.1 (mit Vorsilbe schon früher)
      var w = 'polygon(' + p.poly.map(function (q) { return q[0] + 'mm ' + q[1] + 'mm'; }).join(',') + ')', m = (p.rand || 0).toFixed(3) + 'mm';
      s.shapeOutside = w; s.shapeMargin = m; s.webkitShapeOutside = w; s.webkitShapeMargin = m;
    }
    return e;
  }
  /* Platzhalter für einen angehängten Textrahmen; leere Liste = keine nötig */
  function baue(rEl, rahmen, seite, doc) {
    if (!rEl || !rEl.isConnected || !rahmen || rahmen.typ !== 'text') return [];
    var hind = U.hindernisse(doc, seite, rahmen);
    if (!hind.length) return [];
    var cs = getComputedStyle(rEl);
    if (/flex/.test(cs.display)) return [];   // «Text unten/mittig» (rahmen.stil.vertikal) macht den Rahmen zum Flex-Behälter: dort gibt es keine Floats
    var ol = mmVon(cs.borderLeftWidth) + mmVon(cs.paddingLeft), ot = mmVon(cs.borderTopWidth) + mmVon(cs.paddingTop);
    var fb = rahmen.b - ol - mmVon(cs.borderRightWidth) - mmVon(cs.paddingRight), fh = rahmen.h - ot - mmVon(cs.borderBottomWidth) - mmVon(cs.paddingBottom);
    var rel = hind.map(function (o) {
      var q = { art: o.art, x: o.x - ol, y: o.y - ot, b: o.b, h: o.h };
      if (o.art === 'kontur') {
        var ob = null; (seite.rahmen || []).forEach(function (r) { if (r.id === o.id) ob = r; });
        q.a = o.a; q.profil = ob ? profilVon(ob, seite, doc) : null;
      }
      return q;
    });
    return U.platzhalter(rel, { b: fb, h: fh }).map(function (p) { return el(p); });
  }
  function ctxVon(rEl) {
    var doc = LW.editor && LW.editor.gezeigtesDoc ? LW.editor.gezeigtesDoc() : LW.zustand.doc, sEl = rEl.closest && rEl.closest('.lw-seite');
    if (!doc || !sEl) return null;
    var sid = sEl.getAttribute('data-seite'), rid = rEl.getAttribute('data-rahmen'), seite = null, rahmen = null;
    (doc.seiten || []).forEach(function (s) { if (s.id === sid) seite = s; });
    if (!seite) return null;
    (seite.rahmen || []).forEach(function (r) { if (r.id === rid) rahmen = r; });
    return rahmen ? { doc: doc, seite: seite, rahmen: rahmen } : null;
  }
  function entferne(rEl) { Array.prototype.forEach.call(rEl.querySelectorAll(':scope > .lw-umfluss'), function (k) { k.remove(); }); }
  function setzeJetzt(rEl, rahmen, seite, doc) {
    entferne(rEl);
    var neu = baue(rEl, rahmen, seite, doc);
    for (var i = neu.length - 1; i >= 0; i--) rEl.insertBefore(neu[i], rEl.firstChild);
    var fs = rEl.querySelector(':scope > .lw-fortsetzung');   // Fortsetzung (K-04b) steht direkt hinter den Platzhaltern
    if (fs && neu.length) rEl.insertBefore(fs, neu[neu.length - 1].nextSibling);
  }
  var wartend = [];
  function leere() {
    var l = wartend; wartend = [];
    l.forEach(function (w) { if (w.rEl.isConnected) { try { setzeJetzt(w.rEl, w.rahmen, w.seite, w.doc); } catch (e) { console.error('LW Umfluss', e); } } });
  }
  /* Haken von 10-editor.js (rendereSeite), nachdem der Textrahmen gezeichnet ist. Der Rahmen hängt dann noch nicht im Dokument
     (Randbreite und Innenabstand sind erst dort lesbar): darum erst kurz danach. */
  U.setze = function (rEl, rahmen, seite, doc) {
    if (!rEl || !rahmen || rahmen.typ !== 'text') return;
    if (!U.hindernisse(doc, seite, rahmen).length) return;   // Regelfall: nichts zu tun, nichts im DOM
    if (rEl.isConnected) { setzeJetzt(rEl, rahmen, seite, doc); return; }
    wartend.push({ rEl: rEl, rahmen: rahmen, seite: seite, doc: doc });
    if (wartend.length === 1) Promise.resolve().then(leere);
  };
  /* 10d-fluss.js (messe): dieselben Platzhalter in die unsichtbare Messkopie c des Rahmens rEl */
  U.messkopie = function (c, rEl) {
    var x = ctxVon(rEl);
    if (!x) return;
    var neu = baue(rEl, x.rahmen, x.seite, x.doc);
    for (var i = neu.length - 1; i >= 0; i--) c.insertBefore(neu[i], c.firstChild);
  };
  /* Einfügestelle für Fortsetzungen und erste Blöcke: hinter den Platzhaltern */
  U.hinter = function (rEl) {
    var k = rEl.firstChild;
    while (k && k.nodeType === 1 && k.classList.contains('lw-umfluss')) k = k.nextSibling;
    return k;
  };
  /* Platzhalter sind nie Text: Rückschritt am Textanfang darf sie nicht löschen; sonst fehlende wieder herstellen */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Backspace') return;
      var s = window.getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
      var an = s.anchorNode, p = an && (an.nodeType === 3 ? an.parentElement : an), rEl = p && p.closest && p.closest('.lw-rahmen');
      if (!rEl || !rEl.querySelector(':scope > .lw-umfluss')) return;
      var b = p.closest('.lw-rahmen > *'); if (!b || b.classList.contains('lw-umfluss')) return;
      var vor = b.previousSibling; while (vor && vor.nodeType === 3 && !vor.nodeValue.trim()) vor = vor.previousSibling;
      if (!vor || !vor.classList || !vor.classList.contains('lw-umfluss')) return;
      var r = document.createRange(); r.selectNodeContents(b); r.setEnd(s.anchorNode, s.anchorOffset);
      if (r.toString().length === 0) e.preventDefault();
    }, true);
  }

  /* ---------- K-07b: Bedienung ---------- */
  var O = function () { return LW.objekte; };
  function grund() {
    var o = O(); if (!o) return 'Noch nicht vorhanden.';
    var g = o.grund(); if (g !== true) return g;
    return o.gewaehlteRahmen().length ? true : 'Wähle zuerst ein Objekt.';
  }
  function setzeArt(art, titel) {
    var o = O(), g = grund(); if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    if (o.sperreMeldet(o.gewaehlteRahmen(), 'geändert')) return false;
    LW.editor.syncAusDom();
    return o.aendere(titel, function (liste) {
      liste.forEach(function (r) { if (art) r.umfluss = art; else delete r.umfluss; });
    }) !== false;
  }
  U.setzeArt = setzeArt;
  U.setzeAbstand = function (mm) {
    var o = O(), g = grund(); if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    if (o.sperreMeldet(o.gewaehlteRahmen(), 'geändert')) return false;
    mm = Math.max(0, Math.min(50, +mm));
    if (!isFinite(mm)) return false;
    LW.editor.syncAusDom();
    return o.aendere('Abstand zum Text', function (liste) {
      liste.forEach(function (r) { if (mm === ABSTAND) delete r.umflussAbstand; else r.umflussAbstand = mm; });
    }) !== false;
  };
  U.ignorieren = function (an) {
    var o = O(), g = grund(); if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    var texte = o.gewaehlteRahmen().filter(function (r) { return r.typ === 'text'; });
    if (!texte.length) { LW.ui.toast('Das gilt für Textrahmen: Wähle einen Textrahmen.', 'hinweis'); return false; }
    if (o.sperreMeldet(texte, 'geändert')) return false;
    if (an === undefined) an = !texte.every(function (r) { return r.umflussIgnorieren; });
    LW.editor.syncAusDom();
    return o.aendere(an ? 'Umfluss ignorieren' : 'Umfluss beachten', function (liste) {
      liste.forEach(function (r) { if (r.typ !== 'text') return; if (an) r.umflussIgnorieren = true; else delete r.umflussIgnorieren; });
    }) !== false;
  };
  function gewaehlt() { return O() ? O().gewaehlteRahmen() : []; }
  function gemeinsam(fn) { var l = gewaehlt(); if (!l.length) return null; var w = fn(l[0]); return l.every(function (r) { return fn(r) === w; }) ? w : null; }
  U.stand = function () {
    return { art: gemeinsam(function (r) { return U.art(r) || 'keiner'; }), abstand: gemeinsam(function (r) { return U.abstand(r); }),
      ignorieren: gewaehlt().some(function (r) { return r.typ === 'text'; }) ? gewaehlt().filter(function (r) { return r.typ === 'text'; }).every(function (r) { return !!r.umflussIgnorieren; }) : null };
  };
  LW.befehl('umfluss.keiner', { titel: 'Kein Umfluss (Text läuft darunter durch)', aktiv: grund, ausfuehren: function () { return setzeArt(null, 'Kein Umfluss'); } });
  LW.befehl('umfluss.rechteck', { titel: 'Umfluss: Quadrat', aktiv: grund, ausfuehren: function () { return setzeArt('rechteck', 'Umfluss: Quadrat'); } });
  LW.befehl('umfluss.kontur', { titel: 'Umfluss: Passend (folgt dem Umriss)', aktiv: grund, ausfuehren: function () { return setzeArt('kontur', 'Umfluss: Passend'); } });
  LW.befehl('umfluss.oben-unten', { titel: 'Umfluss: Oben und unten', aktiv: grund, ausfuehren: function () { return setzeArt('oben-unten', 'Umfluss: Oben und unten'); } });
  LW.befehl('umfluss.abstand', { titel: 'Abstand zum Text', aktiv: grund, ausfuehren: function (mm) { return U.setzeAbstand(mm); } });
  LW.befehl('umfluss.ignorieren', { titel: 'Text umfliessen ignorieren', aktiv: function () {
    var g = grund(); if (g !== true) return g;
    return gewaehlt().some(function (r) { return r.typ === 'text'; }) ? true : 'Das gilt für Textrahmen.';
  }, ausfuehren: function () { return U.ignorieren(); } });
  /* A16 (Vorschau): Im Band ist «Textumbruch» ein Menüknopf (14e-band-kontext.js, oeffne: menuUmbruch; ruft diesen Befehl nicht auf).
     Über ⌘K tat der Befehl bisher nichts. Jetzt öffnet er dasselbe Menü neben dem gewählten Objekt (sonst in der Fenstermitte). */
  LW.befehl('umfluss.zeigen', { titel: 'Textumbruch', aktiv: grund, ausfuehren: function () {
    var r = gewaehlt()[0], el = r && typeof document !== 'undefined' && document.querySelector ? document.querySelector('[data-rahmen="' + r.id + '"]') : null;
    var q = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    var x = q ? Math.round(q.right + 8) : Math.round((window.innerWidth || 800) / 2), y = q ? Math.round(q.top) : Math.round((window.innerHeight || 600) / 3);
    LW.ui.menu(x, y, U.eintraege(true), { titel: 'Textumbruch' });
    return true;
  } });

  /* Menüeinträge (Band und Rechtsklick) */
  U.eintraege = function (anBand) {
    var st = U.stand(), bild = gewaehlt().length === 1 && gewaehlt()[0].typ === 'bild' && LW.befehle['bild.einsetzen'];
    function e(befehl, arg, text, an) {
      var a = LW.befehlAktiv(befehl);
      return { text: text, gewaehlt: an, gesperrt: a === true ? null : (typeof a === 'string' && a ? a : 'Das geht gerade nicht.'), aktion: function () { LW.fuehreAus(befehl, arg); } };
    }
    var l = [];
    if (bild) l.push({ text: 'Mit Text in Zeile', gewaehlt: false, aktion: function () { LW.fuehreAus('bild.einsetzen'); } });
    l.push(e('umfluss.rechteck', undefined, 'Quadrat', st.art === 'rechteck'));
    l.push(e('umfluss.kontur', undefined, 'Passend', st.art === 'kontur'));
    l.push(e('umfluss.oben-unten', undefined, 'Oben und unten', st.art === 'oben-unten'));
    l.push(e('umfluss.keiner', undefined, 'Kein Umfluss', st.art === 'keiner'));
    l.push('trenner');
    ABSTAENDE.forEach(function (mm) { l.push(e('umfluss.abstand', mm, 'Abstand ' + mm + ' mm' + (mm === ABSTAND ? ' (Standard)' : ''), st.abstand === mm)); });
    if (st.ignorieren !== null) { l.push('trenner'); l.push(e('umfluss.ignorieren', undefined, 'Text umfliessen ignorieren', st.ignorieren)); }
    return l;
  };
  if (LW.objekte && LW.objekte.kontext) LW.objekte.kontext(function (liste) {
    if (!liste.length) return [];
    return U.eintraege().filter(function (x) { return x !== 'trenner' && /^(Quadrat|Passend|Oben und unten|Kein Umfluss)$/.test(x.text); })
      .map(function (x) { x.text = 'Textumbruch: ' + x.text; return x; });
  });
})();
