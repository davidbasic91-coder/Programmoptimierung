/* == 13-objekte.js: Objekte auf der Seite (Etappe 4). Rahmentypen, Auswahl, Verschieben, Grösse, Reihenfolge, Ausrichten, Foliennummer, Sprünge. Besitzer: Leitung ==
   Ein Objekt ist ein Rahmen der Seite: { id, typ, x, y, b, h (mm), drehung (Grad), alt, link, fassung, … }. typ 'text' ist der Textrahmen des Kerns,
   alle anderen Typen meldet ein Paket mit LW.rahmentyp an. Die Reihenfolge in seite.rahmen ist die Stapelfolge (hinten zuerst).
   Bewegen darf man alles ausser dem Satzspiegel einer Dokumentseite (rolle 'haupt'). Alle Änderungen laufen über LW.aendern. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var O = LW.objekte = {};

  /* ---------- Rahmentypen ----------
     LW.rahmentyp(name, { name: 'Form', zeichne(rahmen, { doc, bearbeitbar }) -> Element (füllt den Rahmen), text(rahmen) -> reiner Text,
       verhaeltnis: true (Ecken behalten das Seitenverhältnis), minB, minH }) */
  LW.rahmentypen = {};
  /* Spiegeln (K-11a): Felder spiegelH / spiegelV (true oder fehlt). Die Darstellung spiegelt das innere Element des Rahmens um seine Mitte (CSS-Eigenschaft scale,
     lässt transform des Elements unberührt); den Rahmen dreht 10-editor.js danach. Reihenfolge also: erst spiegeln, dann drehen. */
  function spiegelAnwenden(el0, r) {
    if (el0 && el0.style && r && (r.spiegelH || r.spiegelV)) el0.style.scale = (r.spiegelH ? '-1' : '1') + ' ' + (r.spiegelV ? '-1' : '1');
    return el0;
  }
  LW.rahmentyp = function (name, def) {
    if (def && typeof def.zeichne === 'function' && !def.zeichneOhneSpiegel) {
      var z = def.zeichne; def.zeichneOhneSpiegel = z;
      def.zeichne = function (r) { return spiegelAnwenden(z.apply(this, arguments), r); };
    }
    LW.rahmentypen[name] = def;
  };

  /* Freies Bild: { typ: 'bild', medienId, alt, dekorativ } (gehört zum Kern, damit jedes Paket Bilder frei platzieren kann) */
  LW.rahmentyp('bild', {
    name: 'Bild', verhaeltnis: true,
    zeichne: function (r) {
      var img = el('img', { class: 'lw-objekt-bild', alt: r.dekorativ ? '' : (r.alt || ''), draggable: 'false' });
      img.setAttribute('data-medium', r.medienId || '');
      if (LW.medien && r.medienId) LW.medien.hole(r.medienId).then(function (m) { if (m && m.dataUrl) img.src = m.dataUrl; }).catch(function () {});
      return img;
    },
    text: function (r) { return r.alt || ''; }
  });
  LW.neuerBildrahmen = function (medium, x, y, b) {
    var v = medium.hpx && medium.bpx ? medium.hpx / medium.bpx : 0.75;
    return { id: LW.neueId('r'), typ: 'bild', platzhalter: null, rolle: 'frei', bloecke: [], x: x, y: y, b: b, h: LW.rund(b * v), medienId: medium.id, alt: '', dekorativ: false };
  };

  /* ---------- Objekt als Bild (für Exporte und Vorschauen) ----------
     Rahmentypen ausser 'text' und 'bild' liefern def.svg(rahmen, doc) -> eigenständiger SVG-Text (mit xmlns und viewBox; Farben aufgelöst, keine fremden Verweise).
     O.alsPng(rahmen, doc, { ppmm: 8 }) -> Promise<{ dataUrl, bytes: Uint8Array, bpx, hpx, mime }>; für typ 'bild' das Medium selbst (kann JPEG sein). */
  function bytesAus(dataUrl) { var b = atob(dataUrl.split(',')[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  O.svg = function (r, doc) { var def = LW.rahmentypen[r.typ]; return def && def.svg ? def.svg(r, doc || LW.zustand.doc) : null; };
  O.svgZuPng = function (svg, bpx, hpx) {
    return new Promise(function (ja, nein) {
      var img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bpx)); c.height = Math.max(1, Math.round(hpx));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var d = c.toDataURL('image/png'); ja({ dataUrl: d, bytes: bytesAus(d), bpx: c.width, hpx: c.height, mime: 'image/png' });
        } catch (e) { nein(e); }
      };
      img.onerror = function () { nein(new Error('Das Objekt liess sich nicht in ein Bild umrechnen.')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  };
  O.alsPng = function (r, doc, opt) {
    doc = doc || LW.zustand.doc; var ppmm = (opt && opt.ppmm) || 8;
    if (r.typ === 'bild') return LW.medien.hole(r.medienId).then(function (m) {
      if (!m || !m.dataUrl) throw new Error('Bild fehlt.');
      return { dataUrl: m.dataUrl, bytes: bytesAus(m.dataUrl), bpx: m.bpx, hpx: m.hpx, mime: m.typ || (m.dataUrl.slice(5, m.dataUrl.indexOf(';'))) };
    });
    var def = LW.rahmentypen[r.typ];
    if (def && def.male) {   // def.male(rahmen, doc, ctx, b, h): zeichnet in mm auf eine Leinwand (Schriften der Seite sind dort verfügbar)
      try {
        var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(r.b * ppmm)); c.height = Math.max(1, Math.round(r.h * ppmm));
        var ctx = c.getContext('2d'); ctx.scale(ppmm, ppmm); def.male(r, doc, ctx, r.b, r.h);
        var d = c.toDataURL('image/png'); return Promise.resolve({ dataUrl: d, bytes: bytesAus(d), bpx: c.width, hpx: c.height, mime: 'image/png' });
      } catch (e) { return Promise.reject(e); }
    }
    var svg = O.svg(r, doc); if (!svg) return Promise.reject(new Error('Für «' + r.typ + '» gibt es kein Bild.'));
    return O.svgZuPng(svg, r.b * ppmm, r.h * ppmm);
  };

  /* ---------- Finden ---------- */
  O.finde = function (id, doc) {
    doc = doc || LW.zustand.doc; var treffer = null;
    if (doc) doc.seiten.forEach(function (s, si) { (s.rahmen || []).forEach(function (r, i) { if (r.id === id) treffer = { rahmen: r, seite: s, si: si, index: i }; }); });
    return treffer;
  };
  O.beweglich = function (r, doc) { doc = doc || LW.zustand.doc; return !!r && !(r.rolle === 'haupt' && doc && doc.art === 'dokument'); };
  function bearbeitbar() { return !LW.gesperrt(); }
  O.grund = function () {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument.';
    return LW.gesperrt() || true;
  };

  /* ---------- Reine Logik der Objekt-Grundfunktionen (ohne DOM; Test: material-bau/werkzeug/test-objekte.js) ----------
     Gruppe: rahmen.gruppe = 'g_…' (gleiche Id = eine Gruppe, nur auf einer Seite). Sperre: rahmen.gesperrt = true.
     Ablage: eigene Objekt-Ablage (nicht die Zwischenablage des Browsers), siehe O.kopieren / O.einfuegenAblage. */
  var L = O.logik = {};
  L.gesperrt = function (r) { return !!(r && r.gesperrt); };
  L.irgendGesperrt = function (liste) { return (liste || []).some(L.gesperrt); };
  /* Gruppenbaum (K-11b): seite.gruppen[g] = { id, eltern, drehung, spiegelH, spiegelV }. rahmen.gruppe = die Gruppe, in der das Objekt unmittelbar liegt;
     eltern = die Gruppe, in der diese Gruppe liegt (null = oberste). Ohne seite.gruppen (alte Dokumente) ist jede Gruppe oberste, Drehung 0.
     Auswahl und Einheiten rechnen immer mit der obersten Gruppe. Die Geometrie (drehen, skalieren, spiegeln als Ganzes) steht in 13h-gruppen.js. */
  L.gruppeInfo = function (seite, g) { return (g && seite && seite.gruppen && seite.gruppen[g]) || null; };
  L.oberste = function (seite, g) {
    var n = 0;
    while (g) { var i = L.gruppeInfo(seite, g); if (!i || !i.eltern || n++ > 50) return g; g = i.eltern; }
    return g;
  };
  L.seiteZu = function (liste, seite) {   // Seite, auf der die Rahmen liegen (nur gesucht, wenn gruppiert wird)
    if (seite) return seite;
    for (var i = 0; i < (liste || []).length; i++) if (liste[i].gruppe) { var f = O.finde(liste[i].id); return f ? f.seite : null; }
    return null;
  };
  /* ids -> ids plus alle Mitglieder der obersten Gruppen, zu denen sie gehören (Reihenfolge: erst die gegebenen, dann der Rest in Stapelfolge) */
  L.mitGruppen = function (seite, ids) {
    var out = [], gr = {}, alle = (seite && seite.rahmen) || [];
    ids.forEach(function (id) { if (out.indexOf(id) < 0) out.push(id); });
    alle.forEach(function (r) { if (r.gruppe && out.indexOf(r.id) >= 0) gr[L.oberste(seite, r.gruppe)] = 1; });
    alle.forEach(function (r) { if (r.gruppe && gr[L.oberste(seite, r.gruppe)] && out.indexOf(r.id) < 0) out.push(r.id); });
    return out;
  };
  /* Rahmenliste -> Einheiten: eine (oberste) Gruppe oder ein einzelnes Objekt ist je eine Einheit [[r, r], [r], …] */
  L.einheiten = function (liste, seite) {
    var out = [], idx = {}; seite = L.seiteZu(liste, seite);
    liste.forEach(function (r) {
      if (r.gruppe) { var g = L.oberste(seite, r.gruppe); if (idx[g] == null) { idx[g] = out.length; out.push([r]); } else out[idx[g]].push(r); }
      else out.push([r]);
    });
    return out;
  };
  L.kasten = function (liste) {   // Rechteck um die Rahmen (ohne Drehung)
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    liste.forEach(function (r) { x1 = Math.min(x1, r.x); y1 = Math.min(y1, r.y); x2 = Math.max(x2, r.x + r.b); y2 = Math.max(y2, r.y + r.h); });
    return { x: x1, y: y1, b: x2 - x1, h: y2 - y1 };
  };
  L.huellKasten = function (liste) {   // Rechteck um die Rahmen mit Drehung
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    liste.forEach(function (r) { var h = huelle(r, r); x1 = Math.min(x1, h.x); y1 = Math.min(y1, h.y); x2 = Math.max(x2, h.x + h.b); y2 = Math.max(y2, h.y + h.h); });
    return { x: x1, y: y1, b: x2 - x1, h: y2 - y1 };
  };
  /* Gummiband: Ids aller Rahmen der Seite, die das Rechteck berühren (auch nur ein Rand). filter(r) -> false schliesst aus. */
  L.beruehrt = function (seite, rect, filter) {
    var out = [];
    ((seite && seite.rahmen) || []).forEach(function (r) {
      if (filter && !filter(r)) return;
      var h = huelle(r, r);
      if (h.x <= rect.x + rect.b && h.x + h.b >= rect.x && h.y <= rect.y + rect.h && h.y + h.h >= rect.y) out.push(r.id);
    });
    return out;
  };
  /* Gemeinsames Skalieren (Eckgriff 'nw' | 'ne' | 'se' | 'sw'), immer im Verhältnis. starts: [{ id, x, y, b, h }], box: Hülle der Starts.
     Gegenüberliegende Ecke bleibt stehen. -> [{ id, x, y, b, h }] (halbe Millimeter) */
  L.skaliere = function (starts, box, griff, dx, dy, mindest) {
    var nb = box.b + (griff.indexOf('e') >= 0 ? dx : -dx), nh = box.h + (griff.indexOf('s') >= 0 ? dy : -dy);
    var fb = nb / box.b, fh = nh / box.h, f = Math.abs(fb - 1) >= Math.abs(fh - 1) ? fb : fh;   // die Achse mit der grösseren Bewegung bestimmt den Faktor
    var fmin = Math.max((mindest || 3) / box.b, (mindest || 3) / box.h);
    if (!(f > fmin)) f = fmin;
    var ax = griff.indexOf('w') >= 0 ? box.x + box.b : box.x, ay = griff.indexOf('n') >= 0 ? box.y + box.h : box.y;
    return starts.map(function (s) {
      var cx = ax + f * (s.x + s.b / 2 - ax), cy = ay + f * (s.y + s.h / 2 - ay), b = s.b * f, h = s.h * f;
      return { id: s.id, x: mm(cx - b / 2), y: mm(cy - h / 2), b: mm(b), h: mm(h) };
    });
  };
  /* Drehung aus Mausstellung: start = Drehung vorher, a0/a1 = Winkel (Bogenmass) der Maus zur Objektmitte beim Anfassen / jetzt. shift: 15°-Schritte. -> Grad 0 ≤ d < 360 */
  L.winkel = function (start, a0, a1, shift) {
    var d = start + (a1 - a0) * 180 / Math.PI;
    if (shift) d = Math.round(d / 15) * 15; else d = Math.round(d * 10) / 10;
    d = Math.round((((d % 360) + 360) % 360) * 10) / 10;   // auf Zehntel, ohne Rechenrauschen in der Anzeige
    return d >= 359.95 ? 0 : d;
  };
  /* Gruppieren: Ohne seite flach wie früher (alle bekommen dieselbe Id). Mit seite (so ruft es O.gruppieren): Objekte ohne Gruppe kommen in die neue Gruppe,
     jede schon vorhandene oberste Gruppe der Auswahl wird deren Kind (eltern), so entsteht der Baum. */
  L.gruppenEintrag = function (seite, g) {   // Eintrag holen, bei alten Dokumenten mit Vorgaben anlegen
    if (!seite.gruppen) seite.gruppen = {};
    if (!seite.gruppen[g]) seite.gruppen[g] = { id: g, eltern: null, drehung: 0, spiegelH: false, spiegelV: false };
    return seite.gruppen[g];
  };
  L.gruppieren = function (liste, gruppenId, seite) {
    seite = L.seiteZu(liste, seite);
    if (!seite) { liste.forEach(function (r) { r.gruppe = gruppenId; }); return liste.length; }
    var tops = {}; liste.forEach(function (r) { if (r.gruppe) tops[L.oberste(seite, r.gruppe)] = 1; });
    L.gruppenEintrag(seite, gruppenId);
    Object.keys(tops).forEach(function (t) { L.gruppenEintrag(seite, t).eltern = gruppenId; });
    liste.forEach(function (r) { if (!r.gruppe) r.gruppe = gruppenId; });
    return liste.length;
  };
  /* Einträge ohne Mitglied und ohne Untergruppe fallen weg; ein Eintrag mit fehlender Elterngruppe wird oberste; leere Sammlung fällt weg */
  L.bereinige = function (seite) {
    if (!seite || !seite.gruppen) return;
    var g = seite.gruppen, weiter = true;
    while (weiter) {
      weiter = false;
      Object.keys(g).forEach(function (k) {
        var hat = (seite.rahmen || []).some(function (r) { return r.gruppe === k; }) || Object.keys(g).some(function (q) { return q !== k && g[q].eltern === k; });
        if (!hat) { delete g[k]; weiter = true; }
      });
    }
    Object.keys(g).forEach(function (k) { if (g[k].eltern && !g[g[k].eltern]) g[k].eltern = null; });
    if (!Object.keys(g).length) delete seite.gruppen;
  };
  /* Aufheben: Ist von einer obersten Gruppe die ganze Gruppe gewählt, fällt diese eine Ebene weg (Kinder behalten ihre Lage, eine innere Gruppe wird oberste).
     Ist nur ein Teil gewählt (Mitglied einzeln gewählt), verlassen die gewählten Objekte ihre Gruppe. -> Anzahl der betroffenen Objekte (mindestens 1 je aufgelöste Gruppe) */
  L.aufheben = function (liste, seite) {
    seite = L.seiteZu(liste, seite);
    var n = 0, alle = seite ? seite.rahmen : liste, tops = {};
    liste.forEach(function (r) { if (r.gruppe) tops[L.oberste(seite, r.gruppe)] = 1; });
    Object.keys(tops).forEach(function (t) {
      var mit = alle.filter(function (r) { return r.gruppe && L.oberste(seite, r.gruppe) === t; });
      if (mit.every(function (r) { return liste.indexOf(r) >= 0; })) {
        var k = 0;
        mit.forEach(function (r) { if (r.gruppe === t) { delete r.gruppe; k++; } });
        if (seite && seite.gruppen) {
          Object.keys(seite.gruppen).forEach(function (q) { if (seite.gruppen[q].eltern === t) seite.gruppen[q].eltern = null; });
          delete seite.gruppen[t];
        }
        n += k || 1;
      } else mit.forEach(function (r) { if (liste.indexOf(r) >= 0) { delete r.gruppe; n++; } });
    });
    L.bereinige(seite);
    return n;
  };
  /* Spiegeln (K-11a): jedes Objekt für sich, an seiner eigenen Mitte. achse 'h' = links/rechts tauschen, 'v' = oben/unten. Textrahmen und andere Typen: nicht.
     Ein gedrehtes Objekt wird als Ganzes auf dem Bildschirm gespiegelt (Drehung d wird zu -d), zweimal spiegeln gibt den Ausgang zurück.
     K-11b: Eine Gruppe (Einheit mit mehreren Objekten) spiegelt als Ganzes um die Mitte ihres Gruppenrahmens (L.spiegeleGruppe, 13h-gruppen.js). */
  L.spiegelbar = function (r) { return !!r && (r.typ === 'bild' || r.typ === 'form'); };
  L.spiegelGrund = function (liste) {
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].typ === 'text') return 'Text lässt sich nicht spiegeln, er wäre nicht mehr lesbar.';
      if (!L.spiegelbar(liste[i])) return 'Dieses Objekt lässt sich nicht spiegeln. Spiegeln geht bei Bildern und Formen.';
    }
    return true;
  };
  L.spiegele = function (liste, achse, seite) {
    var f = achse === 'v' ? 'spiegelV' : 'spiegelH';
    L.einheiten(liste, seite).forEach(function (u) {
      if (u.length > 1 && L.spiegeleGruppe) { L.spiegeleGruppe(L.seiteZu(u, seite), u, achse); return; }
      u.forEach(function (r) {
        if (r[f]) delete r[f]; else r[f] = true;
        var d = (360 - ((+r.drehung || 0) % 360)) % 360; if (d) r.drehung = d; else delete r.drehung;
      });
    });
  };
  /* 90° im Uhrzeigersinn; eine Gruppe dreht als Ganzes um die Mitte ihres Gruppenrahmens (und merkt sich die Drehung, 13h-gruppen.js) */
  L.drehe90 = function (liste, seite) {
    L.einheiten(liste, seite).forEach(function (u) {
      if (u.length > 1 && L.dreheGruppe) { L.dreheGruppe(L.seiteZu(u, seite), u, 90); return; }
      u.forEach(function (r) {
        var d = (((+r.drehung || 0) + 90) % 360 + 360) % 360; if (d) r.drehung = d; else delete r.drehung;
      });
    });
  };
  L.versetze = function (einheit, dx, dy) { einheit.forEach(function (r) { if (dx) r.x = mm(r.x + dx); if (dy) r.y = mm(r.y + dy); }); };
  /* Ausrichten, Gruppen als Ganzes. bezug 'seite' | 'auswahl' */
  L.ausrichte = function (liste, art, bezug, format) {
    var ein = L.einheiten(liste), boxen = ein.map(L.kasten), x0 = 0, y0 = 0, x1 = format.b, y1 = format.h;
    if (bezug === 'auswahl') {
      x0 = Math.min.apply(null, boxen.map(function (k) { return k.x; })); y0 = Math.min.apply(null, boxen.map(function (k) { return k.y; }));
      x1 = Math.max.apply(null, boxen.map(function (k) { return k.x + k.b; })); y1 = Math.max.apply(null, boxen.map(function (k) { return k.y + k.h; }));
    }
    ein.forEach(function (u, i) {
      var k = boxen[i], dx = 0, dy = 0;
      if (art === 'links') dx = x0 - k.x; else if (art === 'rechts') dx = x1 - (k.x + k.b); else if (art === 'mitte') dx = (x0 + x1) / 2 - (k.x + k.b / 2);
      else if (art === 'oben') dy = y0 - k.y; else if (art === 'unten') dy = y1 - (k.y + k.h); else if (art === 'zentrum') dy = (y0 + y1) / 2 - (k.y + k.h / 2);
      L.versetze(u, dx, dy);
    });
  };
  /* Gleichmässig verteilen (Einheiten, mindestens drei). richtung 'h' | 'v' -> false, wenn zu wenige */
  L.verteile = function (liste, richtung) {
    var a = richtung === 'v' ? 'y' : 'x', g = richtung === 'v' ? 'h' : 'b';
    var ein = L.einheiten(liste).map(function (u) { return { u: u, k: L.kasten(u) }; }).sort(function (p, q) { return p.k[a] - q.k[a]; });
    if (ein.length < 3) return false;
    var start = ein[0].k[a], ende = ein[ein.length - 1].k[a] + ein[ein.length - 1].k[g];
    var summe = ein.reduce(function (s, e) { return s + e.k[g]; }, 0), luecke = (ende - start - summe) / (ein.length - 1), pos = start;
    ein.forEach(function (e) { var d = pos - e.k[a]; if (a === 'x') L.versetze(e.u, d, 0); else L.versetze(e.u, 0, d); pos += e.k[g] + luecke; });
    return true;
  };
  /* Lage und Grösse (werte: x, y, b, h, drehung). Eine Gruppe wird als Ganzes gesetzt (Mitglieder skaliert), ohne Drehung. */
  L.setze = function (liste, werte, format) {
    L.einheiten(liste).forEach(function (u) {
      var k = L.kasten(u), n = { x: k.x, y: k.y, b: k.b, h: k.h };
      ['x', 'y', 'b', 'h'].forEach(function (z) { if (werte[z] != null && isFinite(+werte[z])) n[z] = LW.rund(+werte[z]); });
      n.x = Math.max(-n.b + 2, Math.min(n.x, format.b - 2)); n.y = Math.max(-n.h + 2, Math.min(n.y, format.h - 2));   // mindestens 2 mm bleiben auf der Seite
      n.b = Math.max(2, Math.min(n.b, format.b * 2)); n.h = Math.max(2, Math.min(n.h, format.h * 2));
      if (u.length === 1) {
        var r = u[0]; r.x = n.x; r.y = n.y; r.b = n.b; r.h = n.h;
        if (werte.drehung != null && isFinite(+werte.drehung)) { var d = ((+werte.drehung % 360) + 360) % 360; if (d) r.drehung = d; else delete r.drehung; }
      } else {
        var sx = k.b > 0 ? n.b / k.b : 1, sy = k.h > 0 ? n.h / k.h : 1;
        u.forEach(function (r) { r.x = LW.rund(n.x + (r.x - k.x) * sx); r.y = LW.rund(n.y + (r.y - k.y) * sy); r.b = LW.rund(r.b * sx); r.h = LW.rund(r.h * sy); });
      }
    });
  };
  /* Tiefe Kopie eines Rahmens (JSON). Ein verketteter Textrahmen (r.story) wird dabei ein eigener, NICHT verketteter Einzelrahmen mit dem sichtbaren Text
     des Originals: rahmen.bloecke ist bei Ketten eine nicht aufzählbare Ansicht (06b-story.js) und käme sonst nicht mit; story fällt weg.
     doc: nur nötig, wenn die Ansicht fehlt (dann LW.story.anteil(doc, r)). */
  L.kopieRahmen = function (r, doc) {
    var k = JSON.parse(JSON.stringify(r));
    if (r.story) {
      var bl = r.bloecke;
      if (!Array.isArray(bl) && LW.story && LW.story.anteil) { var d = doc || LW.zustand.doc; try { bl = d && d.stories ? LW.story.anteil(d, r) : []; } catch (e) { bl = []; } }
      delete k.story; k.bloecke = JSON.parse(JSON.stringify(Array.isArray(bl) ? bl : []));
    }
    return k;
  };
  /* Kopien von Rahmen mit neuen Ids (Gruppen bekommen neue Gruppen-Ids, Medien-Ids über opt.medien umgehängt).
     opt: { dx, dy (mm), neueId(praefix), bloecke(arr) (neue Block-Ids vergeben), medien { alt: neu }, format { b, h } (hält mindestens 2 mm auf der Seite),
            gruppen (seite.gruppen der Quelle, damit Drehung und Verschachtelung mitkommen), doc }
     Die Liste trägt .karte (alt -> neu) und .gruppen (neue Einträge für seite.gruppen des Ziels, mit L.gruppenUebernehmen eintragen). */
  L.klone = function (liste, opt) {
    opt = opt || {};
    var nid = opt.neueId || function (p) { return p + '_' + Math.random().toString(36).slice(2, 9); }, gk = {}, karte = {}, med = opt.medien || {};
    var out = liste.map(function (r) {
      var k = L.kopieRahmen(r, opt.doc); k.id = nid('r'); karte[r.id] = k.id;
      if (k.gruppe) { if (!gk[k.gruppe]) gk[k.gruppe] = nid('g'); k.gruppe = gk[k.gruppe]; }
      if (opt.dx || opt.dy) { k.x = mm(r.x + (opt.dx || 0)); k.y = mm(r.y + (opt.dy || 0)); }
      if (opt.format) { k.x = Math.max(-k.b + 2, Math.min(k.x, opt.format.b - 2)); k.y = Math.max(-k.h + 2, Math.min(k.y, opt.format.h - 2)); }
      if (k.platzhalter) { k.platzhalter = null; k.rolle = 'frei'; }
      if (k.medienId && med[k.medienId]) k.medienId = med[k.medienId];
      if (k.posterId && med[k.posterId]) k.posterId = med[k.posterId];
      if (Array.isArray(k.bloecke)) {
        k.bloecke.forEach(function (b) { if (b && b.medienId && med[b.medienId]) b.medienId = med[b.medienId]; });
        if (opt.bloecke) opt.bloecke(k.bloecke);
      }
      return k;
    });
    out.karte = karte;
    var quelle = opt.gruppen;
    if (quelle) {
      Object.keys(gk).forEach(function (g) {   // Vorfahren mitnehmen
        var q = quelle[g], n = 0;
        while (q && q.eltern && n++ < 50) { if (!gk[q.eltern]) gk[q.eltern] = nid('g'); q = quelle[q.eltern]; }
      });
      Object.keys(gk).forEach(function (g) {
        var q = quelle[g]; if (!q) return;
        if (!out.gruppen) out.gruppen = {};
        out.gruppen[gk[g]] = { id: gk[g], eltern: q.eltern && gk[q.eltern] ? gk[q.eltern] : null, drehung: +q.drehung || 0, spiegelH: !!q.spiegelH, spiegelV: !!q.spiegelV };
      });
    }
    return out;
  };
  L.gruppenUebernehmen = function (seite, kl) {   // Gruppen-Einträge einer Kopie in seite.gruppen des Ziels
    if (!seite || !kl || !kl.gruppen) return;
    if (!seite.gruppen) seite.gruppen = {};
    Object.keys(kl.gruppen).forEach(function (g) { seite.gruppen[g] = kl.gruppen[g]; });
  };
  /* Die Einträge von seite.gruppen, die die Rahmen brauchen (samt Vorfahren): für die Objekt-Ablage */
  L.gruppenAuszug = function (seite, liste) {
    var out = null;
    liste.forEach(function (r) {
      var g = r.gruppe, n = 0;
      while (g && seite && seite.gruppen && seite.gruppen[g] && n++ < 50) { if (!out) out = {}; out[g] = JSON.parse(JSON.stringify(seite.gruppen[g])); g = seite.gruppen[g].eltern; }
    });
    return out;
  };
  L.medienIds = function (liste) {
    var ids = {};
    liste.forEach(function (r) {
      if (r.medienId) ids[r.medienId] = 1; if (r.posterId) ids[r.posterId] = 1;
      (r.bloecke || []).forEach(function (b) { if (b && b.medienId) ids[b.medienId] = 1; });
    });
    return Object.keys(ids);
  };
  /* Einfügen aus der Ablage: gleiche Seite +5 mm (nicht nach Ausschneiden), andere Seite an gleicher Stelle, original: nie Versatz */
  L.ablageKlone = function (ab, ziel, opt) {
    opt = opt || {};
    var v = (!opt.original && ab.seiteId === ziel.seiteId && !ab.ausgeschnitten) ? 5 : 0;
    return L.klone(ab.rahmen, { dx: v, dy: v, neueId: opt.neueId, bloecke: opt.bloecke, medien: opt.medien, format: ziel.format, gruppen: ab.gruppen });
  };

  /* ---------- Auswahl ---------- */
  var wahl = [], wahlSeite = null, einzelnId = null;   // einzelnId: Mitglied einer Gruppe, das per Doppelklick einzeln gewählt wurde
  O.gewaehlt = function () { return wahl.slice(); };
  O.gewaehlteRahmen = function () { return wahl.map(function (id) { var f = O.finde(id); return f && f.rahmen; }).filter(Boolean); };
  O.seitenId = function () { return wahl.length ? wahlSeite : null; };
  O.einheiten = function () { return L.einheiten(O.gewaehlteRahmen()); };   // Gruppen zählen als ein Objekt
  /* Meldet (Hinweis), wenn eines der Objekte gesperrt ist. -> true = gesperrt, nichts tun */
  O.sperreMeldet = function (liste, verb) {
    if (!L.irgendGesperrt(liste)) return false;
    ui.toast('Gesperrt: Das Objekt kann nicht ' + (verb || 'geändert') + ' werden. Entsperren: Rechtsklick oder ⌥⌘L.', 'hinweis');
    return true;
  };
  /* ids wählen. Gruppen werden immer ganz gewählt, ausser opt.einzeln (ein Mitglied allein). */
  O.waehle = function (ids, opt) {
    ids = (Array.isArray(ids) ? ids : [ids]).filter(Boolean);
    var gut = [], sid = null;
    ids.forEach(function (id) { var f = O.finde(id); if (f && O.beweglich(f.rahmen) && (!sid || sid === f.seite.id)) { sid = f.seite.id; if (gut.indexOf(id) < 0) gut.push(id); } });
    if (gut.length && !(opt && opt.einzeln)) gut = L.mitGruppen(O.finde(gut[0]).seite, gut);
    einzelnId = opt && opt.einzeln && gut.length === 1 ? gut[0] : null;
    wahl = gut; wahlSeite = sid;
    if (sid) LW.zustand.seitenId = sid;
    zeichneGriffe(opt && opt.fokus === false ? false : true);
    LW.melde('objekt-auswahl'); LW.melde('auswahl');
    return gut.length > 0;
  };
  O.abwaehlen = function () {
    if (!wahl.length) return;
    var a = document.activeElement, hatte = !!(a && a.classList && a.classList.contains('lw-griff-kasten')), sEl = hatte ? a.closest('.lw-seite') : null;
    wahl = []; wahlSeite = null; einzelnId = null; zeichneGriffe(false);
    if (hatte) { var b = document.getElementById('lw-seiten'); if (b) { if (!b.hasAttribute('tabindex')) b.setAttribute('tabindex', '-1'); b.focus({ preventScroll: true }); } }   // Fokus bleibt im Arbeitsbereich (Tab führt weiter)
 LW.melde('objekt-auswahl'); LW.melde('auswahl'); };

  /* ---------- Griffe (liegen über der Seite, gehören nicht zum Inhalt) ---------- */
  var ECKEN = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  function raeumeGriffe() { Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-griffe'), function (g) { g.remove(); }); }
  function zeichneGriffe(mitFokus) {
    raeumeGriffe();
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-rahmen.ist-objekt-gewaehlt'), function (r) { r.classList.remove('ist-objekt-gewaehlt'); });
    if (!wahl.length || !bearbeitbar()) return;
    var sEl = E.seiteEl(wahlSeite); if (!sEl) { wahl = []; wahlSeite = null; return; }
    wahl = wahl.filter(function (id) { return !!O.finde(id); });
    if (!wahl.length) { wahlSeite = null; return; }
    var lage = el('div', { class: 'lw-griffe lw-beigabe', contenteditable: 'false' }), liste = [];
    wahl.forEach(function (id, n) {
      var f = O.finde(id), r = f.rahmen, typ = LW.rahmentypen[r.typ], zu = L.gesperrt(r);
      liste.push(r);
      var rEl = sEl.querySelector('.lw-rahmen[data-rahmen="' + id + '"]'); if (rEl) rEl.classList.add('ist-objekt-gewaehlt');
      var name = r.typ === 'text' ? 'Textrahmen' : (typ && typ.name) || 'Objekt';
      var k = el('div', { class: 'lw-griff-kasten' + (zu ? ' ist-gesperrt' : '') + (r.gruppe ? ' ist-gruppe' : ''), tabindex: n === 0 ? '0' : '-1', role: 'group', data: { objekt: id },
        'aria-label': name + (r.gruppe ? ' (in einer Gruppe)' : '') + (zu ? ' (gesperrt)' : '') + ' gewählt. Pfeiltasten verschieben, Entf löscht, Enter bearbeitet, Esc hebt die Auswahl auf.',
        style: { left: r.x + 'mm', top: r.y + 'mm', width: r.b + 'mm', height: r.h + 'mm', transform: +r.drehung ? 'rotate(' + (+r.drehung) + 'deg)' : '' } });
      if (wahl.length === 1 && !zu) {
        ECKEN.forEach(function (e) { k.appendChild(el('span', { class: 'lw-griff', data: { griff: e }, 'aria-hidden': 'true' })); });
        k.appendChild(el('span', { class: 'lw-dreh', title: 'Drehen (Umschalt: 15°-Schritte)', 'aria-hidden': 'true' }));
      }
      if (zu) k.appendChild(el('span', { class: 'lw-schloss', title: 'Gesperrt: lässt sich nicht verschieben, skalieren, drehen oder löschen. Text bleibt bearbeitbar.', 'aria-hidden': 'true' }, [ui.sym('schloss')]));
      lage.appendChild(k);
    });
    if (wahl.length > 1 && !L.irgendGesperrt(liste)) {   // Mehrfachauswahl: gemeinsamer Rahmen mit Eckgriffen (proportional skalieren)
      var ga = L.gruppenAuswahl ? L.gruppenAuswahl(liste, LW.seite(wahlSeite)) : null, gk;
      if (ga) {   // genau eine Gruppe (K-11b): Gruppenrahmen in den Achsen der Gruppe, mit allen acht Griffen und dem Drehgriff
        var kk = ga.kasten;
        gk = el('div', { class: 'lw-griff-kasten lw-griff-gemeinsam lw-griff-gruppe', tabindex: '-1', data: { gemeinsam: '1', gruppe: '1' }, 'aria-hidden': 'true',
          style: { left: (kk.cx - kk.b / 2) + 'mm', top: (kk.cy - kk.h / 2) + 'mm', width: kk.b + 'mm', height: kk.h + 'mm', transform: ga.theta ? 'rotate(' + ga.theta + 'deg)' : '' } });
        ECKEN.forEach(function (e) { gk.appendChild(el('span', { class: 'lw-griff', data: { griff: e }, 'aria-hidden': 'true' })); });
        gk.appendChild(el('span', { class: 'lw-dreh', title: 'Gruppe drehen (Umschalt: 15°-Schritte)', 'aria-hidden': 'true', style: { pointerEvents: 'auto' } }));
      } else {
        var hk = L.huellKasten(liste);
        gk = el('div', { class: 'lw-griff-kasten lw-griff-gemeinsam', tabindex: '-1', data: { gemeinsam: '1' }, 'aria-hidden': 'true',
          style: { left: hk.x + 'mm', top: hk.y + 'mm', width: hk.b + 'mm', height: hk.h + 'mm' } });
        /* F451: wie bei der Gruppe alle acht Griffe und der Drehgriff, aber ohne zu gruppieren (nichts im Modell ausser Lage, Grösse und Drehung der Objekte) */
        ECKEN.forEach(function (e) { gk.appendChild(el('span', { class: 'lw-griff', data: { griff: e }, 'aria-hidden': 'true' })); });
        gk.appendChild(el('span', { class: 'lw-dreh', title: 'Auswahl drehen (Umschalt: 15°-Schritte)', 'aria-hidden': 'true', style: { pointerEvents: 'auto' } }));
      }
      lage.appendChild(gk);
    }
    sEl.appendChild(lage);
    if (mitFokus && !(ui.dialogOffen && ui.dialogOffen())) { var erst = lage.querySelector('.lw-griff-kasten'); if (erst) erst.focus({ preventScroll: true }); }
  }
  var anfTimer = null, anfRaf = 0;
  function planeAnfasser() { if (!anfRaf) anfRaf = requestAnimationFrame(function () { anfRaf = 0; zeichneAnfasser(); }); }
  /* Kleiner Anfasser am Textrahmen, in dem die Schreibmarke steht (Folien und freie Textrahmen) */
  function zeichneAnfasser() {
    clearTimeout(anfTimer); if (anfRaf) { cancelAnimationFrame(anfRaf); anfRaf = 0; }   // ein Lauf genügt, egal wer ihn angestossen hat
    var alte = document.getElementsByClassName('lw-anfasser');   // lebende Liste (schnell, ohne Selektor über das ganze Dokument)
    while (alte.length) alte[0].remove();
    if (!bearbeitbar() || wahl.length) return;
    var sl = window.getSelection && window.getSelection(); if (!sl || !sl.rangeCount) return;   // ohne Schreibmarke gibt es keinen Anfasser
    var a = E.auswahl ? E.auswahl() : null; if (!a || !a.rahmenId) return;
    var f = O.finde(a.rahmenId); if (!f || !O.beweglich(f.rahmen)) return;
    var sEl = E.seiteEl(f.seite.id); if (!sEl) return;
    var b = el('button', { type: 'button', class: 'lw-anfasser lw-beigabe', contenteditable: 'false', title: 'Rahmen wählen (Esc): verschieben, Grösse ändern, ausrichten', 'aria-label': 'Rahmen wählen',
      data: { anfasser: f.rahmen.id }, style: { left: f.rahmen.x + 'mm', top: f.rahmen.y + 'mm' } }, [el('span', { 'aria-hidden': 'true', text: '⠿' })]);
    sEl.appendChild(b);
  }

  /* ---------- Ändern ---------- */
  function mm(z) { return Math.round(z * 2) / 2; }   // auf halbe Millimeter
  O.aendere = function (titel, fn, ids) {
    ids = ids || wahl.slice();
    var sid = null; ids.forEach(function (id) { var f = O.finde(id); if (f) sid = f.seite.id; });
    if (!sid) return false;
    var ok = LW.aendern(titel, function (doc) {
      var liste = ids.map(function (id) { var f = O.finde(id, doc); return f && f.rahmen; }).filter(Boolean);
      fn(liste, doc, LW.seite(sid));
    }, { seiten: [sid] });
    return ok;
  };
  /* Rahmen auf die aktuelle Seite legen und wählen. rahmen ohne x/y kommt in die Mitte. */
  O.einfuegen = function (rahmen, opt) {
    opt = opt || {};
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var sid = opt.seitenId || LW.zustand.seitenId, doc0 = LW.zustand.doc;
    if (!LW.seite(sid)) sid = doc0.seiten[0].id;
    if (!rahmen.id) rahmen.id = LW.neueId('r');
    if (rahmen.platzhalter === undefined) rahmen.platzhalter = null;
    if (!rahmen.rolle) rahmen.rolle = 'frei';
    if (!Array.isArray(rahmen.bloecke)) rahmen.bloecke = [];   // jeder Rahmen hat bloecke (bei Objekten leer), damit alter Code nicht stolpert
    if (rahmen.x == null) rahmen.x = mm((doc0.format.b - rahmen.b) / 2);
    if (rahmen.y == null) rahmen.y = mm((doc0.format.h - rahmen.h) / 2);
    var ok = LW.aendern(opt.titel || 'Objekt einfügen', function (doc) { LW.seite(sid).rahmen.push(rahmen); }, { seiten: [sid] });
    if (ok) O.waehle([rahmen.id]);
    return ok ? rahmen.id : false;
  };
  O.loeschen = function (stumm) {
    if (!wahl.length) return false;
    if (O.sperreMeldet(O.gewaehlteRahmen(), 'gelöscht')) return false;
    var ids = wahl.slice(), n = ids.length;
    var ok = O.aendere(n === 1 ? 'Objekt löschen' : n + ' Objekte löschen', function (liste, doc, seite) {
      seite.rahmen = seite.rahmen.filter(function (r) { return ids.indexOf(r.id) < 0; });
      L.bereinige(seite);
      if (LW.dossier) LW.dossier.raeumeFussnoten(doc);
    }, ids);
    if (ok) { wahl = []; wahlSeite = null; einzelnId = null; zeichneGriffe(false); LW.melde('objekt-auswahl'); var gt = (n === 1 ? 'Objekt' : n + ' Objekte') + ' gelöscht.'; if (stumm) return ok; if (ui.geloescht) ui.geloescht(gt); else ui.toast(gt + ' Mit ⌘Z holst du ' + (n === 1 ? 'es' : 'sie') + ' zurück.', 'ok'); }
    return ok;
  };
  O.duplizieren = function () {
    if (!wahl.length) return false;
    var ids = wahl.slice(), neue = [];
    var ok = O.aendere('Duplizieren', function (liste, doc, seite) {
      var kl = L.klone(seite.rahmen.filter(function (x) { return liste.indexOf(x) >= 0; }), { dx: 5, dy: 5, neueId: LW.neueId, doc: doc, gruppen: seite.gruppen, bloecke: function (b) { if (LW.dossier) LW.dossier.neueIds(b, doc); } });   // Gruppen bleiben Gruppen (neue Gruppen-Id), Verkettete Textrahmen werden Einzelrahmen mit dem sichtbaren Text
      kl.forEach(function (k) { seite.rahmen.push(k); neue.push(k.id); });
      L.gruppenUebernehmen(seite, kl);
    }, ids);
    if (ok) O.waehle(neue);
    return ok;
  };
  /* art: 'vorn' | 'hinten' | 'vor' | 'zurueck' */
  O.reihenfolge = function (art) {
    if (!wahl.length) return false;
    var ids = wahl.slice();
    var ok = O.aendere({ vorn: 'Ganz nach vorn', hinten: 'Ganz nach hinten', vor: 'Eine Ebene nach vorn', zurueck: 'Eine Ebene nach hinten' }[art] || 'Reihenfolge', function (liste, doc, seite) {
      var a = seite.rahmen, gew = a.filter(function (r) { return ids.indexOf(r.id) >= 0; }), rest = a.filter(function (r) { return ids.indexOf(r.id) < 0; });
      if (art === 'vorn') seite.rahmen = rest.concat(gew);
      else if (art === 'hinten') seite.rahmen = gew.concat(rest);
      else {
        var i, t;
        if (art === 'vor') { for (i = a.length - 2; i >= 0; i--) if (ids.indexOf(a[i].id) >= 0 && ids.indexOf(a[i + 1].id) < 0) { t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
        else { for (i = 1; i < a.length; i++) if (ids.indexOf(a[i].id) >= 0 && ids.indexOf(a[i - 1].id) < 0) { t = a[i]; a[i] = a[i - 1]; a[i - 1] = t; } }
      }
    }, ids);
    if (ok) zeichneGriffe(true);
    return ok;
  };
  /* Ausrichten. art: 'links' | 'mitte' | 'rechts' | 'oben' | 'zentrum' | 'unten'. bezug: 'seite' | 'auswahl' (Vorgabe: ein Objekt -> Seite, mehrere -> Auswahl) */
  O.ausrichten = function (art, bezug) {
    var liste0 = O.gewaehlteRahmen(); if (!liste0.length) return false;
    if (O.sperreMeldet(liste0, 'ausgerichtet')) return false;
    bezug = bezug || (L.einheiten(liste0).length > 1 ? 'auswahl' : 'seite');   // eine Gruppe zählt als ein Objekt
    var doc0 = LW.zustand.doc;
    var ok = O.aendere('Ausrichten', function (liste) { L.ausrichte(liste, art, bezug, doc0.format); });
    if (ok) zeichneGriffe(true);
    return ok;
  };
  /* Gleiche Abstände. richtung: 'h' | 'v'. Braucht mindestens drei Objekte. */
  O.verteilen = function (richtung) {
    if (O.einheiten().length < 3) { ui.toast('Zum Verteilen braucht es mindestens drei gewählte Objekte (eine Gruppe zählt als eines).', 'hinweis'); return false; }
    if (O.sperreMeldet(O.gewaehlteRahmen(), 'verteilt')) return false;
    var ok = O.aendere('Gleichmässig verteilen', function (liste) { L.verteile(liste, richtung); });
    if (ok) zeichneGriffe(true);
    return ok;
  };
  /* Lage und Grösse in mm setzen: { x, y, b, h, drehung } (fehlende Werte bleiben) */
  O.setze = function (werte, titel) {
    var doc0 = LW.zustand.doc;
    if (O.sperreMeldet(O.gewaehlteRahmen(), 'geändert')) return false;
    var ok = O.aendere(titel || 'Lage und Grösse', function (liste) { L.setze(liste, werte, doc0.format); });
    if (ok) zeichneGriffe(true);
    return ok;
  };

  /* ---------- Maus: wählen, ziehen, Grösse ---------- */
  var zug = null;
  /* Flächenrahmen: deckt die ganze Seite und ist selbst nie ein Auswahlziel. Das ist der Hauptrahmen einer Lernpfad-Seite
     und der gesperrte, seitengrosse «Seitenhintergrund» bei «Frei gestalten» (49-lp-frei.js). */
  function istFlaechenRahmen(r, seite) {
    if (!r || r.typ !== 'text') return false;
    if (r.rolle === 'haupt' && seite && seite.lp) return true;
    var f = LW.zustand.doc && LW.zustand.doc.format;
    return !!(r.gesperrt && r.name === 'Seitenhintergrund' && f && r.b >= f.b - 0.5 && r.h >= f.h - 0.5);
  }
  function pxZuMm(px) { return px / (LW.MM * (LW.zustand.zoom || 1)); }
  function beiMausAb(e) {
    if (e.button !== 0) return;
    var t = e.target.closest ? e.target : e.target.parentNode; if (!t || !t.closest) return;
    var anf = t.closest('.lw-anfasser');
    if (anf && bearbeitbar()) { e.preventDefault(); E.syncAusDom(); O.waehle([anf.getAttribute('data-anfasser')]); starteZug(e, null); return; }
    var griff = t.closest('.lw-griff'), kasten = t.closest('.lw-griff-kasten'), obj = t.closest('.lw-rahmen.lw-objekt:not(.lw-master)'), dh = t.closest('.lw-dreh');
    if (!bearbeitbar()) return;
    if (dh && kasten) { e.preventDefault(); starteDreh(e, kasten); return; }
    if (griff && kasten) { e.preventDefault(); starteZug(e, griff.getAttribute('data-griff'), kasten.hasAttribute('data-gemeinsam')); return; }
    var id = kasten ? kasten.getAttribute('data-objekt') : obj ? obj.getAttribute('data-rahmen') : null;
    if (!id && !kasten) {   // Textrahmen als Mitglied einer Gruppe: Klick wählt die Gruppe (wer schon im Rahmen schreibt, schreibt weiter)
      var tr = t.closest('.lw-rahmen[data-rahmen]:not(.lw-objekt):not(.lw-master)');
      if (tr && document.activeElement !== tr) { var ft = O.finde(tr.getAttribute('data-rahmen')); if (ft && ft.rahmen.gruppe && O.beweglich(ft.rahmen)) id = ft.rahmen.id; }
    }
    if (id) {
      var fid = O.finde(id);
      /* Gesperrter oder einzeln gewählter Textrahmen: ein weiterer Klick geht in den Text */
      if (kasten && !zurAuswahl(e) && wahl.length === 1 && wahl[0] === id && fid && fid.rahmen.typ === 'text' && (L.gesperrt(fid.rahmen) || einzelnId === id)) { e.preventDefault(); schreibeAn(id, e); return; }
      e.preventDefault();
      if (zurAuswahl(e)) {
        var neu;
        if (wahl.indexOf(id) >= 0) { var mit = fid && fid.rahmen.gruppe ? L.mitGruppen(fid.seite, [id]) : [id]; neu = wahl.filter(function (x) { return mit.indexOf(x) < 0; }); }
        else neu = wahl.concat([id]);
        if (neu.length) O.waehle(neu); else O.abwaehlen();
        return;
      }
      if (wahl.indexOf(id) < 0) { E.syncAusDom(); O.waehle([id]); }
      starteZug(e, null);
      return;
    }
    if (t.classList && t.classList.contains('lw-seite') && !kasten) { starteGummi(e, t); return; }   // leere Seitenfläche: Gummiband
    /* Lernpfad-Seite und «Frei gestalten»: Der seitengrosse Rahmen deckt die ganze Seite. Trifft der Klick ihn selbst (nicht einen Baustein darin),
       gilt das als leere Fläche. Ein einfacher Klick ohne Ziehen bleibt, was er war (Schreibmarke): starteGummi setzt kein preventDefault. */
    var flEl = !kasten && t.classList && t.classList.contains('lw-rahmen') && t.hasAttribute('data-rahmen') ? t : null;
    if (flEl) { var ff = O.finde(flEl.getAttribute('data-rahmen')), sEl = flEl.closest('.lw-seite[data-seite]'); if (ff && sEl && istFlaechenRahmen(ff.rahmen, ff.seite)) { starteGummi(e, sEl); return; } }
    if (wahl.length && !t.closest('.lw-griffe')) O.abwaehlen();   // Klick daneben hebt die Auswahl auf
  }
  /* Schreibmarke in den Textrahmen setzen (Auswahl aufheben, Fokus in den Rahmen, Schreibmarke an die Klickstelle) */
  function schreibeAn(id, e) {
    var x = e.clientX, y = e.clientY;
    O.abwaehlen();
    var rEl = document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + id + '"]'); if (!rEl) return;
    rEl.focus({ preventScroll: true });
    try {
      var rg = null;
      if (document.caretRangeFromPoint) rg = document.caretRangeFromPoint(x, y);
      else if (document.caretPositionFromPoint) { var p = document.caretPositionFromPoint(x, y); if (p) { rg = document.createRange(); rg.setStart(p.offsetNode, p.offset); rg.collapse(true); } }
      if (rg && rEl.contains(rg.startContainer)) { var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(rg); }
    } catch (err) { /* Schreibmarke bleibt, wo der Browser sie setzt */ }
  }
  function starteZug(e, griff, gemeinsam) {
    var liste = O.gewaehlteRahmen(); if (!liste.length) return;
    zug = { x: e.clientX, y: e.clientY, griff: griff, bewegt: false, start: liste.map(function (r) { return { id: r.id, x: r.x, y: r.y, b: r.b, h: r.h, typ: r.typ, drehung: r.drehung }; }), jetzt: null, shift: false,
      gemeinsam: !!gemeinsam, zu: L.irgendGesperrt(liste), gemeldet: false };
    if (gemeinsam) zug.box = L.huellKasten(liste);
    if (liste.length > 1 && L.gruppenAuswahl) zug.ga = L.gruppenAuswahl(liste, LW.seite(wahlSeite));   // genau eine Gruppe: Gruppenrahmen (K-11b)
    document.addEventListener('mousemove', beiMausZug, true);
    document.addEventListener('mouseup', beiMausAuf, true);
  }

  /* ---------- Gummiband: Ziehen auf leerer Seitenfläche wählt alle Objekte, die das Rechteck berühren (Umschalt: zur Auswahl) ---------- */
  var gummi = null;
  function starteGummi(e, sEl) {
    var doc = LW.zustand.doc; if (!doc) return;
    var add = zurAuswahl(e) && wahl.length && wahlSeite === sEl.getAttribute('data-seite');
    gummi = { sEl: sEl, sid: sEl.getAttribute('data-seite'), x: e.clientX, y: e.clientY, bewegt: false, el: null, basis: add ? wahl.slice() : [] };
    if (!add && wahl.length) O.abwaehlen();
    document.addEventListener('mousemove', beiGummiZug, true);
    document.addEventListener('mouseup', beiGummiAuf, true);
  }
  function gummiRechteck(g, e) {   // Rechteck in mm der Seite
    var r = g.sEl.getBoundingClientRect(), doc = LW.zustand.doc, k = r.width / doc.format.b;
    var x1 = (Math.min(g.x, e.clientX) - r.left) / k, x2 = (Math.max(g.x, e.clientX) - r.left) / k, y1 = (Math.min(g.y, e.clientY) - r.top) / k, y2 = (Math.max(g.y, e.clientY) - r.top) / k;
    return { x: x1, y: y1, b: x2 - x1, h: y2 - y1 };
  }
  function beiGummiZug(e) {
    var g = gummi; if (!g) return;
    if (!g.bewegt && Math.abs(e.clientX - g.x) + Math.abs(e.clientY - g.y) < 4) return;
    g.bewegt = true; e.preventDefault();
    try { window.getSelection().removeAllRanges(); } catch (err) { /* egal */ }
    var rc = gummiRechteck(g, e);
    if (!g.el) { g.el = el('div', { class: 'lw-gummiband lw-beigabe', 'aria-hidden': 'true', contenteditable: 'false' }); g.sEl.appendChild(g.el); document.body.classList.add('lw-gummiband-aktiv'); }
    g.el.style.left = rc.x + 'mm'; g.el.style.top = rc.y + 'mm'; g.el.style.width = rc.b + 'mm'; g.el.style.height = rc.h + 'mm';
  }
  /* Welche Objekte das Gummiband wählen darf: beweglich, kein Flächenrahmen, nicht gesperrt (auch nicht über eine gesperrte Ebene, wie Word und PowerPoint). */
  O.gummiFilter = function (seite) { return function (r) { return O.beweglich(r) && !istFlaechenRahmen(r, seite) && !L.gesperrt(r); }; };
  function beiGummiAuf(e) {
    document.removeEventListener('mousemove', beiGummiZug, true);
    document.removeEventListener('mouseup', beiGummiAuf, true);
    var g = gummi; gummi = null; if (!g) return;
    document.body.classList.remove('lw-gummiband-aktiv');
    if (g.el) g.el.remove();
    if (!g.bewegt) return;
    var seiteG = LW.seite(g.sid);
    var ids = L.beruehrt(seiteG, gummiRechteck(g, e), O.gummiFilter(seiteG));
    ids = g.basis.concat(ids.filter(function (id) { return g.basis.indexOf(id) < 0; }));
    if (ids.length) O.waehle(ids); else if (wahl.length) O.abwaehlen();
  }

  /* ---------- Drehgriff: Maus-Drehung um die Mitte eines gewählten Objekts (Umschalt = 15°-Schritte) ---------- */
  var dreh = null;
  function starteDreh(e, kasten) {
    var liste = O.gewaehlteRahmen();
    if (kasten.hasAttribute('data-gemeinsam') && !kasten.hasAttribute('data-gruppe')) {   // F451: Mehrfachauswahl ohne Gruppe: alle um die Mitte des gemeinsamen Rahmens drehen
      if (L.irgendGesperrt(liste) || !L.dreheAuswahl) return;
      var hk = L.huellKasten(liste), hr = kasten.getBoundingClientRect(), hx = hr.left + hr.width / 2, hy = hr.top + hr.height / 2;
      dreh = { gruppe: { kasten: { cx: hk.x + hk.b / 2, cy: hk.y + hk.h / 2 } }, lose: true, cx: hx, cy: hy, a0: Math.atan2(e.clientY - hy, e.clientX - hx), start: 0, jetzt: null, kasten: kasten,
        starts: liste.map(function (r) { return { id: r.id, x: r.x, y: r.y, b: r.b, h: r.h, drehung: r.drehung }; }) };
      document.addEventListener('mousemove', beiDrehZug, true);
      document.addEventListener('mouseup', beiDrehAuf, true);
      return;
    }
    if (kasten.hasAttribute('data-gruppe')) {   // Gruppe als Ganzes drehen (K-11b): um die Mitte des Gruppenrahmens, alle Mitglieder
      var ga = L.irgendGesperrt(liste) || !L.gruppenAuswahl ? null : L.gruppenAuswahl(liste, LW.seite(wahlSeite)); if (!ga) return;
      var gr = kasten.getBoundingClientRect(), gx = gr.left + gr.width / 2, gy = gr.top + gr.height / 2;
      dreh = { gruppe: ga, cx: gx, cy: gy, a0: Math.atan2(e.clientY - gy, e.clientX - gx), start: ga.theta, jetzt: null, kasten: kasten,
        starts: liste.map(function (r) { return { id: r.id, x: r.x, y: r.y, b: r.b, h: r.h, drehung: r.drehung }; }) };
      document.addEventListener('mousemove', beiDrehZug, true);
      document.addEventListener('mouseup', beiDrehAuf, true);
      return;
    }
    if (liste.length !== 1 || L.gesperrt(liste[0])) return;
    var r = liste[0], rc = kasten.getBoundingClientRect(), cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
    dreh = { id: r.id, cx: cx, cy: cy, a0: Math.atan2(e.clientY - cy, e.clientX - cx), start: +r.drehung || 0, jetzt: null, kasten: kasten };
    document.addEventListener('mousemove', beiDrehZug, true);
    document.addEventListener('mouseup', beiDrehAuf, true);
  }
  function beiDrehZug(e) {
    var d = dreh; if (!d) return;
    e.preventDefault();
    d.jetzt = L.winkel(d.start, d.a0, Math.atan2(e.clientY - d.cy, e.clientX - d.cx), e.shiftKey);
    if (d.gruppe) {   // Vorschau: alle Mitglieder um die Gruppenmitte gedreht
      var gs = E.seiteEl(wahlSeite), kb = d.gruppe.kasten;
      if (gs) L.dreheStarts(d.starts, kb.cx, kb.cy, d.jetzt - d.start).forEach(function (n) {
        [gs.querySelector('.lw-rahmen[data-rahmen="' + n.id + '"]'), gs.querySelector('.lw-griff-kasten[data-objekt="' + n.id + '"]')].forEach(function (k) {
          if (k) { k.style.left = n.x + 'mm'; k.style.top = n.y + 'mm'; k.style.transform = n.drehung ? 'rotate(' + n.drehung + 'deg)' : ''; }
        });
      });
      d.kasten.style.transform = d.jetzt ? 'rotate(' + d.jetzt + 'deg)' : ''; d.kasten.setAttribute('data-winkel', String(d.jetzt).replace('.', ',') + '°');
      return;
    }
    var sEl = E.seiteEl(wahlSeite), rEl = sEl && sEl.querySelector('.lw-rahmen[data-rahmen="' + d.id + '"]');
    if (rEl) rEl.style.transform = 'rotate(' + d.jetzt + 'deg)';
    d.kasten.style.transform = 'rotate(' + d.jetzt + 'deg)'; d.kasten.setAttribute('data-winkel', String(d.jetzt).replace('.', ',') + '°');
  }
  function beiDrehAuf() {
    document.removeEventListener('mousemove', beiDrehZug, true);
    document.removeEventListener('mouseup', beiDrehAuf, true);
    var d = dreh; dreh = null;
    if (!d) return;
    d.kasten.removeAttribute('data-winkel');
    if (d.jetzt == null || d.jetzt === d.start) { zeichneGriffe(false); return; }
    if (d.lose) {   // F451: ein Rückgängig-Schritt, keine Gruppe im Modell
      var dl = d.jetzt - d.start;
      O.aendere('Auswahl drehen', function (liste, doc, seite) { L.dreheAuswahl(seite, liste, dl); }, d.starts.map(function (s) { return s.id; }));
      zeichneGriffe(true); return;
    }
    if (d.gruppe) {   // ein Rückgängig-Schritt für die ganze Gruppe
      var delta = d.jetzt - d.start;
      O.aendere('Gruppe drehen', function (liste, doc, seite) { L.dreheGruppe(seite, liste, delta); }, d.starts.map(function (s) { return s.id; }));
      zeichneGriffe(true); return;
    }
    O.aendere('Drehen', function (liste) { liste.forEach(function (r) { if (d.jetzt) r.drehung = d.jetzt; else delete r.drehung; }); }, [d.id]);
    zeichneGriffe(true);
  }
  /* F418 (wie PowerPoint/Word): Eckgriff behält das Seitenverhältnis bei Bildern immer (def.verhaeltnis), bei allen anderen Objekten mit Umschalt.
     Umschalt kehrt es bei Bildern NICHT mehr um. Seitengriffe verzerren immer (so geht es bei Bildern weiter). */
  function festVerhaeltnis(def, griff, shift) { return !!griff && griff.length === 2 && !!(shift || (def && def.verhaeltnis)); }
  function rechne(s, dx, dy, griff, shift) {
    var n = { x: s.x, y: s.y, b: s.b, h: s.h };
    if (!griff) { n.x = mm(s.x + dx); n.y = mm(s.y + dy); return n; }
    var w = (+s.drehung || 0) * Math.PI / 180, cw = Math.cos(w), sw = Math.sin(w);
    if (w) { var lx = dx * cw + dy * sw, ly = -dx * sw + dy * cw; dx = lx; dy = ly; }   // Zug in die Achsen des gedrehten Objekts umrechnen
    var def = LW.rahmentypen[s.typ] || {}, minB = def.minB || 3, minH = def.minH || 3;
    if (griff.indexOf('e') >= 0) n.b = Math.max(minB, s.b + dx);
    if (griff.indexOf('s') >= 0) n.h = Math.max(minH, s.h + dy);
    if (griff.indexOf('w') >= 0) { n.b = Math.max(minB, s.b - dx); n.x = s.x + s.b - n.b; }
    if (griff.indexOf('n') >= 0) { n.h = Math.max(minH, s.h - dy); n.y = s.y + s.h - n.h; }
    var fest = festVerhaeltnis(def, griff, shift);
    if (fest && s.b > 0 && s.h > 0) {
      var v = s.h / s.b, b2 = Math.max(n.b, n.h / v), h2 = b2 * v;
      if (griff.indexOf('w') >= 0) n.x = s.x + s.b - b2;
      if (griff.indexOf('n') >= 0) n.y = s.y + s.h - h2;
      n.b = b2; n.h = h2;
    }
    if (w) {   // die gegenüberliegende Kante bleibt stehen: Mitte im gedrehten System verschieben
      var mx = (n.x + n.b / 2) - (s.x + s.b / 2), my = (n.y + n.h / 2) - (s.y + s.h / 2);
      var zx = s.x + s.b / 2 + mx * cw - my * sw, zy = s.y + s.h / 2 + mx * sw + my * cw;
      n.x = zx - n.b / 2; n.y = zy - n.h / 2;
    }
    n.x = mm(n.x); n.y = mm(n.y); n.b = mm(n.b); n.h = mm(n.h);
    return n;
  }
  /* ---------- Einrasten und Hilfslinien (Nachbau Etappe 4) ----------
     Beim Ziehen und beim Ändern der Grösse rasten Kanten und Mitte an: Seitenrand, Seitenmitte, Satzspiegel (Dokument) und an Kanten und
     Mitten der anderen Objekte der Seite. Eine Linie zeigt, woran. Alt, Strg oder ⌘ gedrückt = frei (F450). Ein/aus der Kanten und Führungslinien: Befehl objekt.einrasten (gemerkt); Raster und Hilfslinien gelten davon unabhängig.
     Dazu (13b-fuehrungslinien.js, schmale Aufrufe in fuehre()): gleicher Abstand zwischen Objekten und gleiche Breite/Höhe rasten ein und zeigen
     das Mass in mm, ausserdem das Mass zum Seitenrand. Kanten haben Vorrang (je Achse). Alt: nichts rastet, die Masse bleiben sichtbar. */
  O.einrasten = function (an) { if (an === undefined) return LW.ablage.gemerkt('einrasten', true) !== false; LW.ablage.merke('einrasten', !!an); return !!an; };
  function huelle(s, n) {   // achsenparalleles Rechteck um das (vielleicht gedrehte) Objekt
    var w = (+s.drehung || 0) * Math.PI / 180;
    if (!w) return { x: n.x, y: n.y, b: n.b, h: n.h };
    var c = Math.abs(Math.cos(w)), si = Math.abs(Math.sin(w)), b = n.b * c + n.h * si, h = n.b * si + n.h * c;
    return { x: n.x + n.b / 2 - b / 2, y: n.y + n.h / 2 - h / 2, b: b, h: h };
  }
  /* K-10: weitere Rastziele von aussen (13g-hilfslinien.js): Liste von Funktionen (seite, doc) -> { x: [mm], y: [mm] } */
  O.rastQuellen = [];
  /* F450: Alt, Strg oder ⌘ (Mac) gedrückt = beim Ziehen nichts einrasten (Kanten, Raster, Hilfslinien, Führungslinien). Umschalt ist für Mehrfachauswahl,
     Seitenverhältnis und 15°-Schritte belegt, ein Ziehen mit Strg zum Kopieren gibt es hier nicht. Auf dem Mac öffnet Ctrl+Klick das Kontextmenü, dort gilt ⌘. */
  /* F067: Umschalt-, ⌘- oder (Windows/Linux) Strg-Klick nimmt ein Objekt zur Auswahl dazu bzw. wieder heraus (wie PowerPoint/Keynote).
     Auf dem Mac bleibt Ctrl+Klick das Kontextmenü. */
  var MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  function zurAuswahl(e) { return !!(e && (e.shiftKey || e.metaKey || (e.ctrlKey && !MAC))); }
  function ohneRasten(e) { return !!(e && (e.altKey || e.ctrlKey || e.metaKey)); }
  /* kantenAn = «Intelligente Führungslinien» an (Befehl objekt.einrasten): dann rasten Seitenrand, Seitenmitte, Satzspiegel und Objektkanten ein.
     Hilfslinien und das Raster («Am Raster ausrichten») kommen aus O.rastQuellen und gelten unabhängig davon (wie in PowerPoint getrennt). */
  function rastZiele(kantenAn) {
    var d = LW.zustand.doc, f = O.finde(wahl[0]), zx = [], zy = [];
    if (!d || !f) return { x: zx, y: zy };
    if (kantenAn) {
      zx.push(0, d.format.b / 2, d.format.b); zy.push(0, d.format.h / 2, d.format.h);
      if (d.art === 'dokument' && d.raender) {
        var ra = LW.bogenRaender ? LW.bogenRaender(d, d.seiten.indexOf(f.seite), d.raender) : d.raender;   // NF-04: gespiegelte Ränder auf linken Seiten
        zx.push(ra.l, d.format.b - ra.r); zy.push(ra.o, d.format.h - ra.u);
      }
      f.seite.rahmen.forEach(function (r) {
        if (wahl.indexOf(r.id) >= 0 || !O.beweglich(r)) return;
        var h = huelle(r, r);
        zx.push(h.x, h.x + h.b / 2, h.x + h.b); zy.push(h.y, h.y + h.h / 2, h.y + h.h);
      });
    }
    O.rastQuellen.forEach(function (q) { try { var z = q(f.seite, d); if (z) { zx.push.apply(zx, z.x || []); zy.push.apply(zy, z.y || []); } } catch (e) { console.error('LW rastQuellen', e); } });
    return { x: zx, y: zy };
  }
  function naechstes(ziele, kanten, tol) {   // -> { d: Korrektur, ziel } | null
    var best = null;
    kanten.forEach(function (k) { ziele.forEach(function (z) { var d = z - k; if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d: d, ziel: z }; }); });
    return best;
  }
  function zeigeLinien(sEl, lx, ly) {
    if (LW.fuehrung) LW.fuehrung.weg(sEl);
    Array.prototype.forEach.call(sEl.querySelectorAll(':scope > .lw-hilfslinie'), function (l) { l.remove(); });
    if (lx != null) sEl.appendChild(el('div', { class: 'lw-hilfslinie lw-beigabe', data: { achse: 'x' }, style: { left: lx + 'mm' }, 'aria-hidden': 'true', contenteditable: 'false' }));
    if (ly != null) sEl.appendChild(el('div', { class: 'lw-hilfslinie lw-beigabe', data: { achse: 'y' }, style: { top: ly + 'mm' }, 'aria-hidden': 'true', contenteditable: 'false' }));
  }
  /* Korrigiert den Zug (dx, dy in mm) so, dass eine Kante einrastet. -> { dx, dy, lx, ly } */
  function raste(dx, dy, e) {
    var aus = kanten(dx, dy, e);
    if (!LW.fuehrung || !O.einrasten() || !zug.start.length) return aus;   // Führungslinien nur mit «Intelligente Führungslinien»; mit Alt/Strg/⌘ zeigt fuehre() nur die Masse
    return fuehre(aus, e);
  }
  /* Führungslinien: Rechteck nach dem Kanten-Einrasten an LW.fuehrung.snap geben; aus.dx/dy werden um die Korrektur ergänzt, aus.fl = Linien. */
  function fuehre(aus, e) {
    var d = LW.zustand.doc, g = zug.griff, mx = LW.MM * (LW.zustand.zoom || 1);
    if (!zug.fl) {
      var f = O.finde(wahl[0]); zug.fl = [];
      if (f) f.seite.rahmen.forEach(function (r) {
        if (wahl.indexOf(r.id) >= 0 || !O.beweglich(r)) return;
        var h = huelle(r, r); zug.fl.push({ id: r.id, x: h.x, y: h.y, width: h.b, height: h.h });
      });
    }
    var opt = { objects: zug.fl, page: { width: d.format.b, height: d.format.h }, pxPerMm: mx, threshold: 6, alt: ohneRasten(e), sperre: { x: aus.lx != null, y: aus.ly != null } };
    if (!g) {   // verschieben: Hülle aller gewählten Objekte
      var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      zug.start.forEach(function (s) { var h = huelle(s, s); x1 = Math.min(x1, h.x); y1 = Math.min(y1, h.y); x2 = Math.max(x2, h.x + h.b); y2 = Math.max(y2, h.y + h.h); });
      opt.mode = 'move'; opt.rect = { id: '#zug', x: x1 + aus.dx, y: y1 + aus.dy, width: x2 - x1, height: y2 - y1 };
      var r = LW.fuehrung.snap(opt);
      aus.dx += r.x - opt.rect.x; aus.dy += r.y - opt.rect.y; aus.fl = r.guides; return aus;
    }
    if (zug.start.length !== 1 || (+zug.start[0].drehung || 0)) return aus;   // Grösse: nur ein ungedrehtes Objekt
    var s = zug.start[0], def = LW.rahmentypen[s.typ] || {}, fest = festVerhaeltnis(def, g, e.shiftKey);
    var n = rechne(s, aus.dx, aus.dy, g, e.shiftKey);
    opt.mode = 'resize'; opt.handle = g; opt.rect = { id: '#zug', x: n.x, y: n.y, width: n.b, height: n.h }; opt.minSize = 1;
    if (fest) opt.alt = true;   // festes Verhältnis: nur Masse zeigen, nicht einrasten
    var r2 = LW.fuehrung.snap(opt);
    if (g.indexOf('e') >= 0) aus.dx += r2.width - n.b; else if (g.indexOf('w') >= 0) aus.dx -= r2.width - n.b;
    if (g.indexOf('s') >= 0) aus.dy += r2.height - n.h; else if (g.indexOf('n') >= 0) aus.dy -= r2.height - n.h;
    aus.fl = r2.guides; return aus;
  }
  function kanten(dx, dy, e) {
    var aus = { dx: dx, dy: dy, lx: null, ly: null };
    if (ohneRasten(e) || !zug.start.length) return aus;
    if (!zug.ziele) zug.ziele = rastZiele(O.einrasten());
    var tol = pxZuMm(6), g = zug.griff, x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, rx, ry;
    if (!g) {   // verschieben: Hülle aller gewählten Objekte
      zug.start.forEach(function (s) { var h = huelle(s, s); x1 = Math.min(x1, h.x); y1 = Math.min(y1, h.y); x2 = Math.max(x2, h.x + h.b); y2 = Math.max(y2, h.y + h.h); });
      rx = naechstes(zug.ziele.x, [x1 + dx, (x1 + x2) / 2 + dx, x2 + dx], tol); ry = naechstes(zug.ziele.y, [y1 + dy, (y1 + y2) / 2 + dy, y2 + dy], tol);
    } else {    // Grösse: nur die gezogene Kante, nur bei einem ungedrehten Objekt
      if (zug.start.length !== 1 || (+zug.start[0].drehung || 0)) return aus;
      var s = zug.start[0], def = LW.rahmentypen[s.typ] || {}, fest = festVerhaeltnis(def, g, e.shiftKey);
      if (g.indexOf('e') >= 0) rx = naechstes(zug.ziele.x, [s.x + s.b + dx], tol); else if (g.indexOf('w') >= 0) rx = naechstes(zug.ziele.x, [s.x + dx], tol);
      if (g.indexOf('s') >= 0) ry = naechstes(zug.ziele.y, [s.y + s.h + dy], tol); else if (g.indexOf('n') >= 0) ry = naechstes(zug.ziele.y, [s.y + dy], tol);
      if (fest && rx && ry) { if (Math.abs(rx.d) <= Math.abs(ry.d)) ry = null; else rx = null; }   // festes Verhältnis: nur eine Achse kann genau treffen
      if (fest && s.b > 0 && s.h > 0) {   // die andere Achse folgt, damit rechne() dieselbe Grösse wählt
        var v = s.h / s.b, vz;
        if (rx) { dx += rx.d; vz = (g.indexOf('e') >= 0 ? 1 : -1) * (g.indexOf('s') >= 0 ? 1 : -1); dy = dx * v * vz; return { dx: dx, dy: dy, lx: rx.ziel, ly: null }; }
        if (ry) { dy += ry.d; vz = (g.indexOf('e') >= 0 ? 1 : -1) * (g.indexOf('s') >= 0 ? 1 : -1); dx = dy / v * vz; return { dx: dx, dy: dy, lx: null, ly: ry.ziel }; }
      }
    }
    if (rx) { aus.dx = dx + rx.d; aus.lx = rx.ziel; }
    if (ry) { aus.dy = dy + ry.d; aus.ly = ry.ziel; }
    return aus;
  }
  function beiMausZug(e) {
    if (!zug) return;
    var dx = pxZuMm(e.clientX - zug.x), dy = pxZuMm(e.clientY - zug.y);
    if (!zug.bewegt && Math.abs(e.clientX - zug.x) + Math.abs(e.clientY - zug.y) < 3) return;
    zug.bewegt = true; e.preventDefault();
    if (zug.zu) {   // gesperrt: nichts bewegen, einmal sagen warum
      if (!zug.gemeldet) { zug.gemeldet = true; O.sperreMeldet(O.gewaehlteRahmen(), zug.griff ? 'skaliert' : 'verschoben'); }
      return;
    }
    var sEl = E.seiteEl(wahlSeite); if (!sEl) return;
    if (zug.gemeinsam) {   // Mehrfachauswahl: gemeinsamer Rahmen, proportional
      if (zug.ga) zug.jetzt = L.skaliereGruppe(zug.start, zug.ga.kasten, zug.griff, dx, dy, 3);
      else if (zug.griff.length === 1 && L.skaliereGruppe) {   // F451: Seitengriff der Mehrfachauswahl: nur eine Richtung, in den Achsen der Seite
        var bx = zug.box; zug.jetzt = L.skaliereGruppe(zug.start, { cx: bx.x + bx.b / 2, cy: bx.y + bx.h / 2, b: bx.b, h: bx.h, w: 0 }, zug.griff, dx, dy, 3);
      } else zug.jetzt = L.skaliere(zug.start, zug.box, zug.griff, dx, dy, 3);
    } else {
      var ra = raste(dx, dy, e); dx = ra.dx; dy = ra.dy; zeigeLinien(sEl, ra.lx, ra.ly); if (LW.fuehrung && ra.fl) LW.fuehrung.zeige(sEl, ra.fl);
      zug.jetzt = zug.start.map(function (s) { var n = rechne(s, dx, dy, zug.griff, e.shiftKey); n.id = s.id; return n; });
    }
    zug.jetzt.forEach(function (n) {
      [sEl.querySelector('.lw-rahmen[data-rahmen="' + n.id + '"]'), sEl.querySelector('.lw-griff-kasten[data-objekt="' + n.id + '"]')].forEach(function (k) {
        if (k) { k.style.left = n.x + 'mm'; k.style.top = n.y + 'mm'; k.style.width = n.b + 'mm'; k.style.height = n.h + 'mm'; }
      });
    });
    var gk = sEl.querySelector('.lw-griff-gemeinsam');
    if (gk) {   // gemeinsamer Rahmen folgt
      var nl = zug.jetzt.map(function (n, i) { return { x: n.x, y: n.y, b: n.b, h: n.h, drehung: zug.start[i].drehung }; });
      if (zug.ga) {   // Gruppenrahmen bleibt in den Achsen der Gruppe
        var kn = L.gruppenKasten(nl, zug.ga.theta);
        gk.style.left = (kn.cx - kn.b / 2) + 'mm'; gk.style.top = (kn.cy - kn.h / 2) + 'mm'; gk.style.width = kn.b + 'mm'; gk.style.height = kn.h + 'mm';
      } else {
        var hk = L.huellKasten(nl);
        gk.style.left = hk.x + 'mm'; gk.style.top = hk.y + 'mm'; gk.style.width = hk.b + 'mm'; gk.style.height = hk.h + 'mm';
      }
    }
  }
  function beiMausAuf() {
    document.removeEventListener('mousemove', beiMausZug, true);
    document.removeEventListener('mouseup', beiMausAuf, true);
    var z = zug; zug = null;
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-hilfslinie, #lw-seiten .lw-fuehrung'), function (l) { l.remove(); });
    if (!z || !z.bewegt || !z.jetzt) return;
    var karte = {}; z.jetzt.forEach(function (n) { karte[n.id] = n; });
    O.aendere(z.griff ? 'Grösse ändern' : 'Verschieben', function (liste) {
      liste.forEach(function (r) { var n = karte[r.id]; if (n) { r.x = n.x; r.y = n.y; r.b = n.b; r.h = n.h; } });
    });
    zeichneGriffe(true);
  }

  /* ---------- Gruppieren, Sperren, Objekt-Ablage, Alles wählen (Runde 6) ---------- */
  O.gruppieren = function () {
    var liste = O.gewaehlteRahmen();
    if (L.einheiten(liste).length < 2) { ui.toast('Zum Gruppieren wähle mindestens zwei Objekte: Umschalt+Klick oder mit dem Gummiband aufziehen.', 'hinweis'); return false; }
    var gid = LW.neueId('g'), ids = wahl.slice();
    var ok = O.aendere('Gruppieren', function (l, doc, seite) { L.gruppieren(l, gid, seite); }, ids);
    if (ok) { zeichneGriffe(true); ui.toast(ids.length + ' Objekte gruppiert. Ein Klick wählt die ganze Gruppe, ein Doppelklick ein einzelnes Mitglied.', 'ok'); }
    return ok;
  };
  O.gruppeAufheben = function () {
    if (!O.gewaehlteRahmen().some(function (r) { return r.gruppe; })) { ui.toast('Die gewählten Objekte sind nicht gruppiert.', 'hinweis'); return false; }
    var ok = O.aendere('Gruppierung aufheben', function (l, doc, seite) { L.aufheben(l, seite); });
    if (ok) { einzelnId = null; zeichneGriffe(true); ui.toast('Gruppierung aufgehoben.', 'ok'); }
    return ok;
  };
  O.sperren = function (an) {
    if (!wahl.length) return false;
    var n = wahl.length;
    var ok = O.aendere(an ? 'Sperren' : 'Entsperren', function (liste) { liste.forEach(function (r) { if (an) r.gesperrt = true; else delete r.gesperrt; }); });
    if (ok) { zeichneGriffe(true); ui.toast(an ? (n === 1 ? 'Objekt gesperrt.' : n + ' Objekte gesperrt.') + ' Entsperren: ⌥⌘L.' : (n === 1 ? 'Objekt entsperrt.' : n + ' Objekte entsperrt.'), 'ok'); }
    return ok;
  };
  O.gesperrteAufSeite = function (sid) { var s = LW.seite(sid || LW.zustand.seitenId); return s ? s.rahmen.filter(L.gesperrt).length : 0; };
  O.alleEntsperren = function (sid) {
    sid = sid || LW.zustand.seitenId;
    var n = O.gesperrteAufSeite(sid); if (!n) { ui.toast('Auf dieser Seite ist nichts gesperrt.', 'hinweis'); return false; }
    var ok = LW.aendern('Alle auf der Seite entsperren', function () { LW.seite(sid).rahmen.forEach(function (r) { delete r.gesperrt; }); }, { seiten: [sid] });
    if (ok) { zeichneGriffe(true); ui.toast(n === 1 ? 'Ein Objekt entsperrt.' : n + ' Objekte entsperrt.', 'ok'); }
    return ok;
  };

  /* Objekt-Ablage: eigene Ablage des Werkzeugs, unabhängig von der Zwischenablage des Browsers (Text-Kopieren bleibt wie es ist). */
  var ablage = null;
  O.ablage = function () { return ablage; };
  O.kopieren = function (ausschneiden) {
    var liste = O.gewaehlteRahmen(); if (!liste.length) return false;
    if (ausschneiden && O.sperreMeldet(liste, 'ausgeschnitten')) return false;
    var sKopie = LW.seite(wahlSeite); if (sKopie) liste = sKopie.rahmen.filter(function (x) { return liste.indexOf(x) >= 0; });   // Stapelfolge der Seite bleibt erhalten
    var doc = LW.zustand.doc, n = liste.length, wort = n === 1 ? 'Objekt' : n + ' Objekte';
    ablage = { rahmen: liste.map(function (r) { return L.kopieRahmen(r, doc); }), gruppen: L.gruppenAuszug(sKopie, liste), seiteId: wahlSeite, docId: doc && doc.id, medien: L.medienIds(liste), ausgeschnitten: !!ausschneiden };
    if (ausschneiden && !O.loeschen(true)) { ablage = null; return false; }
    ui.toast(wort + (ausschneiden ? ' ausgeschnitten' : ' kopiert') + '. Einfügen: ⌘V, an der Originalposition: ⇧⌥⌘V.', 'ok');
    return true;
  };
  /* Einfügen auf der aktuellen Seite: gleiche Stelle (auf der Seite, von der kopiert wurde: +5 mm); original: nie Versatz. -> Ids | Promise (anderes Dokument) | false */
  O.einfuegenAblage = function (original) {
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    if (!ablage) { ui.toast('Die Objekt-Ablage ist leer. Wähle Objekte und kopiere sie mit ⌘C.', 'hinweis'); return false; }
    var doc = LW.zustand.doc, ab = ablage, sid = LW.zustand.seitenId;
    if (!LW.seite(sid)) sid = doc.seiten[0].id;
    function fertig() {
      var ids = [];
      var ok = LW.aendern(original ? 'An Originalposition einfügen' : 'Objekte einfügen', function (d) {
        var kl = L.ablageKlone(ab, { seiteId: sid, format: d.format }, { original: !!original, neueId: LW.neueId, bloecke: function (b) { if (LW.dossier) LW.dossier.neueIds(b, d); } });
        kl.forEach(function (k) { LW.seite(sid).rahmen.push(k); ids.push(k.id); });
        L.gruppenUebernehmen(LW.seite(sid), kl);
      }, { seiten: [sid] });
      if (!ok) return false;
      O.waehle(ids);
      ui.toast(ids.length === 1 ? 'Objekt eingefügt.' : ids.length + ' Objekte eingefügt.', 'ok');
      return ids;
    }
    if (ab.docId && doc.id && ab.docId !== doc.id && ab.medien.length && LW.ablage && LW.ablage.medienVerknuepfen) {   // anderes Dokument: Medien-Ids mitnehmen (dem Dokument zuordnen)
      return Promise.resolve(LW.ablage.medienVerknuepfen(doc.id, ab.medien)).then(fertig, fertig);
    }
    return fertig();
  };
  O.alleWaehlen = function () {
    var s = LW.seite(wahlSeite || LW.zustand.seitenId); if (!s) return false;
    var ids = s.rahmen.filter(function (r) { return O.beweglich(r); }).map(function (r) { return r.id; });
    if (!ids.length) { ui.toast('Auf dieser Seite gibt es keine frei beweglichen Objekte.', 'hinweis'); return false; }
    E.syncAusDom();
    return O.waehle(ids);
  };
  document.addEventListener('copy', function () { ablage = null; });   // Text kopiert: Die Objekt-Ablage gilt nicht mehr, ⌘V fügt dann wieder Text ein
  document.addEventListener('cut', function () { ablage = null; });

  /* Tasten mit ⌘ / Strg: G, ⇧G, L, ⌥L, C, X, V, ⇧⌥V, A. nur: true = nur eingreifen, wenn der Befehl jetzt geht (sonst bleibt die Browser-Taste). -> true, wenn behandelt */
  function modTaste(e, nur) {
    if (!(e.metaKey || e.ctrlKey)) return false;
    var c = e.code || '', k = String(e.key || '').toLowerCase();
    function ist(b) { return c === 'Key' + b.toUpperCase() || k === b; }
    var id = null;
    if (ist('g') && !e.altKey) id = e.shiftKey ? 'objekt.gruppe-aufheben' : 'objekt.gruppieren';
    else if (ist('l') && !e.shiftKey) id = e.altKey ? 'objekt.entsperren' : 'objekt.sperren';
    else if (ist('c') && !e.shiftKey && !e.altKey) id = 'objekt.kopieren';
    else if (ist('x') && !e.shiftKey && !e.altKey) id = 'objekt.ausschneiden';
    else if (ist('v')) id = e.shiftKey && e.altKey ? 'objekt.einfuegen-original' : (e.shiftKey || e.altKey ? null : 'objekt.einfuegen');
    else if (ist('a') && !e.shiftKey && !e.altKey) id = 'objekt.alles-waehlen';
    if (!id) return false;
    if (nur && LW.befehlAktiv(id) !== true) return false;
    e.preventDefault();
    LW.fuehreAus(id);
    return true;
  }
  function beiTasteGlobal(e) {   // Fokus nicht auf einem Objekt und nicht im Text: Alles wählen, Einfügen, Entsperren …
    if (e.defaultPrevented || LW.zustand.ansicht !== 'editor' || !LW.zustand.doc || !bearbeitbar()) return;
    if (ui.dialogOffen && ui.dialogOffen()) return;
    var t = e.target; if (t && t.closest && (t.isContentEditable || t.closest('input, textarea, select, [contenteditable="true"], .lw-menu, .lw-griff-kasten'))) return;   // Text bearbeiten: Browser-Tasten bleiben
    modTaste(e, true);
  }

  /* ---------- Tastatur am gewählten Objekt ---------- */
  function beiTaste(e) {
    var k = e.target.closest ? e.target.closest('.lw-griff-kasten') : null;
    if (!k || !wahl.length) return;
    var mod = e.metaKey || e.ctrlKey, schritt = e.shiftKey ? 10 : 1;
    var pfeil = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (pfeil && !mod) {
      e.preventDefault();
      if (O.sperreMeldet(O.gewaehlteRahmen(), e.altKey ? 'skaliert' : 'verschoben')) return;
      if (e.altKey) O.aendere('Grösse ändern', function (liste) { liste.forEach(function (r) { r.b = Math.max(3, mm(r.b + pfeil[0] * schritt)); r.h = Math.max(3, mm(r.h + pfeil[1] * schritt)); }); });
      else O.aendere('Verschieben', function (liste) { liste.forEach(function (r) { r.x = mm(r.x + pfeil[0] * schritt); r.y = mm(r.y + pfeil[1] * schritt); }); });
      zeichneGriffe(true); return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); O.loeschen(); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); O.abwaehlen(); return; }
    if (mod && !e.shiftKey && e.key.toLowerCase() === 'd') { e.preventDefault(); O.duplizieren(); return; }
    if (modTaste(e, false)) return;
    if (e.key === 'Enter') { e.preventDefault(); oeffne(wahl[0]); return; }
    if (e.key === 'Tab') {   // zum nächsten Objekt der Seite; nach dem letzten (Umschalt+Tab: vor dem ersten) wandert der Fokus weiter (B4: keine Tab-Falle)
      var s = LW.seite(wahlSeite), alle = s ? s.rahmen.filter(function (r) { return O.beweglich(r); }) : [];
      var i = alle.map(function (r) { return r.id; }).indexOf(wahl[0]), schritt2 = e.shiftKey ? -1 : 1, z = i;
      if (i < 0) return;
      do { z += schritt2; } while (z >= 0 && z < alle.length && wahl.indexOf(alle[z].id) >= 0);   // Mitglieder der gewählten Gruppe überspringen
      if (z < 0 || z >= alle.length) return;   // Rand erreicht: Tab gehört dem Browser
      e.preventDefault();
      O.waehle([alle[z].id]);
    }
  }
  /* Enter oder Doppelklick: Textrahmen -> hineinschreiben; sonst meldet der Kern 'objekt-doppelklick' { rahmenId, typ } */
  function oeffne(id) {
    var f = O.finde(id); if (!f) return;
    if (f.rahmen.typ === 'text') {
      O.abwaehlen();
      var rEl = document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + id + '"]');
      if (rEl) { rEl.focus(); var rg = document.createRange(); rg.selectNodeContents(rEl); rg.collapse(false); var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(rg); }
      return;
    }
    LW.melde('objekt-doppelklick', { rahmenId: id, typ: f.rahmen.typ });
  }

  /* ---------- Rechtsklick ---------- */
  var kontextHoerer = [];
  O.kontext = function (fn) { kontextHoerer.push(fn); };   // fn(rahmenListe) -> [Menüeinträge]
  function beiKontext(e) {
    var t = e.target.closest ? e.target : e.target.parentNode; if (!t || !t.closest || !bearbeitbar()) return;
    var kasten = t.closest('.lw-griff-kasten'), obj = t.closest('.lw-rahmen.lw-objekt:not(.lw-master)');
    var id = kasten ? kasten.getAttribute('data-objekt') : obj ? obj.getAttribute('data-rahmen') : null;
    if (!id) {   // leere Seitenfläche: Einfügen, Alles wählen, Entsperren
      if (t.classList && t.classList.contains('lw-seite') && !kasten) {
        e.preventDefault(); e.stopPropagation();
        var sid0 = t.getAttribute('data-seite'); if (sid0) LW.zustand.seitenId = sid0;
        ui.menu(e.clientX, e.clientY, [
          befehlEintrag('Einfügen', 'objekt.einfuegen', '⌘V'), befehlEintrag('An Originalposition einfügen', 'objekt.einfuegen-original', '⇧⌥⌘V'), 'trenner',
          befehlEintrag('Alles auf der Seite wählen', 'objekt.alles-waehlen', '⌘A'), befehlEintrag('Alle auf der Seite entsperren', 'objekt.alle-entsperren')
        ]);
      }
      return;
    }
    e.preventDefault(); e.stopPropagation();
    if (wahl.indexOf(id) < 0) O.waehle([id]);
    ui.menu(e.clientX, e.clientY, O.menue());
  }
  function befehlEintrag(text, id, kuerzel) {
    var a = LW.befehlAktiv(id);
    return { text: text, kuerzel: kuerzel, gesperrt: a === true ? false : (a || 'Das geht gerade nicht.'), aktion: function () { LW.fuehreAus(id); } };
  }
  O.menue = function () {
    var liste = O.gewaehlteRahmen(), out = [];
    kontextHoerer.forEach(function (fn) { try { out = out.concat(fn(liste) || []); } catch (err) { console.error(err); } });
    if (out.length) out.push('trenner');
    out.push(befehlEintrag('Lage und Grösse …', 'objekt.lage'));
    if (LW.befehle && LW.befehle['rahmen.gestalten'] && liste.some(function (r) { return r.typ === 'text' || r.typ === 'bild'; })) {   // Runde 6: Rahmen gestalten (13c-rahmenstil.js)
      out.push(befehlEintrag('Rahmen gestalten …', 'rahmen.gestalten'), befehlEintrag('Gestaltung kopieren', 'rahmen.stil-kopieren'), befehlEintrag('Gestaltung einfügen', 'rahmen.stil-einfuegen'));
    }
    out.push({ text: 'Duplizieren', kuerzel: '⌘D', aktion: O.duplizieren });
    out.push('trenner');
    out.push(befehlEintrag('Kopieren', 'objekt.kopieren', '⌘C'), befehlEintrag('Ausschneiden', 'objekt.ausschneiden', '⌘X'));
    out.push(befehlEintrag('Einfügen', 'objekt.einfuegen', '⌘V'), befehlEintrag('An Originalposition einfügen', 'objekt.einfuegen-original', '⇧⌥⌘V'));
    out.push('trenner');
    out.push(befehlEintrag('Gruppieren', 'objekt.gruppieren', '⌘G'));
    if (liste.some(function (r) { return r.gruppe; })) out.push(befehlEintrag('Gruppierung aufheben', 'objekt.gruppe-aufheben', '⇧⌘G'));
    if (liste.length && liste.every(L.gesperrt)) out.push(befehlEintrag('Entsperren', 'objekt.entsperren', '⌥⌘L'));
    else out.push(befehlEintrag('Sperren', 'objekt.sperren', '⌘L'));
    out.push(befehlEintrag('Alles auf der Seite wählen', 'objekt.alles-waehlen', '⌘A'));
    if (O.gesperrteAufSeite(wahlSeite)) out.push(befehlEintrag('Alle auf der Seite entsperren', 'objekt.alle-entsperren'));
    out.push('trenner');
    out.push({ text: 'Ganz nach vorn', aktion: function () { O.reihenfolge('vorn'); } });
    out.push({ text: 'Eine Ebene nach vorn', aktion: function () { O.reihenfolge('vor'); } });
    out.push({ text: 'Eine Ebene nach hinten', aktion: function () { O.reihenfolge('zurueck'); } });
    out.push({ text: 'Ganz nach hinten', aktion: function () { O.reihenfolge('hinten'); } });
    out.push('trenner');
    var fa = liste.length && liste.every(function (r) { return r.fassung === liste[0].fassung; }) ? (liste[0].fassung || 'alle') : null;
    [['alle', 'Für beide Fassungen'], ['lehr', 'Nur für die Lehrperson'], ['lern', 'Nur für Lernende']].forEach(function (x) {
      out.push({ text: (fa === x[0] ? '✓ ' : '') + x[1], aktion: function () { O.fassung(x[0]); } });
    });
    out.push('trenner');
    out.push({ text: 'Löschen', kuerzel: 'Entf', gesperrt: L.irgendGesperrt(liste) ? 'Gesperrt: Entsperre das Objekt zuerst (⌥⌘L).' : false, aktion: function () { O.loeschen(); } });
    return out;
  };

  /* Fassung der gewählten Objekte: 'lehr' | 'lern' | 'alle' */
  O.fassung = function (welche) {
    if (!wahl.length) return false;
    var ok = O.aendere(welche === 'lehr' ? 'Nur für die Lehrperson' : welche === 'lern' ? 'Nur für Lernende' : 'Für beide Fassungen', function (liste) {
      liste.forEach(function (r) { if (welche === 'lehr' || welche === 'lern') r.fassung = welche; else delete r.fassung; });
    });
    if (ok) zeichneGriffe(true);
    return ok;
  };
  [['lehr', 'Objekt nur für die Lehrperson'], ['lern', 'Objekt nur für Lernende'], ['alle', 'Objekt für beide Fassungen']].forEach(function (x) {
    LW.befehl('objekt.fassung-' + x[0], { titel: x[1], aktiv: function () { var g = O.grund(); return g !== true ? g : wahl.length ? true : 'Wähle zuerst ein Objekt.'; }, ausfuehren: function () { return O.fassung(x[0]); } });
  });

  /* ---------- Dialog «Lage und Grösse» ---------- */
  function lageDialog() {
    var liste = O.gewaehlteRahmen();
    if (!liste.length) { ui.toast('Wähle zuerst ein Objekt: Klicke es an, oder drücke Esc in einem Textrahmen.', 'hinweis'); return false; }
    var ein = L.einheiten(liste), r = ein.length === 1 && ein[0].length > 1 ? L.kasten(ein[0]) : liste[0], felder = {};   // eine Gruppe: Lage der ganzen Gruppe
    function feld(k, name, wert, min, max) {
      var i = el('input', { class: 'lw-eingabe', type: 'number', step: '0.5', min: String(min), max: String(max), value: String(wert), data: { lage: k } });
      felder[k] = i;
      return el('label', { class: 'lw-feld' }, [el('span', { text: name }), i]);
    }
    var doc = LW.zustand.doc;
    var inhalt = el('div', { class: 'lw-feldgruppe' }, [
      el('p', { class: 'lw-text-leise', text: ein.length > 1 ? 'Die Werte gelten für alle ' + liste.length + ' gewählten Objekte.' : ein[0].length > 1 ? 'Die Gruppe wird als Ganzes gesetzt (Mitglieder werden mitskaliert). Drehen gilt nicht für Gruppen.' : 'Alle Masse in Millimetern, gemessen von der linken oberen Ecke der ' + (doc.art === 'praesentation' ? 'Folie' : 'Seite') + '.' }),
      el('div', { class: 'lw-feld-reihe' }, [feld('x', 'Von links (mm)', r.x, -500, 2000), feld('y', 'Von oben (mm)', r.y, -500, 2000)]),
      el('div', { class: 'lw-feld-reihe' }, [feld('b', 'Breite (mm)', r.b, 2, 3000), feld('h', 'Höhe (mm)', r.h, 2, 3000)]),
      el('div', { class: 'lw-feld-reihe' }, [feld('drehung', 'Drehung (Grad)', +r.drehung || 0, -360, 360)])
    ]);
    ui.dialog({ titel: 'Lage und Grösse', breite: 440, klasse: 'lw-dialog--lage', inhalt: inhalt, eingabe: true, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', aktion: function () {
        var w = {}; Object.keys(felder).forEach(function (k) { var z = parseFloat(String(felder[k].value).replace(',', '.')); if (isFinite(z)) w[k] = z; });
        if (ein.length > 1) { delete w.x; delete w.y; }
        O.setze(w); return true;
      } }
    ] });
    return true;
  }

  /* ---------- Foliennummer und Sprünge ----------
     doc.foliennummer = { an: true, ersteAuslassen: false, ort: 'ur' | 'um' | 'ul', form: 'n' | 'n/N' | 'Folie n' } (nur Präsentationen) */
  O.foliennummerText = function (doc, si) {
    var f = doc && doc.foliennummer;
    if (!f || !f.an || doc.art !== 'praesentation' || (f.ersteAuslassen && si === 0)) return null;
    var n = si + 1, N = doc.seiten.length;
    return f.form === 'n/N' ? n + ' / ' + N : f.form === 'Folie n' ? 'Folie ' + n : String(n);
  };
  O.schmuecke = function (sEl, seite, opt) {
    var doc = (opt && opt.doc) || LW.zustand.doc, alt = sEl.querySelector(':scope > .lw-foliennr');
    var si = doc.seiten.indexOf(seite); if (si < 0) doc.seiten.forEach(function (s, i) { if (s.id === seite.id) si = i; });
    var t = O.foliennummerText(doc, si);
    if (t == null) { if (alt) alt.remove(); return; }
    if (!alt) { alt = el('div', { class: 'lw-foliennr lw-beigabe', contenteditable: 'false' }); sEl.appendChild(alt); }
    alt.setAttribute('data-ort', (doc.foliennummer.ort || 'ur'));
    alt.style.color = LW.farbe(doc, '@text', '#2C100E');
    if (alt.textContent !== t) alt.textContent = t;
  };
  /* Linkziel eines Objekts: 'https://…' | 'mailto:…' | '#blockId' | '@seitenId' | 'naechste' | 'vorherige' | 'erste' | 'letzte' */
  O.SPRUENGE = { naechste: 'Nächste Folie', vorherige: 'Vorherige Folie', erste: 'Erste Folie', letzte: 'Letzte Folie' };
  O.folgeLink = function (link, vonSeitenId) {
    link = String(link || ''); if (!link) return false;
    var d = E.gezeigtesDoc(), i = -1, ziel = null;
    d.seiten.forEach(function (s, n) { if (s.id === (vonSeitenId || LW.zustand.seitenId)) i = n; });
    if (link === 'naechste') ziel = d.seiten[Math.min(d.seiten.length - 1, i + 1)];
    else if (link === 'vorherige') ziel = d.seiten[Math.max(0, i - 1)];
    else if (link === 'erste') ziel = d.seiten[0];
    else if (link === 'letzte') ziel = d.seiten[d.seiten.length - 1];
    else if (link.charAt(0) === '@') { ziel = d.seiten.filter(function (s) { return s.id === link.slice(1); })[0]; if (!ziel) { ui.toast('Das Ziel gibt es nicht mehr.', 'hinweis'); return false; } }
    else if (link.charAt(0) === '#') return E.springeZu(link.slice(1));
    else { LW.melde('link-klick', { href: link }); return true; }
    return ziel ? E.zeige(ziel.id) : false;
  };
  function beiKlick(e) {
    var t = e.target.closest ? e.target : e.target.parentNode; if (!t || !t.closest) return;
    var obj = t.closest('.lw-rahmen[data-link]'); if (!obj) return;
    if (bearbeitbar() && !(e.metaKey || e.ctrlKey)) return;   // im Bearbeiten nur mit ⌘ oder Ctrl
    var sEl = obj.closest('.lw-seite');
    e.preventDefault(); O.folgeLink(obj.getAttribute('data-link'), sEl && sEl.getAttribute('data-seite'));
  }

  /* ---------- Befehle ---------- */
  function aktivMitWahl() { var g = O.grund(); if (g !== true) return g; return wahl.length ? true : 'Wähle zuerst ein Objekt: Klicke es an, oder drücke Esc in einem Textrahmen.'; }
  LW.befehl('objekt.waehlen', { titel: 'Rahmen wählen (verschieben, Grösse)', kuerzel: 'Esc', aktiv: O.grund, ausfuehren: function () {
    var a = E.auswahl(); if (!a || !a.rahmenId) { ui.toast('Setze zuerst die Schreibmarke in einen Rahmen oder klicke ein Objekt an.', 'hinweis'); return false; }
    var f = O.finde(a.rahmenId);
    if (!f || !O.beweglich(f.rahmen)) { ui.toast('Der Textbereich einer Dokumentseite folgt den Seitenrändern. Die Ränder stellst du rechts unter «Eigenschaften» ein.', 'hinweis'); return false; }
    E.syncAusDom(); return O.waehle([a.rahmenId]);
  } });
  LW.befehl('objekt.zeige', { titel: 'Objekt zeigen und wählen', versteckt: true, ausfuehren: function (id) {
    var f = O.finde(id); if (!f) { ui.toast('Das Objekt gibt es nicht mehr.', 'hinweis'); return false; }
    E.zeige(f.seite.id); return O.waehle([id]);
  } });
  LW.befehl('objekt.einrasten', { titel: 'Intelligente Führungslinien ein oder aus', ausfuehren: function () {
    var an = O.einrasten(!O.einrasten());
    ui.toast(an ? 'Einrasten ist an: Objekte rasten beim Ziehen an Kanten und Mitten ein. Mit gedrückter Alt- oder Strg-Taste (Mac: ⌘) ziehst du frei.' : 'Einrasten ist aus.', 'ok'); return an;
  } });
  LW.befehl('objekt.lage', { titel: 'Lage und Grösse', aktiv: aktivMitWahl, ausfuehren: lageDialog });
  LW.befehl('objekt.duplizieren', { titel: 'Objekt duplizieren', kuerzel: '⌘D', aktiv: aktivMitWahl, ausfuehren: O.duplizieren });
  LW.befehl('objekt.loeschen', { titel: 'Objekt löschen', aktiv: aktivMitWahl, ausfuehren: O.loeschen });
  [['vorn', 'Ganz nach vorn'], ['vor', 'Eine Ebene nach vorn'], ['zurueck', 'Eine Ebene nach hinten'], ['hinten', 'Ganz nach hinten']].forEach(function (x) {
    LW.befehl('objekt.' + x[0], { titel: x[1], aktiv: aktivMitWahl, ausfuehren: function () { return O.reihenfolge(x[0]); } });
  });
  /* ---------- Befehle: Gruppieren, Sperren, Ablage, Alles wählen (Runde 6) ---------- */
  function mitSeite() { var g = O.grund(); if (g !== true) return g; return LW.seite(LW.zustand.seitenId) ? true : 'Öffne zuerst eine Seite.'; }
  LW.befehl('objekt.gruppieren', { titel: 'Objekte gruppieren', kuerzel: '⌘G', aktiv: function () {
    var a = aktivMitWahl(); if (a !== true) return a;
    var l = O.gewaehlteRahmen();
    if (L.einheiten(l).length < 2) return 'Zum Gruppieren wähle mindestens zwei Objekte: Umschalt+Klick oder mit dem Gummiband aufziehen.';
    return l.every(function (r) { return r.gruppe && L.oberste(LW.seite(O.seitenId()), r.gruppe) === L.oberste(LW.seite(O.seitenId()), l[0].gruppe); }) ? 'Die gewählten Objekte sind schon gruppiert.' : true;
  }, ausfuehren: O.gruppieren });
  LW.befehl('objekt.gruppe-aufheben', { titel: 'Gruppierung aufheben', kuerzel: '⇧⌘G', aktiv: function () {
    var a = aktivMitWahl(); if (a !== true) return a;
    return O.gewaehlteRahmen().some(function (r) { return r.gruppe; }) ? true : 'Die gewählten Objekte sind nicht gruppiert.';
  }, ausfuehren: O.gruppeAufheben });
  LW.befehl('objekt.sperren', { titel: 'Objekt sperren', kuerzel: '⌘L', aktiv: function () {
    var a = aktivMitWahl(); if (a !== true) return a;
    return O.gewaehlteRahmen().some(function (r) { return !L.gesperrt(r); }) ? true : 'Die gewählten Objekte sind schon gesperrt.';
  }, ausfuehren: function () { return O.sperren(true); } });
  /* ⌥⌘L: sind gesperrte Objekte gewählt, werden sie entsperrt; sonst alle gesperrten der Seite */
  LW.befehl('objekt.entsperren', { titel: 'Objekt entsperren (ohne Auswahl: alle der Seite)', kuerzel: '⌥⌘L', aktiv: function () {
    var g = O.grund(); if (g !== true) return g;
    if (wahl.length) return L.irgendGesperrt(O.gewaehlteRahmen()) ? true : 'Die gewählten Objekte sind nicht gesperrt.';
    return O.gesperrteAufSeite() ? true : 'Auf dieser Seite ist nichts gesperrt.';
  }, ausfuehren: function () {
    if (wahl.length) return O.sperren(false);
    return O.alleEntsperren();
  } });
  LW.befehl('objekt.alle-entsperren', { titel: 'Alle auf der Seite entsperren', aktiv: function () {
    var g = mitSeite(); if (g !== true) return g;
    return O.gesperrteAufSeite() ? true : 'Auf dieser Seite ist nichts gesperrt.';
  }, ausfuehren: function () { return O.alleEntsperren(); } });
  LW.befehl('objekt.kopieren', { titel: 'Objekt kopieren', kuerzel: '⌘C', aktiv: aktivMitWahl, ausfuehren: function () { return O.kopieren(false); } });
  LW.befehl('objekt.ausschneiden', { titel: 'Objekt ausschneiden', kuerzel: '⌘X', aktiv: aktivMitWahl, ausfuehren: function () { return O.kopieren(true); } });
  LW.befehl('objekt.einfuegen', { titel: 'Objekt einfügen (aus der Objekt-Ablage)', kuerzel: '⌘V', aktiv: function () {
    var g = mitSeite(); if (g !== true) return g; return ablage ? true : 'Die Objekt-Ablage ist leer. Wähle Objekte und kopiere sie mit ⌘C.';
  }, ausfuehren: function () { return O.einfuegenAblage(false); } });
  LW.befehl('objekt.einfuegen-original', { titel: 'Objekt an Originalposition einfügen', kuerzel: '⇧⌥⌘V', aktiv: function () {
    var g = mitSeite(); if (g !== true) return g; return ablage ? true : 'Die Objekt-Ablage ist leer. Wähle Objekte und kopiere sie mit ⌘C.';
  }, ausfuehren: function () { return O.einfuegenAblage(true); } });
  LW.befehl('objekt.alles-waehlen', { titel: 'Alles auf der Seite wählen', kuerzel: '⌘A', aktiv: mitSeite, ausfuehren: O.alleWaehlen });
  LW.befehl('textrahmen.neu', { titel: 'Textrahmen einfügen', aktiv: O.grund, ausfuehren: function () {
    var d = LW.zustand.doc, b = Math.min(120, d.format.b - 40);
    var r = LW.neuerRahmen(0, 0, b, 30); delete r.x; delete r.y;
    return !!O.einfuegen(r, { titel: 'Textrahmen einfügen' });
  } });

  /* ---------- Anschluss ---------- */
  LW.an('start', function () {
    var b = document.getElementById('lw-seiten'); if (!b) return;
    b.addEventListener('mousedown', beiMausAb, true);
    b.addEventListener('keydown', beiTaste, true);
    document.addEventListener('keydown', beiTasteGlobal);
    b.addEventListener('contextmenu', beiKontext, true);
    b.addEventListener('click', beiKlick);
    b.addEventListener('dblclick', function (e) {
      var t = e.target.closest ? e.target : e.target.parentNode; if (!t || !t.closest || !bearbeitbar()) return;
      var kasten = t.closest('.lw-griff-kasten'), obj = t.closest('.lw-rahmen.lw-objekt:not(.lw-master)');
      var id = kasten ? kasten.getAttribute('data-objekt') : obj ? obj.getAttribute('data-rahmen') : null;
      if (id) {
        e.preventDefault();
        var fd = O.finde(id);
        if (fd && fd.rahmen.gruppe && !(wahl.length === 1 && wahl[0] === id)) { O.waehle([id], { einzeln: true }); return; }   // Doppelklick auf Gruppenmitglied: einzeln wählen
        oeffne(id);
      }
    });
    /* Esc in einem beweglichen Textrahmen wählt den Rahmen (wie in PowerPoint) */
    E.taste(function (e, a) {
      if (e.key !== 'Escape' || e.defaultPrevented || ui.dialogOffen()) return false;
      var f = a && a.rahmenId ? O.finde(a.rahmenId) : null;
      if (!f || !O.beweglich(f.rahmen)) return false;
      e.preventDefault(); E.syncAusDom(); O.waehle([a.rahmenId]); return true;
    });
  });
  /* Griffe sofort (sie hängen an der eben neu gezeichneten Seite und sollen nicht aufblitzen), aber nur, wenn es etwas zu tun gibt:
     eine Auswahl, noch stehende Griffe, oder eine Änderung auf der Seite der Auswahl. Der Anfasser wird gebündelt im nächsten Bild gemessen. */
  LW.an('doc-geaendert', function (d) {
    var ruhe = !wahl.length && !document.getElementsByClassName('lw-griffe').length;
    var anderswo = wahl.length && d && d.seitenIds && !d.kopf && wahlSeite && d.seitenIds.indexOf(wahlSeite) < 0 && document.getElementsByClassName('lw-griffe').length;
    if (!ruhe && !anderswo) {
      var a = document.activeElement, hatte = !!(a && a.classList && a.classList.contains('lw-griff-kasten'));
      zeichneGriffe(hatte);
    }
    planeAnfasser();
  });
  LW.an('fokus-verloren', function () {
    if (!wahl.length) {
      /* Kein Objekt gewählt: Der Dialog kam aus dem Text, und der Textrahmen wurde inzwischen neu gezeichnet (z. B. «Prüfsprache» ändert den Absatz).
         Die Schreibmarke steht noch im neuen Rahmen: Dorthin geht der Fokus zurück, statt verloren zu gehen. */
      var akt = document.activeElement, sel = window.getSelection && window.getSelection(), n = sel && sel.rangeCount ? sel.anchorNode : null;
      if (akt && akt !== document.body) return;
      var ziel = n ? (n.nodeType === 1 ? n : n.parentNode) : null, r = ziel && ziel.closest ? ziel.closest('#lw-seiten .lw-rahmen[contenteditable]') : null;
      if (r) { try { r.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
      return;
    }
    var k = document.querySelector('#lw-seiten .lw-griff-kasten'); if (k) k.focus({ preventScroll: true });
  });
  LW.an('doc-geladen', function () { wahl = []; wahlSeite = null; });
  LW.an('modus', function () { wahl = []; wahlSeite = null; raeumeGriffe(); });
  LW.an('auswahl', function () { clearTimeout(anfTimer); anfTimer = setTimeout(zeichneAnfasser, 60); });
})();
