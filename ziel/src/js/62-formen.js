/* == 62-formen.js: Formen, Linien, Pfeile (P7). Besitzer: Paket B ==
   Rahmentyp 'form' nach AUFBAU §16: { form, fuellung, linie, linienbreite (pt), text, textfarbe, textgroesse (pt), fett }, 21 Formnamen.
   LW.formen.pfad(form, b, h, linienbreite) liefert die Geometrie (SVG-Pfaddaten in mm) für die Anzeige (SVG) und für male() (Path2D auf Leinwand).
   Befehle: form.einfuegen (arg: Formname, sonst Galerie), form.eigenschaften (Dialog). Doppelklick auf eine Form mit Textfläche: Text direkt
   in der Form schreiben (U2b, unten bei «Text direkt in der Form schreiben»). Nicht gebaut: Punkte der Form ziehen, Verlauf, Schatten, Text neben der Mitte. */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui, O = LW.objekte;
  var F = LW.formen = {};
  var PT = 25.4 / 72;                    // 1 pt in mm
  var NS = 'http://www.w3.org/2000/svg';
  var PAD = 1.5;                         // Innenabstand des Textes in mm

  /* id, Name, Gruppe, Startgrösse (mm) auf einer A4-Seite; auf Folien ×1.6.
     Die 21 ersten Einträge (Runde 1) behalten Namen und Geometrie; nur ihre Gruppe ist neu geordnet (die Gruppe steht nicht im Dokument). */
  var FORMEN = [
    ['rechteck', 'Rechteck', 'Grundformen', 50, 32], ['rund-rechteck', 'Abgerundetes Rechteck', 'Grundformen', 50, 32],
    ['ellipse', 'Ellipse', 'Grundformen', 50, 34], ['dreieck', 'Dreieck', 'Grundformen', 44, 38], ['raute', 'Raute', 'Grundformen', 48, 36],
    ['fuenfeck', 'Fünfeck', 'Grundformen', 42, 40], ['sechseck', 'Sechseck', 'Grundformen', 48, 38],
    ['trapez', 'Trapez', 'Grundformen', 50, 32], ['parallelogramm', 'Parallelogramm', 'Grundformen', 50, 32],
    ['pfeil-rechts', 'Pfeil nach rechts', 'Pfeile', 56, 28], ['pfeil-links', 'Pfeil nach links', 'Pfeile', 56, 28],
    ['pfeil-oben', 'Pfeil nach oben', 'Pfeile', 28, 56], ['pfeil-unten', 'Pfeil nach unten', 'Pfeile', 28, 56],
    ['doppelpfeil', 'Doppelpfeil', 'Pfeile', 60, 28],
    ['sprechblase', 'Sprechblase', 'Sprechblasen', 56, 40], ['stern', 'Stern', 'Sterne und Zeichen', 42, 40],
    ['herz', 'Herz', 'Sterne und Zeichen', 42, 38], ['wolke', 'Wolke', 'Sterne und Zeichen', 54, 36],
    ['kreuz', 'Kreuz', 'Sterne und Zeichen', 36, 36],
    ['linie', 'Linie', 'Klammern und Linien', 60, 6], ['pfeil-linie', 'Linie mit Pfeil', 'Klammern und Linien', 60, 8],
    /* neu in Runde 2 */
    ['quadrat', 'Quadrat', 'Grundformen', 36, 36], ['kreis', 'Kreis', 'Grundformen', 36, 36],
    ['dreieck-rechtwinklig', 'Rechtwinkliges Dreieck', 'Grundformen', 44, 38], ['achteck', 'Achteck', 'Grundformen', 40, 40],
    ['halbkreis', 'Halbkreis', 'Grundformen', 50, 26], ['viertelkreis', 'Viertelkreis', 'Grundformen', 36, 36],
    ['ring', 'Ring', 'Grundformen', 40, 40], ['rahmen', 'Rahmen', 'Grundformen', 50, 36],
    ['zylinder', 'Zylinder', 'Grundformen', 32, 44], ['wuerfel', 'Würfel', 'Grundformen', 40, 40],
    ['tropfen', 'Tropfen', 'Grundformen', 30, 42], ['mond', 'Mond', 'Grundformen', 30, 40], ['blitz', 'Blitz', 'Grundformen', 30, 44],
    ['schild', 'Schild', 'Grundformen', 34, 42], ['banner', 'Banner', 'Grundformen', 60, 30], ['band', 'Band', 'Grundformen', 60, 20],
    ['fahne', 'Fahne', 'Grundformen', 44, 42], ['notizzettel', 'Notizzettel (Ecke gefaltet)', 'Grundformen', 44, 40],
    ['ecke-abgeschnitten', 'Abgeschnittene Ecke', 'Grundformen', 50, 34],
    ['pfeil-oben-rechts', 'Pfeil nach oben rechts', 'Pfeile', 40, 40], ['pfeil-oben-links', 'Pfeil nach oben links', 'Pfeile', 40, 40],
    ['pfeil-unten-rechts', 'Pfeil nach unten rechts', 'Pfeile', 40, 40], ['pfeil-unten-links', 'Pfeil nach unten links', 'Pfeile', 40, 40],
    ['pfeil-knick-rechts-oben', 'Pfeil mit Knick (rechts, nach oben)', 'Pfeile', 44, 40], ['pfeil-knick-rechts-unten', 'Pfeil mit Knick (rechts, nach unten)', 'Pfeile', 44, 40],
    ['wendepfeil', 'Wendepfeil (U)', 'Pfeile', 44, 44], ['kreispfeil', 'Kreispfeil', 'Pfeile', 40, 40],
    ['chevron', 'Chevron (Winkel)', 'Pfeile', 44, 28], ['fuenfeck-pfeil', 'Fünfeck-Pfeil (Prozessschritt)', 'Pfeile', 52, 28],
    ['pfeil-gestreift', 'Pfeil nach rechts, gestreift', 'Pfeile', 58, 28], ['pfeil-kerbe', 'Pfeil nach rechts mit Kerbe', 'Pfeile', 56, 28],
    ['vierfachpfeil', 'Vierfachpfeil', 'Pfeile', 44, 44], ['doppelpfeil-senkrecht', 'Doppelpfeil senkrecht', 'Pfeile', 28, 60],
    ['sprechblase-rund', 'Sprechblase, rund', 'Sprechblasen', 54, 42], ['sprechblase-eckig', 'Sprechblase, eckig', 'Sprechblasen', 54, 40],
    ['denkblase', 'Denkblase', 'Sprechblasen', 56, 44], ['sprechblase-links', 'Sprechblase mit Spitze links', 'Sprechblasen', 56, 40],
    ['sprechblase-rechts', 'Sprechblase mit Spitze rechts', 'Sprechblasen', 56, 40], ['sprechblase-mitte', 'Sprechblase mit Spitze unten Mitte', 'Sprechblasen', 56, 40],
    ['ausruf', 'Ausruf (Zackenblase)', 'Sprechblasen', 56, 44],
    ['stern-4', 'Stern mit 4 Zacken', 'Sterne und Zeichen', 40, 40], ['stern-6', 'Stern mit 6 Zacken', 'Sterne und Zeichen', 40, 40],
    ['stern-8', 'Stern mit 8 Zacken', 'Sterne und Zeichen', 40, 40], ['stern-12', 'Stern mit 12 Zacken', 'Sterne und Zeichen', 40, 40],
    ['siegel-16', 'Zackenstern (Siegel, 16 Zacken)', 'Sterne und Zeichen', 40, 40], ['siegel-24', 'Zackenstern (Siegel, 24 Zacken)', 'Sterne und Zeichen', 40, 40],
    ['plus', 'Plus', 'Sterne und Zeichen', 30, 30], ['minus', 'Minus', 'Sterne und Zeichen', 30, 30], ['mal', 'Mal (Kreuz diagonal)', 'Sterne und Zeichen', 30, 30],
    ['haken', 'Haken', 'Sterne und Zeichen', 32, 28], ['fragezeichen', 'Fragezeichen', 'Sterne und Zeichen', 26, 44],
    ['sonne', 'Sonne', 'Sterne und Zeichen', 40, 40], ['blume', 'Blume', 'Sterne und Zeichen', 40, 40],
    ['zahnrad', 'Zahnrad', 'Sterne und Zeichen', 40, 40], ['puzzle', 'Puzzle-Teil', 'Sterne und Zeichen', 40, 40],
    ['start-ende', 'Start/Ende (Stadion)', 'Ablauf', 44, 20], ['dokument', 'Dokument', 'Ablauf', 44, 30], ['datenbank', 'Datenbank', 'Ablauf', 32, 42],
    ['handeingabe', 'Handeingabe', 'Ablauf', 46, 28], ['verzoegerung', 'Verzögerung', 'Ablauf', 44, 28], ['speicher', 'Speicher', 'Ablauf', 46, 28],
    ['unterprogramm', 'Unterprogramm', 'Ablauf', 46, 28], ['manuelle-operation', 'Manuelle Operation', 'Ablauf', 46, 28],
    ['klammer-geschweift-links', 'Geschweifte Klammer links', 'Klammern und Linien', 12, 50], ['klammer-geschweift-rechts', 'Geschweifte Klammer rechts', 'Klammern und Linien', 12, 50],
    ['klammer-geschweift-oben', 'Geschweifte Klammer oben', 'Klammern und Linien', 50, 12], ['klammer-geschweift-unten', 'Geschweifte Klammer unten', 'Klammern und Linien', 50, 12],
    ['klammer-eckig-links', 'Eckige Klammer links', 'Klammern und Linien', 10, 50], ['klammer-eckig-rechts', 'Eckige Klammer rechts', 'Klammern und Linien', 10, 50],
    ['klammer-rund-links', 'Runde Klammer links', 'Klammern und Linien', 10, 50], ['klammer-rund-rechts', 'Runde Klammer rechts', 'Klammern und Linien', 10, 50],
    ['linie-zwei-pfeile', 'Linie mit zwei Pfeilen', 'Klammern und Linien', 60, 8], ['bogen', 'Bogen', 'Klammern und Linien', 50, 24],
    ['winkel-linie', 'Winkel-Linie (Ellbogen)', 'Klammern und Linien', 34, 24], ['stufen-linie', 'Stufen-Linie', 'Klammern und Linien', 44, 24]
  ].map(function (x) { return { id: x[0], name: x[1], gruppe: x[2], b: x[3], h: x[4] }; });
  F.FORMEN = FORMEN;
  F.GRUPPEN = ['Grundformen', 'Pfeile', 'Sprechblasen', 'Sterne und Zeichen', 'Ablauf', 'Klammern und Linien'];
  /* Einträge der Gruppe «Ablauf», die auf eine vorhandene Form zeigen (kein zweiter Formname, im Dokument steht das Ziel) */
  var VERWEISE = [
    { id: 'ablauf-vorgang', name: 'Vorgang', gruppe: 'Ablauf', ziel: 'rechteck', b: 44, h: 24 },
    { id: 'ablauf-entscheidung', name: 'Entscheidung', gruppe: 'Ablauf', ziel: 'raute', b: 44, h: 32 },
    { id: 'ablauf-ein-ausgabe', name: 'Ein-/Ausgabe', gruppe: 'Ablauf', ziel: 'parallelogramm', b: 46, h: 26 },
    { id: 'ablauf-vorbereitung', name: 'Vorbereitung', gruppe: 'Ablauf', ziel: 'sechseck', b: 46, h: 28 },
    { id: 'ablauf-verbinder', name: 'Verbinder', gruppe: 'Ablauf', ziel: 'kreis', b: 14, h: 14 }
  ];
  F.VERWEISE = VERWEISE;
  function def(id) { for (var i = 0; i < FORMEN.length; i++) if (FORMEN[i].id === id) return FORMEN[i]; return null; }
  F.def = def;
  function verweis(id) { for (var i = 0; i < VERWEISE.length; i++) if (VERWEISE[i].id === id) return VERWEISE[i]; return null; }
  /* Formen ohne Füllung und ohne Text (offene Linien, Klammern, Bögen): wie «linie» behandelt */
  var OFFEN = { 'linie': 1, 'pfeil-linie': 1, 'linie-zwei-pfeile': 1, 'bogen': 1, 'winkel-linie': 1, 'stufen-linie': 1,
    'klammer-geschweift-links': 1, 'klammer-geschweift-rechts': 1, 'klammer-geschweift-oben': 1, 'klammer-geschweift-unten': 1,
    'klammer-eckig-links': 1, 'klammer-eckig-rechts': 1, 'klammer-rund-links': 1, 'klammer-rund-rechts': 1 };
  function istLinie(id) { return OFFEN[id] === 1; }
  F.istLinie = istLinie;

  /* ---------- Neue Formen (Runde 2) ----------
     Jede Form ist eine Funktion: NEU[id](c) -> { d, t } oder { teile: [{ d, art, regel }], t }.
     c ist der Zeichenkasten (Masse in mm, Koordinaten u, v als Anteil der Fläche innerhalb der halben Linienbreite).
     art: 'form' (gefüllt und mit Linie), 'linie' (nur Linie, ohne Füllung), 'spitze' (Pfeilspitze, mit Linienfarbe gefüllt), 'detail' (Innenlinie einer Form).
     regel: 'evenodd' für Löcher (Ring, Rahmen, Zahnrad). t = Textfeld als Anteil [u0, v0, u1, v1] oder null. */
  var NEU = {};
  function reg(id, fn) { NEU[id] = fn; }
  function spX(p) { return p.map(function (q) { return [1 - q[0], q[1]]; }); }
  function spY(p) { return p.map(function (q) { return [q[0], 1 - q[1]]; }); }
  function transp(p) { return p.map(function (q) { return [q[1], q[0]]; }); }
  function rad(g) { return g * Math.PI / 180; }
  function ktx(bi, hi, lwmm, X, Y, n) {
    var c = { bi: bi, hi: hi, S: Math.min(bi, hi), lw: lwmm, n: n, X: X, Y: Y };
    c.pu = function (k) { return k * c.S / bi; };                 // k Anteile der kürzeren Seite, als Anteil der Breite
    c.pv = function (k) { return k * c.S / hi; };                 // dasselbe als Anteil der Höhe
    c.P = function (u, v) { return n(X(u)) + ' ' + n(Y(v)); };
    c.M = function (u, v) { return 'M' + c.P(u, v); };
    c.L = function (u, v) { return 'L' + c.P(u, v); };
    c.pts = function (p, zu) { var s = ''; p.forEach(function (q, i) { s += (i ? 'L' : 'M') + c.P(q[0], q[1]); }); return s + (zu === false ? '' : 'Z'); };
    c.A = function (rx, ry, gross, dreh, eu, ev) { return 'A' + n(rx * bi) + ' ' + n(ry * hi) + ' 0 ' + gross + ' ' + dreh + ' ' + c.P(eu, ev); };   // Radien als Anteil
    c.AM = function (r, gross, dreh, eu, ev) { return 'A' + n(r) + ' ' + n(r) + ' 0 ' + gross + ' ' + dreh + ' ' + c.P(eu, ev); };               // Radius in mm
    c.C = function (a1, b1, a2, b2, e1, e2) { return 'C' + c.P(a1, b1) + ' ' + c.P(a2, b2) + ' ' + c.P(e1, e2); };
    c.ell = function (cx, cy, rx, ry) { return c.M(cx - rx, cy) + c.A(rx, ry, 0, 1, cx + rx, cy) + c.A(rx, ry, 0, 1, cx - rx, cy) + 'Z'; };
    return c;
  }
  function normiere(p) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    p.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    return { p: p.map(function (q) { return [(q[0] - x0) / (x1 - x0), (q[1] - y0) / (y1 - y0)]; }), bx: x1 - x0, by: y1 - y0 };
  }
  /* Stern mit nz Zacken, ri = Innenradius (Anteil), Spitze oben; füllt die Fläche */
  function sternForm(nz, ri) {
    return function (c) {
      var p = [], k, w, r;
      for (k = 0; k < nz * 2; k++) { w = rad(-90 + 180 / nz * k); r = k % 2 ? ri : 1; p.push([r * Math.cos(w), r * Math.sin(w)]); }
      var nm = normiere(p), hu = ri * 0.66 / nm.bx, hv = ri * 0.66 / nm.by;
      return { d: c.pts(nm.p), t: [0.5 - hu, 0.5 - hv, 0.5 + hu, 0.5 + hv] };
    };
  }
  reg('stern-4', sternForm(4, 0.3)); reg('stern-6', sternForm(6, 0.52)); reg('stern-8', sternForm(8, 0.6)); reg('stern-12', sternForm(12, 0.72));
  reg('siegel-16', sternForm(16, 0.9)); reg('siegel-24', sternForm(24, 0.92));

  /* --- Grundformen --- */
  reg('quadrat', function (c) {
    var hu = c.pu(0.5), hv = c.pv(0.5);
    return { d: c.pts([[0.5 - hu, 0.5 - hv], [0.5 + hu, 0.5 - hv], [0.5 + hu, 0.5 + hv], [0.5 - hu, 0.5 + hv]]), t: [0.5 - hu * 0.98, 0.5 - hv * 0.98, 0.5 + hu * 0.98, 0.5 + hv * 0.98] };
  });
  reg('kreis', function (c) {
    var hu = c.pu(0.5), hv = c.pv(0.5);
    return { d: c.ell(0.5, 0.5, hu, hv), t: [0.5 - hu * 0.69, 0.5 - hv * 0.69, 0.5 + hu * 0.69, 0.5 + hv * 0.69] };
  });
  reg('dreieck-rechtwinklig', function (c) { return { d: c.pts([[0, 0], [0, 1], [1, 1]]), t: [0.03, 0.5, 0.48, 0.97] }; });
  reg('achteck', function (c) {
    var k = 0.2929;
    return { d: c.pts([[k, 0], [1 - k, 0], [1, k], [1, 1 - k], [1 - k, 1], [k, 1], [0, 1 - k], [0, k]]), t: [0.16, 0.16, 0.84, 0.84] };
  });
  reg('halbkreis', function (c) { return { d: c.M(0, 1) + c.A(0.5, 1, 0, 1, 1, 1) + 'Z', t: [0.2, 0.3, 0.8, 0.98] }; });
  reg('viertelkreis', function (c) { return { d: c.M(0, 1) + c.L(0, 0) + c.A(1, 1, 0, 1, 1, 1) + 'Z', t: [0.04, 0.38, 0.58, 0.96] }; });
  reg('ring', function (c) {
    var rx = 0.5 - c.pu(0.2), ry = 0.5 - c.pv(0.2);
    return { teile: [{ d: c.ell(0.5, 0.5, 0.5, 0.5) + c.ell(0.5, 0.5, rx, ry), art: 'form', regel: 'evenodd' }], t: [0.5 - rx * 0.69, 0.5 - ry * 0.69, 0.5 + rx * 0.69, 0.5 + ry * 0.69] };
  });
  reg('rahmen', function (c) {
    var tu = c.pu(0.16), tv = c.pv(0.16);
    return { teile: [{ d: c.pts([[0, 0], [1, 0], [1, 1], [0, 1]]) + c.pts([[tu, tv], [1 - tu, tv], [1 - tu, 1 - tv], [tu, 1 - tv]]), art: 'form', regel: 'evenodd' }], t: [tu + 0.01, tv + 0.01, 1 - tu - 0.01, 1 - tv - 0.01] };
  });
  function zylinderMass(c) { var rxm = c.bi / 2, rym = Math.min(0.14 * c.hi, 0.35 * rxm); return rym / c.hi; }
  reg('zylinder', function (c) {
    var e = zylinderMass(c);
    return { teile: [{ d: c.M(0, e) + c.A(0.5, e, 0, 1, 1, e) + c.L(1, 1 - e) + c.A(0.5, e, 0, 1, 0, 1 - e) + 'Z', art: 'form' },
      { d: c.M(0, e) + c.A(0.5, e, 0, 0, 1, e), art: 'detail' }], t: [0.04, 2 * e + 0.02, 0.96, 1 - e - 0.02] };
  });
  reg('wuerfel', function (c) {
    var du = c.pu(0.24), dv = c.pv(0.24);
    return { teile: [{ d: c.pts([[0, dv], [du, 0], [1, 0], [1, 1 - dv], [1 - du, 1], [0, 1]]), art: 'form' },
      { d: c.M(0, dv) + c.L(1 - du, dv) + c.L(1, 0) + c.M(1 - du, dv) + c.L(1 - du, 1), art: 'detail' }], t: [0.04, dv + 0.04, 1 - du - 0.04, 0.96] };
  });
  reg('tropfen', function (c) {
    return { d: c.M(0.5, 0) + c.C(0.5, 0, 1, 0.45, 1, 0.68) + c.C(1, 0.86, 0.78, 1, 0.5, 1) + c.C(0.22, 1, 0, 0.86, 0, 0.68) + c.C(0, 0.45, 0.5, 0, 0.5, 0) + 'Z', t: [0.22, 0.5, 0.78, 0.9] };
  });
  reg('mond', function (c) {
    var s = 1 / 0.825;
    return { d: c.M(0.825 * s, 0.12) + c.A(0.5 * s, 0.5, 1, 0, 0.825 * s, 0.88) + c.A(0.4 * s, 0.4, 1, 1, 0.825 * s, 0.12) + 'Z', t: [0.06, 0.36, 0.34, 0.64] };
  });
  reg('blitz', function (c) {
    return { d: c.pts([[0.6, 0], [0.2, 0.55], [0.47, 0.55], [0.35, 1], [0.8, 0.4], [0.52, 0.4], [0.72, 0]].map(function (q) { return [(q[0] - 0.2) / 0.6, q[1]]; })), t: null };
  });
  reg('schild', function (c) {
    return { d: c.M(0, 0) + c.L(1, 0) + c.L(1, 0.5) + c.C(1, 0.78, 0.7, 0.92, 0.5, 1) + c.C(0.3, 0.92, 0, 0.78, 0, 0.5) + 'Z', t: [0.12, 0.1, 0.88, 0.62] };
  });
  reg('banner', function (c) {
    var p = [[0.14, 0], [0.86, 0], [0.86, 0.22], [1, 0.22], [0.93, 0.6], [1, 0.98], [0.86, 0.98], [0.86, 0.78], [0.14, 0.78], [0.14, 0.98], [0, 0.98], [0.07, 0.6], [0, 0.22], [0.14, 0.22]];
    return { teile: [{ d: c.pts(p), art: 'form' }, { d: c.M(0.14, 0.22) + c.L(0.14, 0.78) + c.M(0.86, 0.22) + c.L(0.86, 0.78), art: 'detail' }], t: [0.17, 0.04, 0.83, 0.74] };
  });
  reg('band', function (c) {
    var k = Math.min(0.14, 0.5 * c.hi / c.bi);
    return { d: c.pts([[0, 0], [1, 0], [1 - k, 0.5], [1, 1], [0, 1], [k, 0.5]]), t: [k + 0.02, 0.06, 1 - k - 0.02, 0.94] };
  });
  reg('fahne', function (c) {
    var pu = c.pu(0.06);
    return { d: c.M(0, 0) + c.L(pu, 0) + c.L(pu, 0.08) + c.C(0.3, 0, 0.62, 0.2, 0.98, 0.08) + c.L(0.98, 0.6) + c.C(0.62, 0.72, 0.3, 0.52, pu, 0.6) + c.L(pu, 1) + c.L(0, 1) + 'Z', t: [pu + 0.1, 0.2, 0.9, 0.5] };
  });
  reg('notizzettel', function (c) {
    var fu = c.pu(0.22), fv = c.pv(0.22);
    return { teile: [{ d: c.pts([[0, 0], [1, 0], [1, 1 - fv], [1 - fu, 1], [0, 1]]), art: 'form' },
      { d: c.M(1 - fu, 1) + c.L(1 - fu, 1 - fv) + c.L(1, 1 - fv), art: 'detail' }], t: [0.04, 0.04, 0.96, 1 - fv - 0.02] };
  });
  reg('ecke-abgeschnitten', function (c) {
    var ku = c.pu(0.25), kv = c.pv(0.25);
    return { d: c.pts([[0, 0], [1 - ku, 0], [1, kv], [1, 1], [0, 1]]), t: [0.03, kv + 0.01, 0.97, 0.97] };
  });

  /* --- Pfeile --- */
  function diagPfeil(sx, sy) {
    return function (c) {
      var p = [[1, 0], [1, 0.5], [0.84, 0.34], [0.18, 1], [0, 0.82], [0.66, 0.16], [0.5, 0]];
      if (sx) p = spX(p); if (sy) p = spY(p);
      return { d: c.pts(p), t: null };
    };
  }
  reg('pfeil-oben-rechts', diagPfeil(false, false)); reg('pfeil-oben-links', diagPfeil(true, false));
  reg('pfeil-unten-rechts', diagPfeil(false, true)); reg('pfeil-unten-links', diagPfeil(true, true));
  function knickPfeil(unten) {
    return function (c) {
      var tu = c.pu(0.22), tv = c.pv(0.22), au = c.pu(0.5), hv = c.pv(0.4), xl = 1 - au / 2 - tu / 2, xr = 1 - au / 2 + tu / 2;
      var p = [[0, 1 - tv], [xl, 1 - tv], [xl, hv], [1 - au, hv], [1 - au / 2, 0], [1, hv], [xr, hv], [xr, 1], [0, 1]];
      return { d: c.pts(unten ? spY(p) : p), t: null };
    };
  }
  reg('pfeil-knick-rechts-oben', knickPfeil(false)); reg('pfeil-knick-rechts-unten', knickPfeil(true));
  reg('wendepfeil', function (c) {
    var tu = c.pu(0.2), tv = c.pv(0.2), au = c.pu(0.5), hv = c.pv(0.4), xl = 1 - au / 2 - tu / 2, xr = 1 - au / 2 + tu / 2, hb = 1 - hv;
    var rxo = xr * c.bi / 2, ryo = Math.min(rxo, 0.45 * c.hi), ro = ryo / c.hi;
    var rxi = (xl - tu) * c.bi / 2, ryi = Math.max(0.01, ryo - tv * c.hi);
    return { d: c.M(0, 1) + c.L(0, ro) + c.A(rxo / c.bi, ryo / c.hi, 0, 1, xr, ro) + c.L(xr, hb) + c.L(1, hb) + c.L(1 - au / 2, 1) + c.L(1 - au, hb) + c.L(xl, hb) + c.L(xl, ro)
      + c.A(rxi / c.bi, ryi / c.hi, 0, 0, tu, ro) + c.L(tu, 1) + 'Z', t: null };
  });
  reg('kreispfeil', function (c) {
    var a0 = -40, a1 = 215, da = 28, ro = 0.4, ri = 0.28, rm = 0.34, rf = 0.12;
    function Q(r, g) { return [0.5 + r * Math.cos(rad(g)), 0.5 + r * Math.sin(rad(g))]; }
    var s = Q(ro, a0), e = Q(ro, a1), h1 = Q(rm + rf, a1), sp = Q(rm, a1 + da), h2 = Q(rm - rf, a1), ie = Q(ri, a1), is = Q(ri, a0);
    return { d: c.M(s[0], s[1]) + c.A(ro, ro, 1, 1, e[0], e[1]) + c.L(h1[0], h1[1]) + c.L(sp[0], sp[1]) + c.L(h2[0], h2[1]) + c.L(ie[0], ie[1]) + c.A(ri, ri, 1, 0, is[0], is[1]) + 'Z', t: null };
  });
  reg('chevron', function (c) {
    var k = Math.min(0.5 * c.hi, 0.4 * c.bi) / c.bi;
    return { d: c.pts([[0, 0], [1 - k, 0], [1, 0.5], [1 - k, 1], [0, 1], [k, 0.5]]), t: [k, 0.06, 1 - k, 0.94] };
  });
  reg('fuenfeck-pfeil', function (c) {
    var k = Math.min(0.5 * c.hi, 0.4 * c.bi) / c.bi;
    return { d: c.pts([[0, 0], [1 - k, 0], [1, 0.5], [1 - k, 1], [0, 1]]), t: [0.02, 0.06, 1 - k, 0.94] };
  });
  reg('pfeil-gestreift', function (c) {
    var su = c.pu(0.1), u = Math.min(c.bi * 0.55, c.hi * 0.6) / c.bi, x0 = 4 * su;
    var body = [[x0, 0.25], [1 - u, 0.25], [1 - u, 0], [1, 0.5], [1 - u, 1], [1 - u, 0.75], [x0, 0.75]];
    return { d: c.pts([[0, 0.25], [su, 0.25], [su, 0.75], [0, 0.75]]) + c.pts([[2 * su, 0.25], [3 * su, 0.25], [3 * su, 0.75], [2 * su, 0.75]]) + c.pts(body), t: [x0, 0.25, 1 - u, 0.75] };
  });
  reg('pfeil-kerbe', function (c) {
    var u = Math.min(c.bi * 0.55, c.hi * 0.6) / c.bi, nu = Math.min(0.25 * c.hi / c.bi, 0.3);
    return { d: c.pts([[0, 0.25], [1 - u, 0.25], [1 - u, 0], [1, 0.5], [1 - u, 1], [1 - u, 0.75], [0, 0.75], [nu, 0.5]]), t: [nu + 0.01, 0.25, 1 - u, 0.75] };
  });
  reg('vierfachpfeil', function (c) {
    var au = c.pu(0.22), av = c.pv(0.22), hu = c.pu(0.18), hv = c.pv(0.18), su = c.pu(0.07), sv = c.pv(0.07);
    var p = [[0.5, 0], [0.5 + hu, av], [0.5 + su, av], [0.5 + su, 0.5 - sv], [1 - au, 0.5 - sv], [1 - au, 0.5 - hv], [1, 0.5], [1 - au, 0.5 + hv], [1 - au, 0.5 + sv],
      [0.5 + su, 0.5 + sv], [0.5 + su, 1 - av], [0.5 + hu, 1 - av], [0.5, 1], [0.5 - hu, 1 - av], [0.5 - su, 1 - av], [0.5 - su, 0.5 + sv],
      [au, 0.5 + sv], [au, 0.5 + hv], [0, 0.5], [au, 0.5 - hv], [au, 0.5 - sv], [0.5 - su, 0.5 - sv], [0.5 - su, av], [0.5 - hu, av]];
    return { d: c.pts(p), t: null };
  });
  reg('doppelpfeil-senkrecht', function (c) {
    var v = Math.min(c.hi * 0.3, c.bi * 0.6) / c.hi;
    return { d: c.pts([[0.5, 0], [0, v], [0.25, v], [0.25, 1 - v], [0, 1 - v], [0.5, 1], [1, 1 - v], [0.75, 1 - v], [0.75, v], [1, v]]), t: [0.25, v, 0.75, 1 - v] };
  });

  /* --- Sprechblasen --- */
  function blaseMitSpitze(x1, x2, spitze) {
    return function (c) {
      var bh = 0.78, r2 = Math.min(c.bi, bh * c.hi) * 0.15, a = r2 / c.bi, k = r2 / c.hi;
      var l = Math.max(a + 0.02, x1), r = Math.min(1 - a - 0.02, x2), sp = Math.max(0.02, Math.min(0.98, spitze));
      return { d: c.M(a, 0) + c.L(1 - a, 0) + c.A(a, k, 0, 1, 1, k) + c.L(1, bh - k) + c.A(a, k, 0, 1, 1 - a, bh) + c.L(r, bh) + c.L(sp, 1) + c.L(l, bh) + c.L(a, bh)
        + c.A(a, k, 0, 1, 0, bh - k) + c.L(0, k) + c.A(a, k, 0, 1, a, 0) + 'Z', t: [0.04, 0.05, 0.96, bh - 0.05] };
    };
  }
  reg('sprechblase-links', blaseMitSpitze(0.12, 0.3, 0.06)); reg('sprechblase-rechts', blaseMitSpitze(0.7, 0.88, 0.94)); reg('sprechblase-mitte', blaseMitSpitze(0.4, 0.6, 0.5));
  reg('sprechblase-eckig', function (c) {
    return { d: c.pts([[0, 0], [1, 0], [1, 0.78], [0.4, 0.78], [0.15, 1], [0.22, 0.78], [0, 0.78]]), t: [0.03, 0.05, 0.97, 0.73] };
  });
  reg('sprechblase-rund', function (c) {
    var cy = 0.41, ry = 0.41;
    function E(g) { return [0.5 + 0.5 * Math.cos(rad(g)), cy + ry * Math.sin(rad(g))]; }
    var pb = E(140), pa = E(100);
    return { d: c.M(pb[0], pb[1]) + c.A(0.5, ry, 1, 1, pa[0], pa[1]) + c.L(0.1, 1) + 'Z', t: [0.15, 0.13, 0.85, 0.69] };
  });
  reg('denkblase', function (c) {
    var cy = 0.37, hb = 0.74, nz, rxm, rym, it, h = 0, kl = Math.min(c.bi, hb * c.hi);
    function umf(rx, ry) { return 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2); }   // Umfang (Näherung)
    nz = Math.max(7, Math.min(40, Math.round(umf(c.bi / 2, hb * c.hi / 2) / (0.55 * kl))));   // Zahl der Bögen: gleichmässige Bläschen auf jedem Seitenverhältnis
    for (it = 0; it < 5; it++) {
      rxm = c.bi / 2 - h; rym = hb * c.hi / 2 - h;
      h = 0.3073 * 1.2 * umf(rxm, rym) / nz;
    }
    var mx = c.X(0.5), my = c.Y(cy), pts = [], k, w, d, ch, ST = 720, lang = [0], j, wj, wl = rad(-90), ll = 0;
    for (j = 1; j <= ST; j++) {   // Punkte in gleichen Abständen entlang der Ellipse (gleich grosse Bögen)
      wj = rad(-90 + 360 * j / ST);
      ll += Math.sqrt(Math.pow(rxm * (Math.cos(wj) - Math.cos(wl)), 2) + Math.pow(rym * (Math.sin(wj) - Math.sin(wl)), 2)); lang.push(ll); wl = wj;
    }
    for (k = 0, j = 0; k < nz; k++) {
      while (j < ST && lang[j] < ll * k / nz) j++;
      w = rad(-90 + 360 * j / ST); pts.push([mx + rxm * Math.cos(w), my + rym * Math.sin(w)]);
    }
    d = 'M' + c.n(pts[0][0]) + ' ' + c.n(pts[0][1]);
    for (k = 1; k <= nz; k++) {
      var q = pts[k % nz], pr = pts[k - 1];
      ch = Math.sqrt((q[0] - pr[0]) * (q[0] - pr[0]) + (q[1] - pr[1]) * (q[1] - pr[1]));
      d += 'A' + c.n(ch * 0.56) + ' ' + c.n(ch * 0.56) + ' 0 0 1 ' + c.n(q[0]) + ' ' + c.n(q[1]);
    }
    d += 'Z' + c.ell(0.2, 0.84, 0.07, 0.07) + c.ell(0.09, 0.95, 0.045, 0.045);
    var ru = rxm / c.bi, rv = rym / c.hi;
    return { d: d, t: [0.5 - 0.6 * ru, cy - 0.6 * rv, 0.5 + 0.6 * ru, cy + 0.6 * rv] };
  });
  reg('ausruf', function (c) {
    var rr = [1, 0.86, 0.97, 0.82, 1, 0.9, 0.95, 0.84, 1, 0.88, 0.96, 0.83], p = [], k, w;
    for (k = 0; k < 24; k++) { w = rad(-90 + 15 * k + (k % 2 ? 0 : (k % 4 ? 2 : -2))); p.push([(k % 2 ? 0.6 : rr[k / 2]) * Math.cos(w), (k % 2 ? 0.6 : rr[k / 2]) * Math.sin(w)]); }
    var nm = normiere(p), hu = 0.6 * 0.66 / nm.bx, hv = 0.6 * 0.66 / nm.by;
    return { d: c.pts(nm.p), t: [0.5 - hu, 0.5 - hv, 0.5 + hu, 0.5 + hv] };
  });

  /* --- Zeichen --- */
  reg('plus', function (c) {
    var hu = c.pu(0.14), hv = c.pv(0.14);
    return { d: c.pts([[0.5 - hu, 0], [0.5 + hu, 0], [0.5 + hu, 0.5 - hv], [1, 0.5 - hv], [1, 0.5 + hv], [0.5 + hu, 0.5 + hv], [0.5 + hu, 1], [0.5 - hu, 1], [0.5 - hu, 0.5 + hv], [0, 0.5 + hv], [0, 0.5 - hv], [0.5 - hu, 0.5 - hv]]), t: [0.5 - hu, 0.5 - hv, 0.5 + hu, 0.5 + hv] };
  });
  reg('minus', function (c) {
    var hv = c.pv(0.14);
    return { d: c.pts([[0, 0.5 - hv], [1, 0.5 - hv], [1, 0.5 + hv], [0, 0.5 + hv]]), t: [0.03, 0.5 - hv, 0.97, 0.5 + hv] };
  });
  reg('mal', function (c) {
    var au = c.pu(0.2), av = c.pv(0.2);
    return { d: c.pts([[au, 0], [0.5, 0.5 - av], [1 - au, 0], [1, av], [0.5 + au, 0.5], [1, 1 - av], [1 - au, 1], [0.5, 0.5 + av], [au, 1], [0, 1 - av], [0.5 - au, 0.5], [0, av]]), t: null };
  });
  reg('haken', function (c) {
    var p = [[0, 0.55], [0.15, 0.42], [0.37, 0.66], [0.85, 0.1], [1, 0.24], [0.37, 0.95]].map(function (q) { return [q[0], (q[1] - 0.1) / 0.85]; });
    return { d: c.pts(p), t: null };
  });
  /* Fragezeichen: Mittellinie (Bogen und Stiel) wird zu einem Umriss der Dicke dk verbreitert, dazu der Punkt */
  function verbreitere(m, w) {
    var l = [], r = [], i, a, b, t1, t2, nx, ny, ml, n1, n2, f;
    function nor(p, q) { var dx = q[0] - p[0], dy = q[1] - p[1], z = Math.sqrt(dx * dx + dy * dy); return [-dy / z, dx / z]; }
    for (i = 0; i < m.length; i++) {
      a = i > 0 ? nor(m[i - 1], m[i]) : null; b = i < m.length - 1 ? nor(m[i], m[i + 1]) : null;
      if (!a) { nx = b[0]; ny = b[1]; f = 1; } else if (!b) { nx = a[0]; ny = a[1]; f = 1; } else {
        nx = a[0] + b[0]; ny = a[1] + b[1]; ml = Math.sqrt(nx * nx + ny * ny); nx /= ml; ny /= ml; f = 1 / Math.max(0.5, nx * a[0] + ny * a[1]);
      }
      l.push([m[i][0] + nx * w * f, m[i][1] + ny * w * f]); r.push([m[i][0] - nx * w * f, m[i][1] - ny * w * f]);
    }
    return l.concat(r.reverse());
  }
  reg('fragezeichen', function (c) {
    var m = [], g, R = 0.2, w = 0.065;
    for (g = 185; g <= 420; g += 9) m.push([0.5 + R * Math.cos(rad(g)), 0.31 + R * Math.sin(rad(g))]);
    m.push([0.52, 0.56]); m.push([0.5, 0.62]); m.push([0.5, 0.7]);
    var um = verbreitere(m, w), dot = { x: 0.5, y: 0.885, r: 0.075 }, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    um.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    y1 = Math.max(y1, dot.y + dot.r); x0 = Math.min(x0, dot.x - dot.r); x1 = Math.max(x1, dot.x + dot.r);
    var u = um.map(function (q) { return [(q[0] - x0) / (x1 - x0), (q[1] - y0) / (y1 - y0)]; });
    return { d: c.pts(u) + c.ell((dot.x - x0) / (x1 - x0), (dot.y - y0) / (y1 - y0), dot.r / (x1 - x0), dot.r / (y1 - y0)), t: null };
  });
  reg('sonne', function (c) {
    var d = c.ell(0.5, 0.5, 0.22, 0.22), k, g;
    for (k = 0; k < 12; k++) {
      g = rad(k * 30);
      d += c.pts([[0.5 + 0.5 * Math.cos(g), 0.5 + 0.5 * Math.sin(g)], [0.5 + 0.33 * Math.cos(g + 0.14), 0.5 + 0.33 * Math.sin(g + 0.14)], [0.5 + 0.33 * Math.cos(g - 0.14), 0.5 + 0.33 * Math.sin(g - 0.14)]]);
    }
    return { d: d, t: [0.34, 0.34, 0.66, 0.66] };
  });
  reg('blume', function (c) {
    var nz = 8, cc = 0.33, ra = 0.17, m = cc * Math.cos(Math.PI / nz) + Math.sqrt(ra * ra - Math.pow(cc * Math.sin(Math.PI / nz), 2)), d, k;
    function Q(g) { return [0.5 + m * Math.cos(rad(g)), 0.5 + m * Math.sin(rad(g))]; }
    var s = Q(-22.5);
    d = c.M(s[0], s[1]);
    for (k = 0; k < nz; k++) { var e = Q((k + 0.5) * 45); d += c.A(ra, ra, 0, 1, e[0], e[1]); }
    return { teile: [{ d: d + 'Z', art: 'form' }, { d: c.ell(0.5, 0.5, 0.12, 0.12), art: 'detail' }], t: [0.43, 0.43, 0.57, 0.57] };
  });
  reg('zahnrad', function (c) {
    var nz = 8, p = [], k, g, ro = 0.5, rt = 0.39, per = 360 / nz;
    function Q(r, w) { return [0.5 + r * Math.cos(rad(w)), 0.5 + r * Math.sin(rad(w))]; }
    for (k = 0; k < nz; k++) { g = -90 + k * per; p.push(Q(rt, g - 0.26 * per), Q(ro, g - 0.15 * per), Q(ro, g + 0.15 * per), Q(rt, g + 0.26 * per)); }
    return { teile: [{ d: c.pts(p) + c.ell(0.5, 0.5, 0.16, 0.16), art: 'form', regel: 'evenodd' }], t: [0.39, 0.39, 0.61, 0.61] };
  });
  reg('puzzle', function (c) {
    var rk = 0.085 * c.S, nk = 0.05 * c.S, prot = rk + Math.sqrt(rk * rk - nk * nk), tu = prot / c.bi, tv = prot / c.hi;
    var xr = 1 - tu, xc = xr / 2, yc = (tv + 1) / 2, nu = nk / c.bi, nv = nk / c.hi;
    return { d: c.M(0, tv) + c.L(xc - nu, tv) + c.AM(rk, 1, 1, xc + nu, tv) + c.L(xr, tv) + c.L(xr, yc - nv) + c.AM(rk, 1, 1, xr, yc + nv) + c.L(xr, 1)
      + c.L(xc + nu, 1) + c.AM(rk, 1, 0, xc - nu, 1) + c.L(0, 1) + c.L(0, yc + nv) + c.AM(rk, 1, 0, 0, yc - nv) + 'Z', t: [tu + 0.02, tv + 0.02, xr - 0.02, 1 - tv - 0.02] };
  });

  /* --- Ablauf --- */
  function stadionRadien(c) { var rr = Math.min(c.bi, c.hi) / 2; return [rr / c.bi, rr / c.hi]; }
  reg('start-ende', function (c) {
    var r = stadionRadien(c), ru = r[0], rv = r[1];
    return { d: c.M(ru, 0) + c.L(1 - ru, 0) + c.A(ru, rv, 0, 1, 1, rv) + c.L(1, 1 - rv) + c.A(ru, rv, 0, 1, 1 - ru, 1) + c.L(ru, 1) + c.A(ru, rv, 0, 1, 0, 1 - rv) + c.L(0, rv) + c.A(ru, rv, 0, 1, ru, 0) + 'Z',
      t: [0.3 * ru, 0.3 * rv, 1 - 0.3 * ru, 1 - 0.3 * rv] };
  });
  reg('dokument', function (c) {
    return { d: c.M(0, 0) + c.L(1, 0) + c.L(1, 0.88) + c.C(0.83, 0.76, 0.67, 0.76, 0.5, 0.88) + c.C(0.33, 1, 0.17, 1, 0, 0.88) + 'Z', t: [0.04, 0.05, 0.96, 0.78] };
  });
  reg('datenbank', function (c) {
    var e = zylinderMass(c), k, tel = [{ d: c.M(0, e) + c.A(0.5, e, 0, 1, 1, e) + c.L(1, 1 - e) + c.A(0.5, e, 0, 1, 0, 1 - e) + 'Z', art: 'form' }];
    for (k = 0; k < 3; k++) { var v = e + (1 - 2 * e) * k / 3; tel.push({ d: c.M(0, v) + c.A(0.5, e, 0, 0, 1, v), art: 'detail' }); }
    return { teile: tel, t: null };
  });
  reg('handeingabe', function (c) { return { d: c.pts([[0, 0.2], [1, 0], [1, 1], [0, 1]]), t: [0.03, 0.25, 0.97, 0.97] }; });
  reg('verzoegerung', function (c) {
    var r = stadionRadien(c), ru = r[0], rv = r[1];
    return { d: c.M(0, 0) + c.L(1 - ru, 0) + c.A(ru, rv, 0, 1, 1, rv) + c.L(1, 1 - rv) + c.A(ru, rv, 0, 1, 1 - ru, 1) + c.L(0, 1) + 'Z', t: [0.03, 0.3 * rv, 1 - 0.3 * ru, 1 - 0.3 * rv] };
  });
  reg('speicher', function (c) {
    var k = Math.min(0.25 * c.hi, 0.3 * c.bi) / c.bi;
    return { d: c.M(k, 0) + c.L(1 - k, 0) + c.A(k, 0.5, 0, 1, 1 - k, 1) + c.L(k, 1) + c.A(k, 0.5, 0, 0, k, 0) + 'Z', t: [2 * k, 0.1, 1 - k, 0.9] };
  });
  reg('unterprogramm', function (c) {
    var su = c.pu(0.12);
    return { teile: [{ d: c.pts([[0, 0], [1, 0], [1, 1], [0, 1]]), art: 'form' }, { d: c.M(su, 0) + c.L(su, 1) + c.M(1 - su, 0) + c.L(1 - su, 1), art: 'detail' }], t: [su + 0.01, 0.05, 1 - su - 0.01, 0.95] };
  });
  reg('manuelle-operation', function (c) { return { d: c.pts([[0, 0], [1, 0], [0.8, 1], [0.2, 1]]), t: [0.2, 0.05, 0.8, 0.95] }; });

  /* --- Klammern und Linien (nur Linie, keine Füllung) --- */
  function geschweiftPfad(c, tr, sx, sy) {
    function P(u, v) { var a = tr ? [v, u] : [u, v]; if (sx) a[0] = 1 - a[0]; if (sy) a[1] = 1 - a[1]; return c.P(a[0], a[1]); }
    function C3(a, b, c2, d, e, f) { return 'C' + P(a, b) + ' ' + P(c2, d) + ' ' + P(e, f); }
    return 'M' + P(1, 0) + C3(0.55, 0, 0.5, 0.08, 0.5, 0.25) + 'L' + P(0.5, 0.38) + C3(0.5, 0.46, 0.4, 0.5, 0, 0.5) + C3(0.4, 0.5, 0.5, 0.54, 0.5, 0.62) + 'L' + P(0.5, 0.75) + C3(0.5, 0.92, 0.55, 1, 1, 1);
  }
  reg('klammer-geschweift-links', function (c) { return { teile: [{ d: geschweiftPfad(c, false, false, false), art: 'linie' }], t: null }; });
  reg('klammer-geschweift-rechts', function (c) { return { teile: [{ d: geschweiftPfad(c, false, true, false), art: 'linie' }], t: null }; });
  reg('klammer-geschweift-oben', function (c) { return { teile: [{ d: geschweiftPfad(c, true, false, false), art: 'linie' }], t: null }; });
  reg('klammer-geschweift-unten', function (c) { return { teile: [{ d: geschweiftPfad(c, true, false, true), art: 'linie' }], t: null }; });
  reg('klammer-eckig-links', function (c) { return { teile: [{ d: c.pts([[1, 0], [0, 0], [0, 1], [1, 1]], false), art: 'linie' }], t: null }; });
  reg('klammer-eckig-rechts', function (c) { return { teile: [{ d: c.pts([[0, 0], [1, 0], [1, 1], [0, 1]], false), art: 'linie' }], t: null }; });
  reg('klammer-rund-links', function (c) { return { teile: [{ d: c.M(1, 0) + c.A(1, 0.5, 0, 0, 1, 1), art: 'linie' }], t: null }; });
  reg('klammer-rund-rechts', function (c) { return { teile: [{ d: c.M(0, 0) + c.A(1, 0.5, 0, 1, 0, 1), art: 'linie' }], t: null }; });
  reg('bogen', function (c) { return { teile: [{ d: c.M(0, 1) + c.A(0.5, 1, 0, 1, 1, 1), art: 'linie' }], t: null }; });
  reg('winkel-linie', function (c) { return { teile: [{ d: c.pts([[0, 0], [1, 0], [1, 1]], false), art: 'linie' }], t: null }; });
  reg('stufen-linie', function (c) { return { teile: [{ d: c.pts([[0, 0], [0.5, 0], [0.5, 1], [1, 1]], false), art: 'linie' }], t: null }; });
  reg('linie-zwei-pfeile', function (c) {
    var hd = Math.min(c.bi * 0.4, Math.max(3, c.lw * 4)), hh = Math.min(c.hi / 2, Math.max(1.8, c.lw * 2.2)), x0 = c.X(0), x1 = c.X(1), my = c.Y(0.5), n = c.n;
    return { teile: [{ d: 'M' + n(x0 + hd * 0.8) + ' ' + n(my) + 'L' + n(x1 - hd * 0.8) + ' ' + n(my), art: 'linie' },
      { d: 'M' + n(x1) + ' ' + n(my) + 'L' + n(x1 - hd) + ' ' + n(my - hh) + 'L' + n(x1 - hd) + ' ' + n(my + hh) + 'Z', art: 'spitze' },
      { d: 'M' + n(x0) + ' ' + n(my) + 'L' + n(x0 + hd) + ' ' + n(my - hh) + 'L' + n(x0 + hd) + ' ' + n(my + hh) + 'Z', art: 'spitze' }], t: null };
  });

  /* ---------- Geometrie ----------
     pfad(form, b, h, lw) -> { teile: [{ d, art: 'form' | 'linie' | 'spitze' }], text: { x, y, b, h } | null }, alles in mm, innerhalb 0..b, 0..h
     (die halbe Linienbreite ist schon abgezogen, damit die Linie nicht am Rand abgeschnitten wird). */
  function pfad(form, b, h, lw) {
    var lwmm = (+lw || 0) * PT, ins = lwmm / 2;
    var bi = Math.max(0.2, b - 2 * ins), hi = Math.max(0.2, h - 2 * ins);
    function X(u) { return ins + u * bi; }
    function Y(v) { return ins + v * hi; }
    function n(z) { return Math.round(z * 1000) / 1000; }
    function poly(p) { return 'M' + p.map(function (q) { return n(X(q[0])) + ' ' + n(Y(q[1])); }).join('L') + 'Z'; }
    function spiegelX(p) { return p.map(function (q) { return [1 - q[0], q[1]]; }); }
    function spiegelY(p) { return p.map(function (q) { return [q[0], 1 - q[1]]; }); }
    function arc(rx, ry, ex, ey) { return 'A' + n(rx * bi) + ' ' + n(ry * hi) + ' 0 0 1 ' + n(X(ex)) + ' ' + n(Y(ey)); }
    function M(u, v) { return 'M' + n(X(u)) + ' ' + n(Y(v)); }
    function L(u, v) { return 'L' + n(X(u)) + ' ' + n(Y(v)); }
    var d = null, t = [0, 0, 1, 1], teile = null, p, u, v;
    switch (form) {
      case 'rund-rechteck':
        var rr = Math.min(bi, hi) * 0.2, ru = rr / bi, rv = rr / hi;
        d = M(ru, 0) + L(1 - ru, 0) + arc(ru, rv, 1, rv) + L(1, 1 - rv) + arc(ru, rv, 1 - ru, 1) + L(ru, 1) + arc(ru, rv, 0, 1 - rv) + L(0, rv) + arc(ru, rv, ru, 0) + 'Z';
        t = [0.06, 0.06, 0.94, 0.94]; break;
      case 'ellipse':
        d = M(0, 0.5) + arc(0.5, 0.5, 1, 0.5) + arc(0.5, 0.5, 0, 0.5) + 'Z'; t = [0.146, 0.146, 0.854, 0.854]; break;
      case 'dreieck': d = poly([[0.5, 0], [1, 1], [0, 1]]); t = [0.25, 0.45, 0.75, 0.95]; break;
      case 'raute': d = poly([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]); t = [0.25, 0.25, 0.75, 0.75]; break;
      case 'fuenfeck': d = poly([[0.5, 0], [1, 0.38], [0.81, 1], [0.19, 1], [0, 0.38]]); t = [0.15, 0.2, 0.85, 1]; break;
      case 'sechseck': d = poly([[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]]); t = [0.15, 0.08, 0.85, 0.92]; break;
      case 'trapez': d = poly([[0.2, 0], [0.8, 0], [1, 1], [0, 1]]); t = [0.2, 0.05, 0.8, 0.95]; break;
      case 'parallelogramm': d = poly([[0.25, 0], [1, 0], [0.75, 1], [0, 1]]); t = [0.2, 0.05, 0.8, 0.95]; break;
      case 'stern':
        p = []; for (var k = 0; k < 10; k++) { var w = (-90 + 36 * k) * Math.PI / 180, r = k % 2 ? 0.382 : 1; p.push([r * Math.cos(w), r * Math.sin(w)]); }
        var x0 = Math.min.apply(null, p.map(function (q) { return q[0]; })), x1 = Math.max.apply(null, p.map(function (q) { return q[0]; }));
        var y0 = Math.min.apply(null, p.map(function (q) { return q[1]; })), y1 = Math.max.apply(null, p.map(function (q) { return q[1]; }));
        d = poly(p.map(function (q) { return [(q[0] - x0) / (x1 - x0), (q[1] - y0) / (y1 - y0)]; })); t = [0.3, 0.38, 0.7, 0.75]; break;
      case 'pfeil-rechts': case 'pfeil-links':
        u = Math.min(bi * 0.55, hi * 0.6) / bi; p = [[0, 0.25], [1 - u, 0.25], [1 - u, 0], [1, 0.5], [1 - u, 1], [1 - u, 0.75], [0, 0.75]];
        if (form === 'pfeil-links') { p = spiegelX(p); t = [u, 0.25, 1, 0.75]; } else t = [0, 0.25, 1 - u, 0.75];
        d = poly(p); break;
      case 'pfeil-oben': case 'pfeil-unten':
        v = Math.min(hi * 0.55, bi * 0.6) / hi; p = [[0.25, 0], [0.25, 1 - v], [0, 1 - v], [0.5, 1], [1, 1 - v], [0.75, 1 - v], [0.75, 0]];
        if (form === 'pfeil-oben') { p = spiegelY(p); t = [0.25, v, 0.75, 1]; } else t = [0.25, 0, 0.75, 1 - v];
        d = poly(p); break;
      case 'doppelpfeil':
        u = Math.min(bi * 0.3, hi * 0.6) / bi;
        d = poly([[0, 0.5], [u, 0], [u, 0.25], [1 - u, 0.25], [1 - u, 0], [1, 0.5], [1 - u, 1], [1 - u, 0.75], [u, 0.75], [u, 1]]); t = [u, 0.25, 1 - u, 0.75]; break;
      case 'sprechblase':
        var bh = 0.78, r2 = Math.min(bi, bh * hi) * 0.15, a = r2 / bi, c = r2 / hi;
        d = M(a, 0) + L(1 - a, 0) + arc(a, c, 1, c) + L(1, bh - c) + arc(a, c, 1 - a, bh) + L(0.45, bh) + L(0.2, 1) + L(0.3, bh) + L(a, bh) + arc(a, c, 0, bh - c) + L(0, c) + arc(a, c, a, 0) + 'Z';
        t = [0.04, 0.05, 0.96, bh - 0.05]; break;
      case 'kreuz':
        d = poly([[1 / 3, 0], [2 / 3, 0], [2 / 3, 1 / 3], [1, 1 / 3], [1, 2 / 3], [2 / 3, 2 / 3], [2 / 3, 1], [1 / 3, 1], [1 / 3, 2 / 3], [0, 2 / 3], [0, 1 / 3], [1 / 3, 1 / 3]]);
        t = [1 / 3, 1 / 3, 2 / 3, 2 / 3]; break;
      case 'herz':
        function K(a1, b1, a2, b2, e1, e2) { return 'C' + n(X(a1)) + ' ' + n(Y(b1)) + ' ' + n(X(a2)) + ' ' + n(Y(b2)) + ' ' + n(X(e1)) + ' ' + n(Y(e2)); }
        d = M(0.5, 0.28) + K(0.5, 0.28, 0.45, 0, 0.25, 0) + K(0.1, 0, 0, 0.12, 0, 0.3) + K(0, 0.6, 0.5, 1, 0.5, 1) + K(0.5, 1, 1, 0.6, 1, 0.3) + K(1, 0.12, 0.9, 0, 0.75, 0) + K(0.55, 0, 0.5, 0.28, 0.5, 0.28) + 'Z';
        t = [0.2, 0.15, 0.8, 0.65]; break;
      case 'wolke':
        d = M(0.25, 0.85) + arc(0.2, 0.2, 0.12, 0.5) + arc(0.2, 0.2, 0.3, 0.22) + arc(0.22, 0.22, 0.62, 0.15) + arc(0.2, 0.2, 0.88, 0.35) + arc(0.3, 0.3, 0.8, 0.85) + 'Z';
        t = [0.2, 0.25, 0.8, 0.8]; break;
      case 'linie':
        teile = [{ d: M(0, 0.5) + L(1, 0.5), art: 'linie' }]; t = null; break;
      case 'pfeil-linie':
        var hd = Math.min(bi * 0.5, Math.max(3, lwmm * 4)), hh = Math.min(hi / 2, Math.max(1.8, lwmm * 2.2)), spitzeX = X(1), my = Y(0.5);
        teile = [{ d: 'M' + n(X(0)) + ' ' + n(my) + 'L' + n(spitzeX - hd * 0.8) + ' ' + n(my), art: 'linie' },
          { d: 'M' + n(spitzeX) + ' ' + n(my) + 'L' + n(spitzeX - hd) + ' ' + n(my - hh) + 'L' + n(spitzeX - hd) + ' ' + n(my + hh) + 'Z', art: 'spitze' }];
        t = null; break;
      default:
        if (NEU[form]) {   // neue Formen der Runde 2
          var e = NEU[form](ktx(bi, hi, lwmm, X, Y, n));
          if (e.teile) teile = e.teile; else d = e.d;
          t = e.t || null;
        } else {   // rechteck
          d = poly([[0, 0], [1, 0], [1, 1], [0, 1]]); t = [0.02, 0.02, 0.98, 0.98];
        }
    }
    if (!teile) teile = [{ d: d, art: 'form' }];
    return { teile: teile, text: t ? { x: X(t[0]), y: Y(t[1]), b: (t[2] - t[0]) * bi, h: (t[3] - t[1]) * hi } : null };
  }
  F.pfad = pfad;

  /* ---------- Werte eines Formrahmens ---------- */
  function werte(r, doc) {
    var lin = istLinie(r.form);
    var lw = +r.linienbreite; if (!isFinite(lw) || lw < 0) lw = 0;
    var strich = LW.farbe(doc, r.linie, lin ? '#2C100E' : null);
    if (lin && lw <= 0) lw = 1;   // eine Linie ohne Breite gibt es nicht
    if (!strich) lw = 0;
    var sz = +r.textgroesse; if (!isFinite(sz) || sz < 1) sz = 14;
    return { form: def(r.form) ? r.form : 'rechteck', lin: lin, lw: lw, strich: strich, fuell: lin ? null : LW.farbe(doc, r.fuellung, null),
      text: lin ? '' : String(r.text || ''), tfarbe: LW.farbe(doc, r.textfarbe, '#2C100E'), tgr: sz, fett: !!r.fett };
  }
  function ladeSchrift() {   /* U2b: fehlt die Schrift (BUG-36), lehnt fonts.load ab; ohne .catch gäbe das je Form einen Seitenfehler */
    function still(p) { if (p && p.catch) p.catch(function () { /* egal: dann zeichnet die Ersatzschrift */ }); }
    if (document.fonts && document.fonts.load) { try { still(document.fonts.load('400 12px Inter')); still(document.fonts.load('700 12px Inter')); } catch (e) { /* egal */ } }
  }

  /* ---------- Anzeige (SVG + Text) ---------- */
  function svgPfade(g, w, b, h, farben) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + (Math.round(b * 1000) / 1000) + ' ' + (Math.round(h * 1000) / 1000));
    svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    g.teile.forEach(function (teil) {
      var p = document.createElementNS(NS, 'path'); p.setAttribute('d', teil.d); p.setAttribute('data-art', teil.art);
      if (teil.regel) p.setAttribute('fill-rule', teil.regel);
      var fuell = teil.art === 'form' ? w.fuell : teil.art === 'spitze' ? w.strich : null;
      p.setAttribute('fill', fuell || 'none');
      if (w.strich && w.lw > 0) {
        p.setAttribute('stroke', w.strich); p.setAttribute('stroke-width', String(Math.round(w.lw * 96 / 72 * 100) / 100));
        p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-linecap', 'butt'); p.setAttribute('vector-effect', 'non-scaling-stroke');
      } else p.setAttribute('stroke', 'none');
      svg.appendChild(p);
    });
    return svg;
  }
  function zeichne(r, k) {
    var doc = (k && k.doc) || LW.zustand.doc, w = werte(r, doc), g = pfad(w.form, r.b, r.h, w.lw);
    ladeSchrift();
    var wrap = el('div', { class: 'lw-form', data: { form: w.form }, role: 'img',
      'aria-label': (r.alt ? r.alt : (def(w.form).name + (w.text ? ': ' + w.text.replace(/\n/g, ' ') : ''))) });
    wrap.appendChild(svgPfade(g, w, r.b, r.h));
    if (w.text && g.text) { var tx = textFlaeche(r, w, g); tx.textContent = w.text; wrap.appendChild(tx); }
    return wrap;
  }
  function textFlaeche(r, w, g) {
    return el('div', { class: 'lw-form-text', 'aria-hidden': 'true', style: {
      left: (g.text.x / r.b * 100) + '%', top: (g.text.y / r.h * 100) + '%', width: (g.text.b / r.b * 100) + '%', height: (g.text.h / r.h * 100) + '%',
      fontSize: w.tgr + 'pt', fontWeight: w.fett ? '700' : '400', color: w.tfarbe } });
  }

  /* ---------- Leinwand (für Exporte) ---------- */
  function umbrechen(ctx, text, breite) {
    var out = [];
    String(text).split('\n').forEach(function (absatz) {
      if (absatz === '') { out.push(''); return; }
      var zeile = '';
      absatz.split(/\s+/).filter(Boolean).forEach(function (wort) {
        var probe = zeile ? zeile + ' ' + wort : wort;
        if (ctx.measureText(probe).width <= breite) { zeile = probe; return; }
        if (zeile) { out.push(zeile); zeile = ''; }
        if (ctx.measureText(wort).width <= breite) { zeile = wort; return; }
        for (var i = 0; i < wort.length; i++) {   // zu langes Wort: nach Zeichen brechen
          var z2 = zeile + wort.charAt(i);
          if (zeile && ctx.measureText(z2).width > breite) { out.push(zeile); zeile = wort.charAt(i); } else zeile = z2;
        }
      });
      out.push(zeile);
    });
    return out;
  }
  function male(r, doc, ctx, b, h) {
    var w = werte(r, doc), g = pfad(w.form, b, h, w.lw);
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    g.teile.forEach(function (teil) {
      var p = new Path2D(teil.d), fuell = teil.art === 'form' ? w.fuell : teil.art === 'spitze' ? w.strich : null;
      if (fuell) { ctx.fillStyle = fuell; if (teil.regel) ctx.fill(p, teil.regel); else ctx.fill(p); }
      if (w.strich && w.lw > 0) { ctx.strokeStyle = w.strich; ctx.lineWidth = w.lw * PT; ctx.stroke(p); }
    });
    if (w.text && g.text) {
      var t = g.text, gr = w.tgr * PT, zh = gr * 1.25;
      ctx.beginPath(); ctx.rect(t.x, t.y, t.b, t.h); ctx.clip();
      ctx.font = (w.fett ? '700 ' : '400 ') + gr + 'px Inter, sans-serif';
      ctx.fillStyle = w.tfarbe; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var zeilen = umbrechen(ctx, w.text, Math.max(1, t.b - 2 * PAD)), y0 = t.y + (t.h - zeilen.length * zh) / 2;
      zeilen.forEach(function (z, i) { ctx.fillText(z, t.x + t.b / 2, y0 + (i + 0.5) * zh); });
    }
    ctx.restore();
  }

  LW.rahmentyp('form', {
    name: 'Form', minB: 2, minH: 2, zeichne: zeichne, male: male,
    text: function (r) { return istLinie(r.form) ? '' : String(r.text || ''); }
  });

  /* ---------- Kontrast (WCAG 2) ---------- */
  function leuchte(hex) {
    var c = [1, 3, 5].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  F.kontrast = function (a, b) { var l1 = leuchte(a), l2 = leuchte(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };

  /* ---------- Suchwörter (deutsch, kleingeschrieben) ---------- */
  var WOERTER = {
    'rechteck': 'viereck kasten box block vorgang prozess', 'rund-rechteck': 'karte button knopf schaltflaeche kachel', 'ellipse': 'oval eiform', 'dreieck': 'spitz warnung',
    'raute': 'diamant entscheidung verzweigung', 'fuenfeck': 'pentagon', 'sechseck': 'hexagon wabe vorbereitung', 'trapez': 'trichter', 'parallelogramm': 'schraeg ein ausgabe eingabe ausgabe daten',
    'pfeil-rechts': 'weiter vor richtung', 'pfeil-links': 'zurueck', 'pfeil-oben': 'hoch aufwaerts steigen', 'pfeil-unten': 'runter abwaerts fallen', 'doppelpfeil': 'beidseitig hin und her austausch',
    'sprechblase': 'sprechen sagen zitat kommentar dialog', 'stern': 'favorit bewertung fuenf', 'herz': 'liebe gefaellt', 'wolke': 'cloud himmel', 'kreuz': 'plus addieren medizin',
    'linie': 'strich gerade trennlinie', 'pfeil-linie': 'strich pfeil verbindung verweis',
    'quadrat': 'viereck gleichseitig', 'kreis': 'rund scheibe punkt verbinder', 'dreieck-rechtwinklig': 'winkel ecke keil', 'achteck': 'oktagon stopp stoppschild', 'halbkreis': 'bogen halbrund',
    'viertelkreis': 'quadrant sektor tortenstueck', 'ring': 'donut kreisring reif', 'rahmen': 'einrahmung umrandung bilderrahmen', 'zylinder': 'dose rolle walze tonne',
    'wuerfel': 'kubus quader 3d schrägbild raeumlich', 'tropfen': 'wasser regen traene', 'mond': 'sichel nacht halbmond', 'blitz': 'strom energie gewitter elektrizitaet',
    'schild': 'wappen schutz sicherheit', 'banner': 'band schriftband titel fahne ribbon', 'band': 'schriftband streifen ribbon', 'fahne': 'flagge wimpel ziel',
    'notizzettel': 'zettel haftnotiz post-it notiz gefaltete ecke', 'ecke-abgeschnitten': 'karte etikett abgeschnitten schnitt',
    'pfeil-oben-rechts': 'diagonal schraeg aufwaerts', 'pfeil-oben-links': 'diagonal schraeg aufwaerts', 'pfeil-unten-rechts': 'diagonal schraeg abwaerts', 'pfeil-unten-links': 'diagonal schraeg abwaerts',
    'pfeil-knick-rechts-oben': 'knickpfeil winkelpfeil abbiegen', 'pfeil-knick-rechts-unten': 'knickpfeil winkelpfeil abbiegen', 'wendepfeil': 'u-turn umkehren wenden zurueck kehrtwende',
    'kreispfeil': 'kreislauf wiederholen aktualisieren refresh zyklus kreis', 'chevron': 'winkel spitze prozessschritt phase', 'fuenfeck-pfeil': 'prozess schritt ablauf phase homeplate',
    'pfeil-gestreift': 'streifen tempo schnell', 'pfeil-kerbe': 'kerbe einschnitt prozess', 'vierfachpfeil': 'vier richtungen verschieben bewegen kreuzpfeil', 'doppelpfeil-senkrecht': 'beidseitig auf ab vertikal',
    'sprechblase-rund': 'oval gespraech rede', 'sprechblase-eckig': 'kasten gespraech rede', 'denkblase': 'gedanken denken idee wolke traum', 'sprechblase-links': 'spitze links gespraech',
    'sprechblase-rechts': 'spitze rechts gespraech', 'sprechblase-mitte': 'spitze unten gespraech', 'ausruf': 'zacken explosion achtung wichtig knall zackenblase',
    'stern-4': 'funkeln glitzer vierzack', 'stern-6': 'sechszack david', 'stern-8': 'achtzack', 'stern-12': 'zwoelfzack', 'siegel-16': 'siegel stempel auszeichnung rosette abzeichen preis',
    'siegel-24': 'siegel stempel auszeichnung rosette abzeichen preis', 'plus': 'addieren hinzufuegen positiv', 'minus': 'subtrahieren abziehen negativ strich', 'mal': 'multiplizieren x schliessen abbrechen falsch',
    'haken': 'richtig ok erledigt check abgehakt', 'fragezeichen': 'frage unklar hilfe', 'sonne': 'sonnenschein wetter licht strahlen', 'blume': 'bluete pflanze', 'zahnrad': 'einstellungen technik getriebe rad',
    'puzzle': 'teil passend baustein', 'start-ende': 'stadion beginn schluss terminator anfang', 'dokument': 'blatt papier schriftstueck', 'datenbank': 'speicher daten server tabelle db',
    'handeingabe': 'manuell tastatur eingabe', 'verzoegerung': 'warten d-form pause', 'speicher': 'gespeicherte daten ablage', 'unterprogramm': 'vordefinierter prozess teilprozess', 'manuelle-operation': 'handarbeit manuell',
    'klammer-geschweift-links': 'geschweifte klammer gruppieren zusammenfassen', 'klammer-geschweift-rechts': 'geschweifte klammer gruppieren zusammenfassen',
    'klammer-geschweift-oben': 'geschweifte klammer gruppieren zusammenfassen', 'klammer-geschweift-unten': 'geschweifte klammer gruppieren zusammenfassen',
    'klammer-eckig-links': 'eckige klammer gruppieren', 'klammer-eckig-rechts': 'eckige klammer gruppieren', 'klammer-rund-links': 'runde klammer', 'klammer-rund-rechts': 'runde klammer',
    'linie-zwei-pfeile': 'doppelpfeil beidseitig masslinie abstand strich', 'bogen': 'kurve halbkreis', 'winkel-linie': 'ellbogen verbinder eck winkel', 'stufen-linie': 'ellbogen verbinder stufe treppe z-form',
    'ablauf-vorgang': 'flussdiagramm prozess rechteck', 'ablauf-entscheidung': 'flussdiagramm verzweigung raute ja nein', 'ablauf-ein-ausgabe': 'flussdiagramm eingabe ausgabe daten parallelogramm',
    'ablauf-vorbereitung': 'flussdiagramm sechseck vorbereitung', 'ablauf-verbinder': 'flussdiagramm kreis uebergang anschluss'
  };
  function norm(t) {   // Umlaute und Schreibweisen angleichen, damit «Fünfeck» und «fuenfeck» dasselbe sind
    return String(t || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  }
  /* Alle Einträge (Formen und Verweise) der Gruppe, in der Reihenfolge der Galerie */
  function eintraege() {
    var out = [];
    F.GRUPPEN.forEach(function (gr) {
      FORMEN.forEach(function (f) { if (f.gruppe === gr) out.push({ id: f.id, name: f.name, gruppe: gr, form: f.id, b: f.b, h: f.h, woerter: WOERTER[f.id] || '' }); });
      VERWEISE.forEach(function (v) { if (v.gruppe === gr) out.push({ id: v.id, name: v.name, gruppe: gr, form: v.ziel, b: v.b, h: v.h, woerter: WOERTER[v.id] || '' }); });
    });
    return out;
  }
  F.eintraege = eintraege;
  function suchtext(e) { return norm(e.name + ' ' + e.gruppe + ' ' + e.woerter + ' ' + e.id.replace(/-/g, ' ')); }
  /* Treffer für eine Eingabe: jedes Wort muss vorkommen */
  F.suche = function (eingabe, liste) {
    var w = norm(eingabe).split(/\s+/).filter(Boolean);
    return (liste || eintraege()).filter(function (e) { var t = suchtext(e); return w.every(function (x) { return t.indexOf(x) >= 0; }); });
  };

  /* ---------- Einfügen ---------- */
  function einfuegen(id) {
    var v = verweis(id), form = v ? v.ziel : id, d = def(form);
    if (!d) { ui.toast('Diese Form kenne ich nicht.', 'hinweis'); return false; }
    var doc = LW.zustand.doc, k = doc && doc.art === 'praesentation' ? 1.6 : 1;
    var lin = istLinie(form), bb = v ? v.b : d.b, hh = v ? v.h : d.h;
    var r = { id: LW.neueId('r'), typ: 'form', platzhalter: null, rolle: 'frei', bloecke: [], b: Math.round(bb * k), h: Math.round(hh * k),
      form: form, fuellung: lin ? null : '@akzent', linie: '@akzent', linienbreite: lin ? 2.5 : 1, text: '', textfarbe: '#FFFFFF', textgroesse: k > 1 ? 20 : 14, fett: false };
    return O.einfuegen(r, { titel: (v ? v.name : d.name) + ' einfügen' });
  }
  F.einfuegen = einfuegen;

  /* Kleines Bild einer Form in currentColor; px = Kantenlänge des Felds, die Form behält ihr Seitenverhältnis */
  function vorschauBild(e, px) {
    var lw = 1.2, bb = e.b, hh = e.h, sc = Math.min(px / bb, px / hh), g = pfad(e.form, bb, hh, lw), w = { fuell: 'currentColor', strich: 'currentColor', lw: lw };
    var s = svgPfade(g, w, bb, hh);
    s.setAttribute('class', 'lw-formen-bild'); s.setAttribute('width', String(Math.max(2, Math.round(bb * sc)))); s.setAttribute('height', String(Math.max(2, Math.round(hh * sc))));
    s.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    Array.prototype.forEach.call(s.querySelectorAll('path'), function (p) { if (p.getAttribute('data-art') === 'form') p.setAttribute('fill-opacity', '0.22'); });
    return s;
  }
  function galerie() {
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var knoepfe = [], dlg, alle = eintraege(), gruppenEl = [];
    var suche = el('input', { class: 'lw-eingabe lw-formen-suche', type: 'search', placeholder: 'Form suchen, zum Beispiel «Pfeil» oder «Klammer»', 'aria-label': 'Form suchen', autocomplete: 'off', spellcheck: 'false' });
    var leer = el('p', { class: 'lw-text-leise lw-formen-leer', role: 'status', hidden: true, text: 'Keine Form gefunden. Probiere ein anderes Wort.' });
    var inhalt = el('div', { class: 'lw-formen-galerie' }, [suche]);
    F.GRUPPEN.forEach(function (gr) {
      var raster = el('div', { class: 'lw-formen-raster', role: 'group', 'aria-label': gr });
      var kopf = el('h3', { class: 'lw-formen-titel', text: gr });
      alle.filter(function (e) { return e.gruppe === gr; }).forEach(function (e) {
        var tip = e.name + (e.id !== e.form ? ' (wie ' + def(e.form).name + ')' : '');
        var b = el('button', { type: 'button', class: 'lw-formen-knopf lw-w lw-wahlkarte', title: tip, 'aria-label': e.name, data: { form: e.form }, on: { click: function () { dlg.schliessen(); einfuegen(e.id); } } }, [vorschauBild(e, 32)]);
        b._e = e; knoepfe.push(b); raster.appendChild(b);
      });
      var grp = el('div', { class: 'lw-feldgruppe' }, [kopf, raster]); gruppenEl.push({ el: grp, raster: raster });
      inhalt.appendChild(grp);
    });
    inhalt.appendChild(leer);
    function sichtbar() { return knoepfe.filter(function (k) { return !k.hidden; }); }
    function filtere() {
      var treffer = {}; F.suche(suche.value, alle).forEach(function (e) { treffer[e.id] = true; });
      var n = 0;
      knoepfe.forEach(function (k) { k.hidden = !treffer[k._e.id]; if (!k.hidden) n++; });
      gruppenEl.forEach(function (x) { x.el.hidden = !x.raster.querySelector('button:not([hidden])'); });
      leer.hidden = n > 0;
    }
    var zeit = null;
    suche.addEventListener('input', function () { clearTimeout(zeit); zeit = setTimeout(filtere, 80); });
    suche.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && suche.value) { e.preventDefault(); suche.value = ''; filtere(); return; }   // erst das Feld leeren, dann schliessen
      if (e.key === 'ArrowDown') { clearTimeout(zeit); filtere(); var s = sichtbar(); if (s.length) { e.preventDefault(); s[0].focus(); } }
      else if (e.key === 'Enter') { clearTimeout(zeit); filtere(); var t = sichtbar(); if (t.length) { e.preventDefault(); dlg.schliessen(); einfuegen(t[0]._e.id); } }
    });
    inhalt.addEventListener('keydown', function (e) {
      var sb = sichtbar(), i = sb.indexOf(document.activeElement); if (i < 0) return;
      var ziel = null;
      if (e.key === 'ArrowRight') ziel = sb[Math.min(sb.length - 1, i + 1)];
      else if (e.key === 'ArrowLeft') ziel = sb[Math.max(0, i - 1)];
      else if (e.key === 'Home') ziel = sb[0];
      else if (e.key === 'End') ziel = sb[sb.length - 1];
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {   // nächste Zeile, möglichst gleiche Spalte
        var a = sb[i].getBoundingClientRect(), best = null, bd = 1e9, ax = a.left + a.width / 2, ay = a.top + a.height / 2;
        sb.forEach(function (k) {
          var r = k.getBoundingClientRect(), cy = r.top + r.height / 2, cx = r.left + r.width / 2, dy = cy - ay;
          if (e.key === 'ArrowDown' ? dy < a.height / 2 : dy > -a.height / 2) return;
          var dist = Math.abs(dy) * 4 + Math.abs(cx - ax); if (dist < bd) { bd = dist; best = k; }
        });
        ziel = best;
        if (!ziel && e.key === 'ArrowUp') ziel = suche;   // über der ersten Zeile: zurück ins Suchfeld
      }
      if (ziel) { e.preventDefault(); ziel.focus(); }
    });
    dlg = ui.dialog({ titel: 'Form einfügen', breite: 600, klasse: 'lw-dialog--formen', inhalt: inhalt, knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    setTimeout(function () { try { suche.focus(); } catch (e) { /* egal */ } }, 0);
    return true;
  }

  /* ---------- Farbwahl ---------- */
  var NEUTRAL = ['#FFFFFF', '#E4E2DF', '#A8A39E', '#6B6761', '#3A3733', '#000000'];
  var AKZENT = ['#1F5F8B', '#3E7CB1', '#2E7D6B', '#6B8E23', '#5B4B8A', '#8A5A9A'];
  F.PALETTE = NEUTRAL.concat(AKZENT);
  /* Gibt { el, hole(), gesetzt(), setze(wert) } zurück. wert: undefined = verschiedene Werte (nichts gewählt), null = keine. */
  function farbwahl(titel, start, mitKeine, doc, beiAenderung) {
    var wert = start, beruehrt = false, knoepfe = [];
    var beschr = el('span', { class: 'lw-text-leise lw-farbwahl-wert', 'aria-live': 'polite' });
    function rollenName(w) { for (var i = 0; i < LW.FARBROLLEN.length; i++) if ('@' + LW.FARBROLLEN[i][0] === w) return LW.FARBROLLEN[i][1]; return null; }
    function zeige() {
      knoepfe.forEach(function (k) { k.b.setAttribute('aria-pressed', k.w === wert && wert !== undefined ? 'true' : 'false'); });
      beschr.textContent = wert === undefined ? 'Verschiedene Werte' : wert === null ? 'Keine' : (rollenName(wert) ? rollenName(wert) + ' (folgt dem Design)' : wert);
    }
    function knopf(w, name, farbe) {
      var b = el('button', { type: 'button', class: 'lw-farbknopf' + (farbe ? '' : ' lw-farbknopf--keine'), title: name, 'aria-label': titel + ': ' + name, 'aria-pressed': 'false',
        style: farbe ? { background: farbe } : {}, on: { click: function () { wert = w; beruehrt = true; zeige(); if (beiAenderung) beiAenderung(); } } });
      if (!farbe) b.textContent = '×';
      knoepfe.push({ b: b, w: w }); return b;
    }
    var rollen = LW.FARBROLLEN.map(function (x) { return knopf('@' + x[0], x[1], LW.farbe(doc, '@' + x[0], '#FFFFFF')); });
    var feste = F.PALETTE.map(function (c) { return knopf(c, c, c); });
    var reihe1 = el('div', { class: 'lw-farbreihe', role: 'group', 'aria-label': titel + ': Farben des Designs' }, (mitKeine ? [knopf(null, 'keine', null)] : []).concat(rollen));
    var reihe2 = el('div', { class: 'lw-farbreihe', role: 'group', 'aria-label': titel + ': feste Farben' }, feste);
    var e = el('div', { class: 'lw-feld lw-farbwahl' }, [el('span', { text: titel }), reihe1, reihe2, beschr]);
    zeige();
    return { el: e, hole: function () { return wert; }, beruehrt: function () { return beruehrt; } };
  }

  /* ---------- Dialog «Form bearbeiten» ---------- */
  function gleich(liste, k) { var a = liste[0][k]; return liste.every(function (r) { return JSON.stringify(r[k]) === JSON.stringify(a); }) ? a : undefined; }
  function eigenschaften() {
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var liste = O.gewaehlteRahmen().filter(function (r) { return r.typ === 'form'; });
    if (!liste.length) { ui.toast('Wähle zuerst eine Form: Klicke sie an.', 'hinweis'); return false; }
    var doc = LW.zustand.doc, ids = liste.map(function (r) { return r.id; }), einzeln = liste.length === 1;
    var formStart = gleich(liste, 'form'), beruehrt = {};
    var selForm = el('select', { class: 'lw-auswahl', 'data-feld': 'form', on: { change: function () { beruehrt.form = true; passeAn(); pruefeKontrast(); } } },
      (formStart === undefined ? [el('option', { value: '', text: 'Verschiedene Formen' })] : []).concat(F.GRUPPEN.map(function (gr) {
        return el('optgroup', { label: gr }, FORMEN.filter(function (f) { return f.gruppe === gr; }).map(function (f) { return el('option', { value: f.id, text: f.name }); }));
      })));
    selForm.value = formStart === undefined ? '' : formStart;
    var txt = el('textarea', { class: 'lw-eingabe', rows: '3', 'data-feld': 'text', 'aria-label': 'Text in der Form', on: { input: function () { beruehrt.text = true; pruefeKontrast(); } } });
    txt.value = einzeln ? String(liste[0].text || '') : '';
    var lw0 = gleich(liste, 'linienbreite'), tg0 = gleich(liste, 'textgroesse');
    var lwIn = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '0', max: '30', step: '0.25', 'data-feld': 'linienbreite', on: { input: function () { beruehrt.linienbreite = true; } } });
    lwIn.value = lw0 === undefined ? '' : String(+lw0 || 0);
    var tgIn = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '6', max: '120', step: '1', 'data-feld': 'textgroesse', on: { input: function () { beruehrt.textgroesse = true; } } });
    tgIn.value = tg0 === undefined ? '' : String(+tg0 || 14);
    var fett0 = gleich(liste, 'fett');
    var fett = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'fett', on: { change: function () { beruehrt.fett = true; } } });
    fett.checked = fett0 === true; if (fett0 === undefined) fett.indeterminate = true;
    var wFuell = farbwahl('Füllung', gleich(liste, 'fuellung'), true, doc, pruefeKontrast);
    var wLinie = farbwahl('Linienfarbe', gleich(liste, 'linie'), true, doc, function () {});
    var wText = farbwahl('Textfarbe', gleich(liste, 'textfarbe'), false, doc, pruefeKontrast);
    var warn = el('div', { class: 'lw-hinweis lw-hinweis--hinweis', role: 'status', hidden: true }, [el('span', { class: 'lw-hinweis-text' })]);
    var gTextBlock = el('div', { class: 'lw-feld-spalte' }, [
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Text' }), txt]), wText.el,
      el('div', { class: 'lw-feld-reihe' }, [el('label', { class: 'lw-feld' }, [el('span', { text: 'Textgrösse (pt)' }), tgIn]),
        el('label', { class: 'lw-schalter-zeile' }, [fett, 'Fett'])])]);
    var gFuell = el('div', { class: 'lw-feld-spalte' }, [wFuell.el]);
    function passeAn() {   // Linien haben keine Füllung und keinen Text
      var f = selForm.value || formStart, lin = f ? istLinie(f) : false;
      gTextBlock.hidden = lin || (!selForm.value && liste.some(function (r) { return istLinie(r.form); })); gFuell.hidden = lin;
      txt.disabled = !einzeln;
      txt.title = einzeln ? '' : 'Der Text lässt sich nur für eine einzelne Form ändern.';
      if (!einzeln) txt.placeholder = 'Nur bei einer einzelnen Form';
    }
    function pruefeKontrast() {
      var f = selForm.value || formStart; var hat = einzeln ? !!txt.value.trim() : liste.some(function (r) { return String(r.text || '').trim(); });
      if ((f && istLinie(f)) || !hat) { warn.hidden = true; return; }
      var fw = wFuell.beruehrt() ? wFuell.hole() : gleich(liste, 'fuellung'), tw = wText.beruehrt() ? wText.hole() : gleich(liste, 'textfarbe');
      if (fw === undefined || tw === undefined) { warn.hidden = true; return; }
      var fc = fw ? LW.farbe(doc, fw, null) : LW.hintergrund(doc), tc = LW.farbe(doc, tw, '#2C100E');
      if (!fc || !tc) { warn.hidden = true; return; }
      var q = F.kontrast(fc, tc);
      if (q < 4.5) {
        warn.querySelector('.lw-hinweis-text').textContent = 'Der Kontrast zwischen Text und Füllung ist zu schwach (' + (Math.round(q * 10) / 10).toString().replace('.', ',') + ' zu 1, nötig sind 4,5 zu 1). Wähle eine hellere oder dunklere Textfarbe.';
        warn.hidden = false;
      } else warn.hidden = true;
    }
    var inhalt = el('div', { class: 'lw-feldgruppe lw-formen-dialog' }, [
      el('p', { class: 'lw-text-leise', text: einzeln ? 'Eigenschaften der Form.' : 'Die Werte gelten für alle ' + liste.length + ' gewählten Formen. Was du nicht änderst, bleibt wie es ist.' }),
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Form' }), selForm]),
      gTextBlock, gFuell, wLinie.el,
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Linienbreite (pt, 0 = keine Linie)' }), lwIn]),
      warn
    ]);
    passeAn(); pruefeKontrast();
    ui.dialog({ eingabe: true, titel: 'Form bearbeiten', breite: 480, klasse: 'lw-dialog--form', inhalt: inhalt, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', aktion: function () {
        var ae = {};
        if (beruehrt.form && selForm.value) ae.form = selForm.value;
        if (beruehrt.text && einzeln) ae.text = txt.value.replace(/\r/g, '');
        if (wFuell.beruehrt()) ae.fuellung = wFuell.hole();
        if (wLinie.beruehrt()) ae.linie = wLinie.hole();
        if (wText.beruehrt()) ae.textfarbe = wText.hole();
        if (beruehrt.linienbreite) { var z = parseFloat(String(lwIn.value).replace(',', '.')); if (isFinite(z)) ae.linienbreite = Math.max(0, Math.min(30, z)); }
        if (beruehrt.textgroesse) { var s = parseFloat(String(tgIn.value).replace(',', '.')); if (isFinite(s)) ae.textgroesse = Math.max(6, Math.min(120, s)); }
        if (beruehrt.fett) ae.fett = !!fett.checked;
        var namen = Object.keys(ae);
        if (!namen.length) return true;
        O.aendere('Form ändern', function (rl) {
          rl.forEach(function (r) {
            if (r.typ !== 'form') return;
            var zuLinie = istLinie(ae.form || r.form);
            namen.forEach(function (k) { if (zuLinie && (k === 'fuellung' || k === 'text' || k === 'textfarbe' || k === 'textgroesse' || k === 'fett')) return; r[k] = ae[k]; });
            if (ae.form && istLinie(ae.form) && !(+r.linienbreite > 0)) r.linienbreite = 2.5;
          });
        }, ids);
        return true;
      } }
    ] });
    return true;
  }

  /* ---------- Befehle und Anschluss ---------- */
  function aktivEinfuegen() { return O.grund(); }
  function aktivEigenschaften() {
    var g = O.grund(); if (g !== true) return g;
    return O.gewaehlteRahmen().some(function (r) { return r.typ === 'form'; }) ? true : 'Wähle zuerst eine Form: Klicke sie an.';
  }
  LW.befehl('form.einfuegen', { titel: 'Form, Linie oder Pfeil einfügen', funktion: 'P7', aktiv: aktivEinfuegen, ausfuehren: function (arg) {
    if (typeof arg === 'string' && arg) return !!einfuegen(arg);
    return galerie();
  } });
  LW.befehl('form.eigenschaften', { titel: 'Form bearbeiten (Text, Farben, Linie)', aktiv: aktivEigenschaften, ausfuehren: eigenschaften });
  /* ---------- Text direkt in der Form schreiben (U2b, UX-12) ----------
     Doppelklick auf eine Form mit Textfläche (auch gefüllte Blockpfeile wie pfeil-rechts; Entscheid des Auftraggebers 9.12.2026) schreibt
     den Text direkt in der Form: reiner Text, einfarbig, Enter gibt eine neue Zeile. Esc bricht ab, Verlassen übernimmt mit einem Schritt
     «Form ändern» (wie der Dialog). Linien und Linien mit Pfeilspitze (ohne Textfläche), Enter auf der gewählten Form, mehrere gewählte Formen,
     gesperrte Formen und «Form bearbeiten …» im Kontextmenü öffnen weiter den Dialog. Das Feld selbst führt LW.kasten.inline (59-kasten.js). */
  function leseFormText(f) {
    var out = '';
    (function lauf(n) {
      Array.prototype.forEach.call(n.childNodes, function (k) {
        if (k.nodeType === 3) out += k.nodeValue;
        else if (k.nodeName === 'BR') out += '\n';
        else if (k.nodeType === 1) { if (/^(DIV|P)$/.test(k.nodeName) && out && out.slice(-1) !== '\n') out += '\n'; lauf(k); }
      });
    })(f);
    if (f.lastChild && f.lastChild.nodeName === 'BR') out = out.replace(/\n$/, '');   // Platzhalter des Browsers für die leere letzte Zeile
    return out.replace(/\u00a0/g, ' ').replace(/\r/g, '');
  }
  function starteForm(id, punkt) {
    var IL = LW.kasten && LW.kasten.inline; if (!IL) return false;
    if (IL.offen()) IL.uebernehmen();
    var fd = O.finde(id); if (!fd || fd.rahmen.typ !== 'form' || fd.rahmen.gesperrt) return false;
    var r = fd.rahmen, w = werte(r, LW.zustand.doc);
    if (w.lin) return false;
    var g = pfad(w.form, r.b, r.h, w.lw); if (!g.text) return false;
    var wrap = document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + CSS.escape(id) + '"] .lw-form'); if (!wrap) return false;
    O.abwaehlen();   // die Griffe liegen über der Form
    var tx = wrap.querySelector('.lw-form-text'), neu = !tx;
    if (neu) { tx = textFlaeche(r, w, g); wrap.appendChild(tx); }
    /* Die Textfläche ist ein Flex-Kasten (Mitte); geschrieben wird in einem Block darin, damit Zeilenumbrüche wirken */
    var feld = el('div', { class: 'lw-form-eingabe' }); feld.textContent = w.text;
    tx.textContent = ''; tx.appendChild(feld);
    var rolle = wrap.getAttribute('role'), txHidden = tx.getAttribute('aria-hidden');
    wrap.removeAttribute('role'); tx.removeAttribute('aria-hidden'); wrap.classList.add('lw-form-schreibt');
    return IL.starte({ art: 'form', id: id, feld: feld, zone: tx, punkt: punkt, reich: false, einzeilig: false, beschriftung: 'Text in der Form',
      lies: leseFormText,
      schreibe: function (wert) {
        return O.aendere('Form ändern', function (rl) { rl.forEach(function (x) { if (x.typ === 'form' && !istLinie(x.form)) x.text = wert; }); }, [id]);
      },
      aufraeumen: function (zurueck) {
        wrap.classList.remove('lw-form-schreibt');
        if (rolle) wrap.setAttribute('role', rolle);
        if (txHidden) tx.setAttribute('aria-hidden', txHidden);
        if (!zurueck) return;
        if (neu) tx.remove(); else tx.textContent = w.text;
      },
      danach: function () { if (O.finde(id)) O.waehle([id]); } });
  }
  document.addEventListener('dblclick', function (e) {
    var IL = LW.kasten && LW.kasten.inline;
    var t = e.target && e.target.closest ? e.target : null;
    if (!IL || !t || !t.closest('#lw-seiten') || (IL.offen() && t.closest('.lw-inline-feld'))) return;
    var gk = t.closest('.lw-griff-kasten'), obj = t.closest('.lw-rahmen.lw-objekt:not(.lw-master)');
    var id = gk ? gk.getAttribute('data-objekt') : obj ? obj.getAttribute('data-rahmen') : null;
    if (!id || O.grund() !== true) return;
    var fd = O.finde(id); if (!fd || fd.rahmen.typ !== 'form') return;
    var wahl = O.gewaehlt();
    if (wahl.length > 1 || (wahl.length === 1 && wahl[0] !== id)) return;   // Gruppe oder mehrere gewählt: wie bisher (13-objekte.js)
    if (starteForm(id, { x: e.clientX, y: e.clientY })) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  LW.an('objekt-doppelklick', function (e) {
    if (!e || e.typ !== 'form') return;
    if (O.gewaehlt().indexOf(e.rahmenId) < 0) O.waehle([e.rahmenId]);
    LW.fuehreAus('form.eigenschaften');
  });
  O.kontext(function (liste) {
    return liste.some(function (r) { return r.typ === 'form'; }) ? [{ text: 'Form bearbeiten …', aktion: function () { LW.fuehreAus('form.eigenschaften'); } }] : [];
  });
  LW.funktionEcht('P7', 'form.einfuegen');

  /* ---------- Anbieter für das Fenster «Material» (Reiter «Formen») ---------- */
  LW.an('start', function () {
    if (!(LW.material && LW.material.anbieter)) return;
    var HAEUFIG = ['rechteck', 'rund-rechteck', 'ellipse', 'pfeil-rechts', 'linie', 'pfeil-linie', 'sprechblase', 'stern', 'dreieck', 'raute'];
    function eintrag(id) { var l = eintraege(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
    LW.material.anbieter('formen', {
      name: 'Formen', symbol: 'formen',
      liste: function () { return eintraege().map(function (e) { return { id: e.id, name: e.name, gruppe: e.gruppe, woerter: e.woerter }; }); },
      vorschau: function (id, px) { var e = eintrag(id); return e ? vorschauBild(e, px || 64) : null; },
      einfuegen: function (id) { return LW.fuehreAus('form.einfuegen', id); },
      haeufig: HAEUFIG
    });
  });
})();
