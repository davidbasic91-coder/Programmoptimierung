/* == 13h-gruppen.js: Gruppe als Ganzes drehen, skalieren und spiegeln, verschachtelt (K-11b). Besitzer: Mitarbeiter «Objekte» ==
   Reine Rechnungen (ohne DOM), hängen an LW.objekte.logik (13-objekte.js). Die Bedienung (Griffe, Maus) liegt in 13-objekte.js.
   Datensatz: seite.gruppen[g] = { id, eltern, drehung, spiegelH, spiegelV }; rahmen.gruppe = unmittelbare Gruppe, eltern = Gruppe darüber (null = oberste).
   Ohne seite.gruppen (alte Dokumente) ist jede Gruppe oberste mit Drehung 0; beim ersten Drehen oder Spiegeln wird der Eintrag angelegt.
   Gruppenrahmen: das kleinste Rechteck um alle Mitglieder, gemessen in den Achsen der Gruppe (um die gemerkte Drehung zurückgedreht). Es sitzt mit der
   Gruppendrehung auf der Seite; deshalb lässt sich der Auswahlrahmen einer gedrehten Gruppe gedreht zeigen. Drehungen addieren sich, Skalierungen multiplizieren sich
   (jede Skalierung wirkt auf Lage und Grösse aller Mitglieder, auch der in inneren Gruppen). Alles in Millimetern und Grad (im Uhrzeigersinn, y nach unten wie CSS). */
