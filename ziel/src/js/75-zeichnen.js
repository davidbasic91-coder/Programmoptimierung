/* == 75-zeichnen.js: Zeichnen und Laserpunkt in der Vorführung (Etappe 5, Paket D). Besitzer: Paket D ==
   Werkzeuge (Zeiger, Stift, Leuchtstift, Radierer, Laserpunkt) hängen sich über LW.schau (AUFBAU §17) in Leiste, Menü und Tasten ein.
   Gezeichnet wird auf LW.schau.ebene('tinte') als SVG in mm der Folie. Striche gehören zur Folie und liegen während der Vorführung im Speicher.
   Am Ende fragt ein Dialog «Zeichnungen behalten?»: Behalten legt je Folie EIN Objekt typ 'zeichnung' ab (alles zusammen ein Rückgängig-Schritt).
   Rahmentyp 'zeichnung': { striche: [ { farbe, breite (mm), deck (1 | 0.4), punkte: [x0, y0, x1, y1, …] } ] }, Punkte in mm ab linker oberer Ecke des Rahmens.
   Die Bezugsgrösse der Striche ergibt sich aus den Punkten (ext): grösster Punkt plus halbe Breite plus Rand, auf halbe mm aufgerundet.
   Wird der Rahmen grösser oder kleiner gezogen, wachsen die Striche mit (Breite mit dem Mittel beider Massstäbe).
   Nicht gebaut: Formerkennung, Lasso, Rückgängig für einzelne Striche während der Vorführung. */