(function () {
  'use strict';
  var LW = window.LW, L = LW.objekte.logik, PI = Math.PI;

  function rund(z) { return LW.rund ? LW.rund(z) : Math.round(z * 100) / 100; }
  function norm(d) { d = ((d % 360) + 360) % 360; d = Math.round(d * 100) / 100; return d >= 360 ? 0 : d; }
  function dreh(x, y, cx, cy, a) { var c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; }

  /* Drehung der obersten Gruppe einer Einheit (Grad); 0 ohne Eintrag */
  L.gruppenWinkel = function (seite, u) {
    if (!u || !u.length || !u[0].gruppe) return 0;
    var i = L.gruppeInfo(seite, L.oberste(seite, u[0].gruppe));
    return i ? norm(+i.drehung || 0) : 0;
  };
  /* Gruppenrahmen in Seitenkoordinaten: { cx, cy, b, h, w } (Mitte, Grösse im Gruppensystem, Drehung w in Grad) */
  L.gruppenKasten = function (liste, theta) {
    var t = (theta || 0) * PI / 180, x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    liste.forEach(function (r) {
      var mx = r.x + r.b / 2, my = r.y + r.h / 2, d = (+r.drehung || 0) * PI / 180;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) {
        var p = dreh(mx + e[0] * r.b / 2, my + e[1] * r.h / 2, mx, my, d), q = dreh(p[0], p[1], 0, 0, -t);
        x1 = Math.min(x1, q[0]); x2 = Math.max(x2, q[0]); y1 = Math.min(y1, q[1]); y2 = Math.max(y2, q[1]);
      });
    });
    var c = dreh((x1 + x2) / 2, (y1 + y2) / 2, 0, 0, t);
    return { cx: c[0], cy: c[1], b: x2 - x1, h: y2 - y1, w: theta || 0 };
  };
  /* Genau eine Gruppe gewählt (eine Einheit mit mehreren Objekten)? -> { u, theta, kasten } | null */
  L.gruppenAuswahl = function (liste, seite) {
    var ein = L.einheiten(liste, seite);
    if (ein.length !== 1 || ein[0].length < 2 || !ein[0][0].gruppe) return null;
    var sd = L.seiteZu(ein[0], seite), th = L.gruppenWinkel(sd, ein[0]);
    return { u: ein[0], theta: th, kasten: L.gruppenKasten(ein[0], th) };
  };
  /* Alle Gruppen unterhalb (und samt) der obersten Gruppe der Einheit; legt fehlende Einträge an */
  function baum(seite, u) {
    if (!seite) return [];
    u.forEach(function (r) { if (r.gruppe) L.gruppenEintrag(seite, r.gruppe); });
    var top = L.oberste(seite, u[0].gruppe);
    return Object.keys(seite.gruppen).filter(function (k) { return L.oberste(seite, k) === top; }).map(function (k) { return seite.gruppen[k]; });
  }

  /* Drehen, rein gerechnet: starts [{ id, x, y, b, h, drehung }] um (cx, cy) um delta Grad -> [{ id, x, y, drehung }] (Lage jedes Objekts um die Mitte gedreht, Drehung addiert) */
  L.dreheStarts = function (starts, cx, cy, delta) {
    var a = delta * PI / 180;
    return starts.map(function (s) {
      var p = dreh(s.x + s.b / 2, s.y + s.h / 2, cx, cy, a);
      return { id: s.id, x: rund(p[0] - s.b / 2), y: rund(p[1] - s.h / 2), drehung: norm((+s.drehung || 0) + delta) };
    });
  };
  /* Eine Gruppe (Einheit u) um delta Grad drehen, um die Mitte ihres Gruppenrahmens. Die Gruppen darin merken die Drehung (addiert). */
  L.dreheGruppe = function (seite, u, delta) {
    var th = L.gruppenWinkel(seite, u), k = L.gruppenKasten(u, th);
    var neu = L.dreheStarts(u, k.cx, k.cy, delta);
    u.forEach(function (r, i) { r.x = neu[i].x; r.y = neu[i].y; if (neu[i].drehung) r.drehung = neu[i].drehung; else delete r.drehung; });
    baum(seite, u).forEach(function (g) { g.drehung = norm((+g.drehung || 0) + delta); });
  };

  /* F451: Mehrfachauswahl (ohne Gruppe) um die Mitte ihres gemeinsamen Rahmens (Hülle) drehen. Es entsteht keine Gruppe; liegt eine ganze Gruppe in der Auswahl,
     merkt sie die Drehung (wie dreheGruppe), damit ihr Rahmen stimmt. */
  L.dreheAuswahl = function (seite, liste, delta) {
    var k = L.huellKasten(liste), neu = L.dreheStarts(liste, k.x + k.b / 2, k.y + k.h / 2, delta);
    liste.forEach(function (r, i) { r.x = neu[i].x; r.y = neu[i].y; if (neu[i].drehung) r.drehung = neu[i].drehung; else delete r.drehung; });
    L.einheiten(liste, seite).forEach(function (u) { if (u[0].gruppe) baum(seite, u).forEach(function (g) { g.drehung = norm((+g.drehung || 0) + delta); }); });
  };

  /* Skalieren, rein gerechnet. starts [{ id, x, y, b, h, drehung }], ob = Gruppenrahmen (L.gruppenKasten), griff 'nw' | 'ne' | 'se' | 'sw' (proportional) oder
     'n' | 'e' | 's' | 'w' (nur eine Richtung im Gruppensystem). Die gegenüberliegende Ecke bzw. Kante bleibt stehen. -> [{ id, x, y, b, h }].
     Ein Objekt, das zur Gruppe schief steht, wird bei Seitengriffen mit dem Mittel beider Faktoren skaliert (Lage folgt genau). */
  L.skaliereGruppe = function (starts, ob, griff, dx, dy, mindest) {
    var t = ob.w * PI / 180, c = Math.cos(t), sn = Math.sin(t), ux = dx * c + dy * sn, uy = -dx * sn + dy * c;
    var e = griff.indexOf('e') >= 0, w = griff.indexOf('w') >= 0, n = griff.indexOf('n') >= 0, s = griff.indexOf('s') >= 0, mn = mindest || 3;
    var gb = Math.max(ob.b, 0.01), gh = Math.max(ob.h, 0.01);
    var fb = (gb + (e ? ux : w ? -ux : 0)) / gb, fh = (gh + (s ? uy : n ? -uy : 0)) / gh, sx = 1, sy = 1;
    if (griff.length === 2) {
      var f = Math.abs(fb - 1) >= Math.abs(fh - 1) ? fb : fh, fmin = Math.max(mn / gb, mn / gh);
      if (!(f > fmin)) f = fmin; sx = sy = f;
    } else {
      if (e || w) sx = Math.max(mn / gb, fb);
      if (n || s) sy = Math.max(mn / gh, fh);
    }
    var ax = e ? -ob.b / 2 : w ? ob.b / 2 : 0, ay = s ? -ob.h / 2 : n ? ob.h / 2 : 0;
    return starts.map(function (st) {
      var p = dreh(st.x + st.b / 2, st.y + st.h / 2, ob.cx, ob.cy, -t), px = p[0] - ob.cx, py = p[1] - ob.cy;
      var q = dreh(ob.cx + ax + sx * (px - ax), ob.cy + ay + sy * (py - ay), ob.cx, ob.cy, t);
      var rel = (((+st.drehung || 0) - ob.w) % 180 + 180) % 180, b = st.b, h = st.h;
      if (sx === sy) { b *= sx; h *= sx; }
      else if (rel < 0.01 || rel > 179.99) { b *= sx; h *= sy; }
      else if (Math.abs(rel - 90) < 0.01) { b *= sy; h *= sx; }
      else { var m = Math.sqrt(sx * sy); b *= m; h *= m; }
      return { id: st.id, x: rund(q[0] - b / 2), y: rund(q[1] - h / 2), b: rund(b), h: rund(h) };
    });
  };

  /* Spiegeln als Ganzes: Lagen um die Mitte des Gruppenrahmens spiegeln ('h' = links/rechts, 'v' = oben/unten), je Objekt spiegelH/V umschalten
     und die Drehung d zu 360 - d; die Gruppen darin ebenso (Drehung, Flags). */
  L.spiegeleGruppe = function (seite, u, achse) {
    var th = L.gruppenWinkel(seite, u), k = L.gruppenKasten(u, th), f = achse === 'v' ? 'spiegelV' : 'spiegelH';
    u.forEach(function (r) {
      var mx = r.x + r.b / 2, my = r.y + r.h / 2;
      if (achse === 'v') my = 2 * k.cy - my; else mx = 2 * k.cx - mx;
      r.x = rund(mx - r.b / 2); r.y = rund(my - r.h / 2);
      if (r[f]) delete r[f]; else r[f] = true;
      var d = norm(360 - (+r.drehung || 0)); if (d) r.drehung = d; else delete r.drehung;
    });
    baum(seite, u).forEach(function (g) { g.drehung = norm(360 - (+g.drehung || 0)); g[f] = !g[f]; });
  };
})();