(function () {
  'use strict';
  var LW = window.LW, S = LW.schau, ui = LW.ui, el = ui.el, O = LW.objekte;
  var Z = LW.zeichnen = {};
  var NS = 'http://www.w3.org/2000/svg';
  var RAND = 2;                         // mm Rand um die Striche im Rahmen
  var LEUCHT = 6;                       // Der Leuchtstift ist so viel breiter als der Stift
  var DECK_LEUCHT = 0.4;
  /* Gut unterscheidbare Farben für die Folie (keine Oberflächenfarben, kein Mahagoni) */
  var FARBEN = [['#1A1A1A', 'Schwarz'], ['#D62828', 'Rot'], ['#1D4ED8', 'Blau'], ['#15803D', 'Grün'], ['#F5C400', 'Gelb'], ['#FFFFFF', 'Weiss']];
  var BREITEN = [['Dünn', 0.6], ['Mittel', 1.2], ['Dick', 2.4]];     // mm, Stift; Leuchtstift ×6
  Z.FARBEN = FARBEN; Z.BREITEN = BREITEN;
  var WERKZEUGE = [['stift', 'Stift', 'S'], ['leucht', 'Leuchtstift', 'H'], ['radierer', 'Radierer', 'E'], ['laser', 'Laserpunkt', 'L']];
  var TASTE = { s: 'stift', h: 'leucht', e: 'radierer', l: 'laser' };
  var NAME = { stift: 'Stift', leucht: 'Leuchtstift', radierer: 'Radierer', laser: 'Laserpunkt' };
  function zeichnet(w) { return w === 'stift' || w === 'leucht' || w === 'radierer'; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function halbOben(v) { return Math.ceil(v * 2 - 1e-9) / 2; }
  function halbUnten(v) { return Math.floor(v * 2 + 1e-9) / 2; }

  /* ---------- Rahmentyp 'zeichnung' ---------- */
  function gute(r) {   // nur wohlgeformte Striche (Daten können von aussen kommen)
    var out = [];
    (Array.isArray(r && r.striche) ? r.striche : []).forEach(function (s) {
      if (!s || !Array.isArray(s.punkte) || s.punkte.length < 2) return;
      var p = []; for (var i = 0; i + 1 < s.punkte.length; i += 2) { var x = +s.punkte[i], y = +s.punkte[i + 1]; if (isFinite(x) && isFinite(y)) p.push(x, y); }
      if (p.length < 2) return;
      var b = +s.breite; if (!isFinite(b) || b <= 0) b = 1.2; b = Math.min(b, 60);
      var d = +s.deck; if (!isFinite(d) || d <= 0 || d > 1) d = 1;
      out.push({ farbe: s.farbe, breite: b, deck: d, punkte: p });
    });
    return out;
  }
  /* Bezugsgrösse der Striche in mm (siehe Kopf der Datei) */
  function ext(striche) {
    var w = 0, h = 0;
    striche.forEach(function (s) { for (var i = 0; i + 1 < s.punkte.length; i += 2) { w = Math.max(w, s.punkte[i] + s.breite / 2); h = Math.max(h, s.punkte[i + 1] + s.breite / 2); } });
    return { w: Math.max(1, halbOben(w + RAND)), h: Math.max(1, halbOben(h + RAND)) };
  }
  Z.ext = ext;
  function pfadD(p, sx, sy) {
    var d = 'M' + r2(p[0] * sx) + ' ' + r2(p[1] * sy);
    if (p.length === 2) return d + 'L' + r2(p[0] * sx + 0.01) + ' ' + r2(p[1] * sy);   // ein Punkt wird ein runder Tupfer
    for (var i = 2; i + 1 < p.length; i += 2) d += 'L' + r2(p[i] * sx) + ' ' + r2(p[i + 1] * sy);
    return d;
  }
  /* Striche, auf die Grösse des Rahmens umgerechnet: [{ d, farbe, breite, deck }] */
  function pfade(r, doc) {
    var st = gute(r), e = ext(st), sx = (+r.b || e.w) / e.w, sy = (+r.h || e.h) / e.h, sb = (sx + sy) / 2;
    return st.map(function (s) {
      return { d: pfadD(s.punkte, sx, sy), farbe: LW.farbe(doc, s.farbe, '#1A1A1A'), breite: r2(Math.max(0.05, s.breite * sb)), deck: s.deck };
    });
  }
  function pfadEl(p) {
    var e = document.createElementNS(NS, 'path');
    e.setAttribute('d', p.d); e.setAttribute('fill', 'none'); e.setAttribute('stroke', p.farbe); e.setAttribute('stroke-width', String(p.breite));
    e.setAttribute('stroke-linecap', 'round'); e.setAttribute('stroke-linejoin', 'round');
    if (p.deck < 1) e.setAttribute('opacity', String(p.deck));
    return e;
  }
  function zeichneRahmen(r, k) {
    var doc = (k && k.doc) || LW.zustand.doc;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + r2(r.b) + ' ' + r2(r.h)); svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'lw-zeichnung'); svg.setAttribute('role', 'img'); svg.setAttribute('focusable', 'false');
    svg.setAttribute('aria-label', r.dekorativ ? '' : (r.alt || 'Zeichnung'));
    pfade(r, doc).forEach(function (p) { svg.appendChild(pfadEl(p)); });
    return svg;
  }
  function svgText(r, doc) {
    function a(t) { return String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
    var b = r2(r.b), h = r2(r.h);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + b + ' ' + h + '" width="' + b + 'mm" height="' + h + 'mm">' +
      pfade(r, doc || LW.zustand.doc).map(function (p) {
        return '<path d="' + a(p.d) + '" fill="none" stroke="' + a(p.farbe) + '" stroke-width="' + p.breite + '" stroke-linecap="round" stroke-linejoin="round"' + (p.deck < 1 ? ' opacity="' + p.deck + '"' : '') + '/>';
      }).join('') + '</svg>';
  }
  LW.rahmentyp('zeichnung', { name: 'Zeichnung', zeichne: zeichneRahmen, text: function () { return ''; }, svg: svgText, verhaeltnis: true, minB: 3, minH: 3 });

  /* Aus Strichen in mm der Folie ein Rahmen: so gross wie die Striche plus Rand, Punkte relativ zum Rahmen */
  function rahmenAus(striche) {
    var x0 = 1e9, y0 = 1e9;
    striche.forEach(function (s) { for (var i = 0; i + 1 < s.punkte.length; i += 2) { x0 = Math.min(x0, s.punkte[i] - s.breite / 2); y0 = Math.min(y0, s.punkte[i + 1] - s.breite / 2); } });
    x0 = halbUnten(x0 - RAND); y0 = halbUnten(y0 - RAND);
    var rel = striche.map(function (s) {
      return { farbe: s.farbe, breite: r2(s.breite), deck: s.deck, punkte: s.punkte.map(function (v, i) { return r2(v - (i % 2 ? y0 : x0)); }) };
    });
    var e = ext(rel);
    return { id: LW.neueId('r'), typ: 'zeichnung', platzhalter: null, rolle: 'frei', bloecke: [], x: x0, y: y0, b: Math.max(3, e.w), h: Math.max(3, e.h), alt: '', dekorativ: false, striche: rel };
  }
  Z.rahmenAus = rahmenAus;

  /* ---------- Zustand der laufenden Vorführung ---------- */
  var st = null;               // null, wenn keine Vorführung läuft
  var anfang = false;          // der nächste Start schaltet den Stift ein
  function liste() { return (st.striche[st.seitenId] = st.striche[st.seitenId] || []); }
  function ausgabe(text) { var l = S.wurzel() && S.wurzel().querySelector('.lw-schau-live'); if (l) l.textContent = text; }
  Z.zustand = function () {
    if (!st) return null;
    var n = {}; Object.keys(st.striche).forEach(function (k) { if (st.striche[k].length) n[k] = st.striche[k].length; });
    return { werkzeug: st.werkzeug, farbe: st.farbe[st.werkzeug === 'leucht' ? 'leucht' : 'stift'], breite: BREITEN[st.breite][1], striche: n };
  };
  function anzahl() { var n = 0; Object.keys(st.striche).forEach(function (k) { n += st.striche[k].length; }); return n; }

  function zeichneAlle() {
    if (!st || !st.svg) return;
    st.svg.textContent = '';
    liste().forEach(function (s, i) {
      var e = pfadEl({ d: pfadD(s.punkte, 1, 1), farbe: s.farbe, breite: s.breite, deck: s.deck }); e.setAttribute('data-strich', String(i));
      st.svg.appendChild(e);
    });
  }
  function ort(e) {
    var o = S.ortMm(e), f = S.doc().format;
    return { x: Math.max(0, Math.min(f.b, o.x)), y: Math.max(0, Math.min(f.h, o.y)) };
  }

  /* ---------- Zeichnen und Radieren ---------- */
  function abstand(px, py, p) {
    if (p.length === 2) return Math.hypot(px - p[0], py - p[1]);
    var best = 1e9;
    for (var i = 0; i + 3 < p.length; i += 2) {
      var ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      var t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
      best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
    }
    return best;
  }
  function radiere(p) {
    var l = liste(), px = 8 / (Math.max(0.05, S.massstab()) * 96 / 25.4), weg = false;   // mindestens 8 Bildschirmpunkte Reichweite
    for (var i = l.length - 1; i >= 0; i--) {
      if (abstand(p.x, p.y, l[i].punkte) <= l[i].breite / 2 + Math.max(1.5, px)) { l.splice(i, 1); weg = true; }
    }
    if (weg) zeichneAlle();
  }
  function aktuelleBreite() { return BREITEN[st.breite][1] * (st.werkzeug === 'leucht' ? LEUCHT : 1); }
  function beiAb(e) {
    if (!st || !zeichnet(st.werkzeug)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try { st.tinte.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
    var p = ort(e);
    if (st.werkzeug === 'radierer') { st.zug = { radiert: true, id: e.pointerId }; radiere(p); return; }
    var leucht = st.werkzeug === 'leucht';
    var s = { farbe: st.farbe[leucht ? 'leucht' : 'stift'], breite: aktuelleBreite(), deck: leucht ? DECK_LEUCHT : 1, punkte: [r2(p.x), r2(p.y)] };
    liste().push(s);
    var pe = pfadEl({ d: pfadD(s.punkte, 1, 1), farbe: s.farbe, breite: s.breite, deck: s.deck });
    st.svg.appendChild(pe);
    st.zug = { strich: s, el: pe, id: e.pointerId };
  }
  function beiBewegt(e) {
    if (!st || !st.zug || e.pointerId !== st.zug.id) return;
    e.preventDefault();
    var p = ort(e), z = st.zug;
    if (z.radiert) { radiere(p); return; }
    var q = z.strich.punkte, lx = q[q.length - 2], ly = q[q.length - 1];
    if (Math.hypot(p.x - lx, p.y - ly) < 0.25) return;
    q.push(r2(p.x), r2(p.y));
    z.el.setAttribute('d', pfadD(q, 1, 1));
  }
  function beiAuf(e) {
    if (!st || !st.zug || (e && e.pointerId !== st.zug.id)) return;
    st.zug = null; zeichneAlle();
  }

  /* ---------- Laserpunkt ---------- */
  function beiLaser(e) {
    if (!st || st.werkzeug !== 'laser' || !st.punkt) return;
    var o = S.ortMm(e), f = S.doc().format;
    if (!o || o.x < 0 || o.y < 0 || o.x > f.b || o.y > f.h) { st.punkt.hidden = true; return; }
    st.punkt.hidden = false; st.punkt.style.left = (o.x / f.b * 100) + '%'; st.punkt.style.top = (o.y / f.h * 100) + '%';
  }

  /* ---------- Werkzeug wählen ---------- */
  function setzeWerkzeug(w) {
    if (!st) return;
    st.werkzeug = w || null;
    st.zug = null;
    var wurzel = S.wurzel();
    S.sperreKlick(zeichnet(st.werkzeug));
    wurzel.setAttribute('data-zeichnen', st.werkzeug || 'aus');
    st.tinte.setAttribute('data-aktiv', zeichnet(st.werkzeug) ? st.werkzeug : 'aus');
    if (st.punkt) st.punkt.hidden = true;
    aktualisierePalette();
    S.aktualisiereLeiste();
    ausgabe(st.werkzeug ? NAME[st.werkzeug] + ' ist an. Esc schaltet ihn aus.' : 'Zeiger. Kein Werkzeug ist an.');
  }
  Z.werkzeug = function (w) { if (!st) return false; if (w && !NAME[w]) return false; setzeWerkzeug(w); return true; };
  function umschalten(w) { setzeWerkzeug(st.werkzeug === w ? null : w); }
  function setzeFarbe(f) { var k = st.werkzeug === 'leucht' ? 'leucht' : 'stift'; st.farbe[k] = f; aktualisierePalette(); }
  function setzeBreite(i) { st.breite = i; aktualisierePalette(); }
  function loescheFolie() {
    if (!st) return false;
    var l = liste(); if (!l.length) { ui.toast('Auf dieser Folie ist nichts gezeichnet.', 'hinweis'); return false; }
    st.striche[st.seitenId] = []; zeichneAlle(); ausgabe('Alles auf dieser Folie gelöscht.'); return true;
  }
  Z.loescheFolie = loescheFolie;

  /* ---------- Palette (Farbe, Breite, Löschen) ---------- */
  function baueTechnik() {
    var farbknoepfe = FARBEN.map(function (f) {
      return el('button', { type: 'button', class: 'lw-zeichnen-farbe', 'aria-label': 'Farbe ' + f[1], title: f[1], data: { farbe: f[0] }, style: { background: f[0] }, on: { click: function (e) { e.stopPropagation(); setzeFarbe(f[0]); } } });
    });
    var breitenknoepfe = BREITEN.map(function (b, i) {
      return el('button', { type: 'button', class: 'lw-zeichnen-breite', 'aria-label': 'Breite ' + b[0], title: b[0], data: { breite: String(i) }, on: { click: function (e) { e.stopPropagation(); setzeBreite(i); } } },
        el('span', { 'aria-hidden': 'true', style: { height: (2 + i * 3) + 'px' } }));
    });
    var weg = el('button', { type: 'button', class: 'lw-zeichnen-loeschen', data: { zeichnen: 'loeschen' }, text: 'Alles auf dieser Folie löschen', on: { click: function (e) { e.stopPropagation(); loescheFolie(); } } });
    var farbReihe = el('div', { class: 'lw-zeichnen-reihe', role: 'group', 'aria-label': 'Farbe' }, farbknoepfe);
    var breitReihe = el('div', { class: 'lw-zeichnen-reihe', role: 'group', 'aria-label': 'Breite' }, breitenknoepfe);
    var p = el('div', { class: 'lw-zeichnen-palette', role: 'group', 'aria-label': 'Zeichnen: Farbe und Breite', hidden: 'hidden', 'data-schau-eigen': '1' }, [farbReihe, breitReihe, weg]);
    p._farbe = farbReihe; p._breite = breitReihe;
    return p;
  }
  function aktualisierePalette() {
    var p = st && st.palette; if (!p) return;
    p.hidden = !zeichnet(st.werkzeug);
    var radiert = st.werkzeug === 'radierer';
    p._farbe.hidden = radiert; p._breite.hidden = radiert;
    var f = st.farbe[st.werkzeug === 'leucht' ? 'leucht' : 'stift'];
    Array.prototype.forEach.call(p.querySelectorAll('.lw-zeichnen-farbe'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-farbe') === f ? 'true' : 'false'); });
    Array.prototype.forEach.call(p.querySelectorAll('.lw-zeichnen-breite'), function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-breite') === st.breite ? 'true' : 'false'); });
  }

  /* ---------- Einhängen in die Bühne ---------- */
  S.leiste({ id: 'zeichnen-zeiger', titel: 'Zeiger: kein Zeichenwerkzeug', text: 'Zeiger', aktion: function () { setzeWerkzeug(null); }, gedrueckt: function () { return !!st && !st.werkzeug; } });
  WERKZEUGE.forEach(function (w) {
    S.leiste({ id: 'zeichnen-' + w[0], titel: w[1] + ' (' + w[2] + ')', text: w[1], symbol: w[0] === 'stift' ? 'pinsel' : w[0] === 'leucht' ? 'marker' : null,
      aktion: function () { umschalten(w[0]); }, gedrueckt: function () { return !!st && st.werkzeug === w[0]; } });
  });
  S.menue(function () {
    if (!st) return [];
    var m = [{ text: (st.werkzeug ? '' : '✓ ') + 'Zeiger', aktion: function () { setzeWerkzeug(null); } }];
    WERKZEUGE.forEach(function (w) { m.push({ text: (st.werkzeug === w[0] ? '✓ ' : '') + w[1], kuerzel: w[2], aktion: function () { setzeWerkzeug(w[0]); } }); });
    if (st.werkzeug === 'stift' || st.werkzeug === 'leucht') {
      var f = st.farbe[st.werkzeug === 'leucht' ? 'leucht' : 'stift'];
      m.push('trenner');
      FARBEN.forEach(function (c) { m.push({ text: (c[0] === f ? '✓ ' : '') + 'Farbe: ' + c[1], aktion: function () { setzeFarbe(c[0]); } }); });
      m.push('trenner');
      BREITEN.forEach(function (b, i) { m.push({ text: (st.breite === i ? '✓ ' : '') + 'Breite: ' + b[0], aktion: function () { setzeBreite(i); } }); });
    }
    m.push('trenner');
    m.push({ text: 'Alles auf dieser Folie löschen', gesperrt: liste().length ? null : 'Auf dieser Folie ist nichts gezeichnet.', aktion: loescheFolie });
    return m;
  });
  S.tasten(function (e) {
    if (!st) return false;
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    if (document.querySelector('.lw-schau-uebersicht')) return false;
    var k = e.key;
    if (k === 'Escape') { if (st.werkzeug) { setzeWerkzeug(null); return true; } return false; }
    var w = k.length === 1 ? TASTE[k.toLowerCase()] : null;
    if (!w) return false;
    if (!e.repeat) umschalten(w);
    return true;
  });

  LW.an('schau-start', function () {
    if (st) abbau();
    var doc = S.doc();
    st = { werkzeug: null, farbe: { stift: FARBEN[0][0], leucht: FARBEN[4][0] }, breite: 1, striche: {}, seitenId: null, docId: LW.zustand.doc && LW.zustand.doc.id, zug: null };
    st.tinte = S.ebene('tinte');
    var f = doc.format;
    st.svg = document.createElementNS(NS, 'svg');
    st.svg.setAttribute('class', 'lw-zeichnen-svg'); st.svg.setAttribute('viewBox', '0 0 ' + f.b + ' ' + f.h); st.svg.setAttribute('aria-hidden', 'true'); st.svg.setAttribute('focusable', 'false');
    st.tinte.appendChild(st.svg);
    st.tinte.setAttribute('data-aktiv', 'aus');
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { st.tinte.addEventListener(n, n === 'pointerdown' ? beiAb : n === 'pointermove' ? beiBewegt : beiAuf); });
    var le = S.ebene('laser');
    st.punkt = el('div', { class: 'lw-zeichnen-laser', 'aria-hidden': 'true', hidden: 'hidden' });
    le.appendChild(st.punkt);
    st.palette = baueTechnik();
    S.wurzel().appendChild(st.palette);
    st.wurzel = S.wurzel();
    st.wurzel.addEventListener('pointermove', beiLaser);
    st.wurzel.setAttribute('data-zeichnen', 'aus');
    aktualisierePalette();
    if (anfang) { anfang = false; setzeWerkzeug('stift'); }
  });
  LW.an('schau-folie', function (z) {
    if (!st) return;
    st.zug = null; st.seitenId = z.seitenId; zeichneAlle();
    if (st.punkt) st.punkt.hidden = true;
  });
  function abbau() {
    if (!st) return;
    if (st.wurzel) { st.wurzel.removeEventListener('pointermove', beiLaser); st.wurzel.removeAttribute('data-zeichnen'); }
    if (st.palette && st.palette.parentNode) st.palette.remove();
    st = null;
  }

  /* ---------- Ende: behalten oder verwerfen ---------- */
  LW.an('schau-ende', function () {
    if (!st) return;
    var daten = st.striche, docId = st.docId;
    abbau();
    var sids = Object.keys(daten).filter(function (k) { return daten[k].length; });
    if (!sids.length) return;
    var d = LW.zustand.doc, n = 0;
    sids.forEach(function (k) { n += daten[k].length; });
    var g = d && d.id === docId ? O.grund() : 'Das Dokument ist nicht mehr dasselbe.';
    if (g !== true) {
      ui.toast('Deine Zeichnungen sind verworfen: ' + (LW.zustand.modus !== 'bearbeiten' ? 'Im Modus «Lernende» ändert die Vorführung nichts am Dokument.' : g), 'hinweis');
      return;
    }
    Z.frageBehalten(daten, n, sids);
  });
  Z.frageBehalten = function (daten, n, sids) {
    var entschieden = false, ort = LW.zustand.doc.art === 'praesentation' ? 'Folie' : 'Seite';
    var text = 'Du hast auf ' + sids.length + (sids.length === 1 ? ' ' + ort : ' ' + (ort === 'Folie' ? 'Folien' : 'Seiten')) + ' gezeichnet (' + n + (n === 1 ? ' Strich' : ' Striche') + '). ' +
      'Behalten legt auf jeder dieser ' + (ort === 'Folie' ? 'Folien' : 'Seiten') + ' eine Zeichnung als Objekt ab, das du verschieben, in der Grösse ändern und löschen kannst. Verwerfen (oder Esc) lässt alles, wie es war.';
    ui.dialog({ titel: 'Zeichnungen behalten?', breite: 460, inhalt: el('p', { text: text }), knoepfe: [
      { text: 'Verwerfen', art: 'ghost', id: 'verwerfen', aktion: function () { entschieden = true; ui.toast('Zeichnungen verworfen.', 'hinweis'); } },
      { text: 'Behalten', art: 'haupt', id: 'behalten', aktion: function () { entschieden = true; Z.behalte(daten); } }
    ], beimSchliessen: function () { if (!entschieden) ui.toast('Zeichnungen verworfen.', 'hinweis'); } });
  };
  /* Legt je Folie mit Strichen EIN Rahmen ab, alles in einem Rückgängig-Schritt. daten: { seitenId: [Strich] } */
  Z.behalte = function (daten) {
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc;
    var ids = doc.seiten.map(function (s) { return s.id; }).filter(function (id) { return daten[id] && daten[id].length; });
    if (!ids.length) { ui.toast('Die Folien, auf denen du gezeichnet hast, gibt es nicht mehr.', 'hinweis'); return false; }
    var ok = LW.aendern('Zeichnungen behalten', function (d) {
      d.seiten.forEach(function (s) { if (ids.indexOf(s.id) >= 0) s.rahmen.push(rahmenAus(daten[s.id])); });
    }, { seiten: ids });
    if (ok) ui.toast(ids.length === 1 ? 'Zeichnung behalten. Mit Rückgängig (⌘Z) ist sie wieder weg.' : 'Zeichnungen auf ' + ids.length + ' Folien behalten. Mit Rückgängig (⌘Z) sind alle wieder weg.', 'ok');
    return ok;
  };

  /* ---------- Befehl ---------- */
  LW.befehl('zeichnen.zeigen', {
    titel: 'Zeichnen: Vorführung mit Stift starten', funktion: 'P22',
    aktiv: function () { var d = LW.zustand.doc; return !d ? 'Öffne zuerst ein Dokument.' : LW.zustand.ansicht !== 'editor' ? 'Öffne zuerst das Dokument im Editor.' : !d.seiten.length ? 'Es gibt nichts zu zeigen.' : true; },
    ausfuehren: function (arg) {
      if (S.laeuft()) { if (st) { setzeWerkzeug('stift'); return true; } return false; }
      var merk = (LW.ablage && LW.ablage.gemerkt('schau', {})) || {};
      anfang = true;
      var ok = S.start(Object.assign({ ab: 'aktuell', fassung: merk.fassung === 'alle' ? undefined : 'lern' }, arg || {}));
      if (!ok) anfang = false;
      return ok;
    }
  });
})();
(function () { 'use strict'; window.LW.funktionEcht('P22', 'zeichnen.zeigen'); })();   // belegt durch tests/test_zeichnen.py
