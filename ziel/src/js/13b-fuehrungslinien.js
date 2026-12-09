/* == 13b-fuehrungslinien.js: Intelligente Führungslinien (Rechenlogik und Anzeige). Besitzer: Leitung ==
   Gleicher Abstand zwischen Objekten (rastet ein, zeigt den Abstand in mm), gleiche Breite und Höhe (rastet ein), Mass zum Seitenrand.
   Davids eigener Code (editor-zusatzfunktionen/fuehrungslinien.js), angepasst: Anzeige in mm auf der Seite (zoomfest), Klasse lw-fuehrung lw-beigabe,
   opt.sperre {x, y} lässt eine Achse aus (dort hat schon eine Kante eingerastet). snap() ist rein (kein DOM), alle Masse in mm.
   13-objekte.js ruft nur LW.fuehrung.snap und zeige/weg auf; Ein/Aus und Alt wie beim Einrasten an Kanten (dort entschieden). */
(function (root) {
  'use strict';
  var EXAKT = 0.01;     // mm: «gleich» nach dem Rasten
  var BESTEHEND = 0.25; // mm: bestehende Abstände gelten noch als gleich
  var EPS = 1e-7;       // Rechenungenauigkeit

  var ACHSEN = {
    x: { pos: 'x', dim: 'width', quer: 'y', querDim: 'height', anfang: 'w', ende: 'e', vor: 'left', nach: 'right' },
    y: { pos: 'y', dim: 'height', quer: 'x', querDim: 'width', anfang: 'n', ende: 's', vor: 'top', nach: 'bottom' }
  };

  function roundMm(v) {
    var r = Math.round(v * 2 + EPS) / 2;
    return r === 0 ? 0 : r; // kein -0
  }

  function formatMm(v) {
    return String(roundMm(v)).replace('.', ',') + ' mm';
  }

  /* ---------- Geometrie ---------- */

  function von(o, a) { return o[a.pos]; }
  function bis(o, a) { return o[a.pos] + o[a.dim]; }

  function querMitte(p, q, a) {
    var u = Math.max(p[a.quer], q[a.quer]);
    var o = Math.min(p[a.quer] + p[a.querDim], q[a.quer] + q[a.querDim]);
    return (u + o) / 2; // ohne Überlappung: Mitte des Zwischenraums
  }

  function querUeberlappt(p, q, a) {
    return Math.min(p[a.quer] + p[a.querDim], q[a.quer] + q[a.querDim]) -
      Math.max(p[a.quer], q[a.quer]) > EPS;
  }

  // Objekte, die mit dem gezogenen in einer Reihe liegen.
  function reiheVon(gezogen, andere, a) {
    return andere.filter(function (o) { return querUeberlappt(gezogen, o, a); });
  }

  // Ragt eines der Objekte in den offenen Bereich (u, o)?
  function belegt(liste, a, u, o, ausser) {
    return liste.some(function (c) {
      return (!ausser || ausser.indexOf(c) < 0) && von(c, a) < o - EPS && bis(c, a) > u + EPS;
    });
  }

  // Nachbarpaare: Lücke > 0 und kein drittes Objekt dazwischen.
  function nachbarn(liste, a) {
    var paare = [];
    liste.forEach(function (p) {
      liste.forEach(function (q) {
        if (p === q) return;
        var luecke = von(q, a) - bis(p, a);
        if (luecke > EPS && !belegt(liste, a, bis(p, a), von(q, a), [p, q])) {
          paare.push({ a: p, b: q, gap: luecke });
        }
      });
    });
    return paare;
  }

  /* ---------- Rast-Kandidaten ---------- */

  // Verschieben: mögliche neue Anfangslagen auf einer Achse.
  function moveKandidaten(rect, andere, a) {
    var reihe = reiheVon(rect, andere, a);
    var groesse = rect[a.dim];
    var liste = [];
    nachbarn(reihe, a).forEach(function (p) {
      var g = p.gap;
      // hinter dem Paar
      var s = bis(p.b, a) + g;
      if (!belegt(reihe, a, bis(p.b, a), s + groesse)) liste.push(s);
      // vor dem Paar
      s = von(p.a, a) - g - groesse;
      if (!belegt(reihe, a, s, von(p.a, a))) liste.push(s);
      // zwischen den beiden zentriert
      var halb = (g - groesse) / 2;
      if (halb > EPS) liste.push(bis(p.a, a) + halb);
    });
    return liste;
  }

  // Grösse ändern: mögliche neue Masse, damit die bewegte Kante eine vorhandene Lücke übernimmt.
  function resizeGapKandidaten(r, andere, a, amEnde, minSize) {
    var reihe = reiheVon(r, andere, a);
    var fest = amEnde ? von(r, a) : bis(r, a);
    var paare = nachbarn(reihe, a);
    var liste = [];

    // Lücke zwischen der festen Kante und ihrem Nachbarn gehört auch zur Reihe.
    var festeLuecken = [];
    reihe.forEach(function (o) {
      var u = amEnde ? bis(o, a) : fest;
      var ob = amEnde ? fest : von(o, a);
      if (ob - u > EPS && !belegt(reihe, a, u, ob, [o])) festeLuecken.push(ob - u);
    });

    reihe.forEach(function (n) {
      var nKante = amEnde ? von(n, a) : bis(n, a);
      var quellen = paare.map(function (p) {
        return { gap: p.gap, u: bis(p.a, a), o: von(p.b, a) };
      }).concat(festeLuecken.map(function (g) { return { gap: g }; }));

      quellen.forEach(function (q) {
        var kante = amEnde ? nKante - q.gap : nKante + q.gap;
        var neu = amEnde ? kante - fest : fest - kante;
        if (neu < minSize - EPS) return;
        var u = amEnde ? fest : kante;
        var o = amEnde ? kante : fest;
        // weder das Objekt noch seine neue Lücke dürfen ein Reihenobjekt überdecken
        if (belegt(reihe, a, u, o)) return;
        if (belegt(reihe, a, amEnde ? kante : nKante, amEnde ? nKante : kante, [n])) return;
        // eine Quelle, in der das Objekt selbst liegt, ist keine Lücke der Reihe
        if (q.u !== undefined && u < q.o - EPS && o > q.u + EPS) return;
        liste.push(Math.max(neu, minSize));
      });
    });
    return liste;
  }

  // Kleinste Abweichung innerhalb der Fangweite; sonst null.
  function naechster(kandidaten, roh, pxPerMm, threshold) {
    var bester = null;
    var abw = Infinity;
    kandidaten.forEach(function (k) {
      var d = Math.abs(k - roh);
      if (d * pxPerMm <= threshold + EPS && d < abw) { bester = k; abw = d; }
    });
    return bester;
  }

  /* ---------- Führungslinien ---------- */

  function mass(guide, from, to) {
    guide.from = from;
    guide.to = to;
    guide.mm = roundMm(to - from);
    guide.label = formatMm(to - from);
    return guide;
  }

  function gapGuides(gezogen, andere, achse, bewegtAmAnfang, bewegtAmEnde) {
    var a = ACHSEN[achse];
    var reihe = reiheVon(gezogen, andere, a);
    if (reihe.length < 2) return [];
    var paare = nachbarn(reihe.concat([gezogen]), a);
    var gewaehlt = [];

    function eigen(p) { return p.a === gezogen || p.b === gezogen; }
    function passt(p, g) {
      return Math.abs(p.gap - g) <= (eigen(p) ? EXAKT : BESTEHEND) + EPS;
    }
    function deckungsgleich(p, q) {
      return Math.abs(bis(p.a, a) - bis(q.a, a)) <= EXAKT &&
        Math.abs(von(p.b, a) - von(q.b, a)) <= EXAKT;
    }

    paare.filter(eigen).forEach(function (start) {
      var g = start.gap;
      var kette = [start];
      var ueberall = (start.a === gezogen && bewegtAmEnde) ||
        (start.b === gezogen && bewegtAmAnfang);
      if (ueberall) {
        // bewegte Kante: gleiche Lücken irgendwo in der Reihe
        paare.forEach(function (p) { if (p !== start && passt(p, g)) kette.push(p); });
      } else {
        // sonst nur die zusammenhängende Kette in beide Richtungen
        [-1, 1].forEach(function (richtung) {
          var offen = [richtung < 0 ? start.a : start.b];
          while (offen.length) {
            var knoten = offen.pop();
            paare.forEach(function (p) {
              if ((richtung < 0 ? p.b : p.a) !== knoten || kette.indexOf(p) >= 0 || !passt(p, g)) return;
              kette.push(p);
              offen.push(richtung < 0 ? p.a : p.b);
            });
          }
        });
      }
      var bestaetigt = kette.some(function (p) {
        return !deckungsgleich(p, start) && Math.abs(p.gap - g) <= EXAKT + EPS;
      });
      if (!bestaetigt) return;
      kette.forEach(function (p) { if (gewaehlt.indexOf(p) < 0) gewaehlt.push(p); });
    });

    // je Lücke nur eine Linie; die am gezogenen Objekt hat Vorrang
    gewaehlt.sort(function (p, q) { return (eigen(q) ? 1 : 0) - (eigen(p) ? 1 : 0); });
    var einzeln = [];
    gewaehlt.forEach(function (p) {
      if (!einzeln.some(function (q) { return deckungsgleich(p, q); })) einzeln.push(p);
    });
    einzeln.sort(function (p, q) { return bis(p.a, a) - bis(q.a, a); });

    return einzeln.map(function (p) {
      var g = mass({ type: 'gap', axis: achse }, bis(p.a, a), von(p.b, a));
      g.at = querMitte(p.a, p.b, a);
      return g;
    });
  }

  function sizeGuide(gezogen, andere, dim) {
    var gleich = andere.filter(function (o) {
      return Math.abs(o[dim] - gezogen[dim]) <= EXAKT + EPS;
    });
    if (!gleich.length) return null;
    var alle = [gezogen].concat(gleich);
    return {
      type: 'size',
      dimension: dim,
      ids: alle.map(function (o) { return o.id; }),
      rects: alle.map(function (o) {
        return { id: o.id, x: o.x, y: o.y, width: o.width, height: o.height };
      }),
      mm: roundMm(gezogen[dim]),
      label: formatMm(gezogen[dim])
    };
  }

  function distanceGuides(gezogen, andere, page) {
    var liste = [];
    ['x', 'y'].forEach(function (achse) {
      var a = ACHSEN[achse];
      var reihe = reiheVon(gezogen, andere, a);
      var seitenMass = page[a.dim];
      [true, false].forEach(function (davor) {
        var richtung = davor ? a.vor : a.nach;
        var kante = davor ? von(gezogen, a) : bis(gezogen, a);
        function neu(ziel, ende, at) {
          var g = mass({ type: 'distance', axis: achse, target: ziel, direction: richtung },
            davor ? Math.min(ende, kante) : kante,
            davor ? kante : Math.max(ende, kante));
          g.at = at;
          liste.push(g);
        }
        var bester = null;
        var abstand = Infinity;
        reihe.forEach(function (o) {
          var d = davor ? kante - bis(o, a) : von(o, a) - kante;
          if (d >= -EPS && d < abstand) { bester = o; abstand = d; }
        });
        if (bester) neu('object', davor ? bis(bester, a) : von(bester, a), querMitte(gezogen, bester, a));
        var rand = davor ? 0 : seitenMass;
        if ((davor ? kante - rand : rand - kante) >= -EPS) {
          neu('page', rand, gezogen[a.quer] + gezogen[a.querDim] / 2);
        }
      });
    });
    return liste;
  }

  /* ---------- snap ---------- */

  function snap(opt) {
    var roh = opt.rect;
    var resize = opt.mode === 'resize';
    var page = opt.page || { width: 210, height: 297 };
    var pxPerMm = opt.pxPerMm > 0 ? opt.pxPerMm : 96 / 25.4;
    var threshold = typeof opt.threshold === 'number' ? opt.threshold : 6;
    var minSize = typeof opt.minSize === 'number' ? opt.minSize : 1;
    var handle = resize ? String(opt.handle || '') : '';
    var andere = (opt.objects || []).filter(function (o) { return o.id !== roh.id; });

    var r = { id: roh.id, x: roh.x, y: roh.y, width: roh.width, height: roh.height };
    var bewegt = {};

    ['x', 'y'].forEach(function (achse) {
      var a = ACHSEN[achse];
      var amAnfang = handle.indexOf(a.anfang) >= 0;
      var amEnde = handle.indexOf(a.ende) >= 0;
      bewegt[achse] = { anfang: amAnfang, ende: amEnde };
      if (!amAnfang && !amEnde) return;
      if (r[a.dim] < minSize) {
        if (amAnfang) r[a.pos] = bis(r, a) - minSize; // gegenüberliegende Kante bleibt
        r[a.dim] = minSize;
      }
    });

    var basis = { id: r.id, x: r.x, y: r.y, width: r.width, height: r.height };
    var snapped = { x: false, y: false };

    if (!opt.alt) {
      ['x', 'y'].forEach(function (achse) {
        var a = ACHSEN[achse];
        if (!resize) {
          if (opt.sperre && opt.sperre[achse]) return;   // an dieser Achse hat schon eine Kante eingerastet
          var lage = naechster(moveKandidaten(basis, andere, a), roh[a.pos], pxPerMm, threshold);
          if (lage !== null) { r[a.pos] = lage; snapped[achse] = true; }
          return;
        }
        var b = bewegt[achse];
        if ((!b.anfang && !b.ende) || (opt.sperre && opt.sperre[achse])) return;
        var kandidaten = resizeGapKandidaten(basis, andere, a, b.ende, minSize);
        andere.forEach(function (o) {
          if (o[a.dim] >= minSize) kandidaten.push(o[a.dim]);
        });
        // Fangweite zählt ab der gewünschten Lage der bewegten Kante.
        var neu = naechster(kandidaten, roh[a.dim], pxPerMm, threshold);
        if (neu === null) return;
        if (b.anfang) r[a.pos] = bis(basis, a) - neu;
        r[a.dim] = neu;
        snapped[achse] = true;
      });
    }

    var guides = [];
    ['x', 'y'].forEach(function (achse) {
      guides = guides.concat(gapGuides(r, andere, achse, bewegt[achse].anfang, bewegt[achse].ende));
    });
    ['x', 'y'].forEach(function (achse) {
      if (!bewegt[achse].anfang && !bewegt[achse].ende) return; // beim Verschieben nie
      var g = sizeGuide(r, andere, ACHSEN[achse].dim);
      if (g) guides.push(g);
    });
    guides = guides.concat(distanceGuides(r, andere, page));

    return { x: r.x, y: r.y, width: r.width, height: r.height, snapped: snapped, guides: guides };
  }

  /* ---------- Anzeige: Beigabe auf der Seite, nur während des Ziehens ---------- */
  function weg(sEl) {
    if (!sEl) return;
    Array.prototype.forEach.call(sEl.querySelectorAll(':scope > .lw-fuehrung'), function (n) { n.remove(); });
  }
  function zeige(sEl, guides) {
    weg(sEl);
    if (!sEl || !guides || !guides.length) return;
    var doc = sEl.ownerDocument;
    var ebene = doc.createElement('div');
    ebene.className = 'lw-fuehrung lw-beigabe';
    ebene.setAttribute('aria-hidden', 'true'); ebene.setAttribute('contenteditable', 'false');
    function pfeil(klasse, achse, from, to, at, label) {
      var e = doc.createElement('div');
      e.className = klasse + (achse === 'x' ? ' fl-waagrecht' : ' fl-senkrecht');
      if (achse === 'x') { e.style.left = from + 'mm'; e.style.top = at + 'mm'; e.style.width = (to - from) + 'mm'; }
      else { e.style.left = at + 'mm'; e.style.top = from + 'mm'; e.style.height = (to - from) + 'mm'; }
      var schild = doc.createElement('span'); schild.className = 'fl-schild'; schild.textContent = label; e.appendChild(schild);
      ebene.appendChild(e);
    }
    function verdeckt(d) {
      return guides.some(function (g) {
        return g.type === 'gap' && g.axis === d.axis && Math.abs(g.from - d.from) <= EXAKT && Math.abs(g.to - d.to) <= EXAKT && Math.abs(g.at - d.at) <= EXAKT;
      });
    }
    var rang = { distance: 0, gap: 1, size: 2 };   // Abstandsmass zuunterst, Grössenmarkierung zuoberst
    guides.slice().sort(function (p, q) { return rang[p.type] - rang[q.type]; }).forEach(function (g) {
      if (g.type === 'gap') pfeil('fl-mass fl-gap', g.axis, g.from, g.to, g.at, g.label);
      else if (g.type === 'distance') { if (g.to - g.from > EXAKT && !verdeckt(g)) pfeil('fl-mass fl-distance fl-ziel-' + g.target, g.axis, g.from, g.to, g.at, g.label); }
      else if (g.type === 'size') {
        g.rects.forEach(function (r) {   // Masslinie knapp ausserhalb: Breite oberhalb, Höhe links (2 mm Abstand)
          if (g.dimension === 'width') pfeil('fl-mass fl-size fl-breite', 'x', r.x, r.x + r.width, r.y - 2, g.label);
          else pfeil('fl-mass fl-size fl-hoehe', 'y', r.y, r.y + r.height, r.x - 2, g.label);
        });
      }
    });
    sEl.appendChild(ebene);
  }

  var API = { snap: snap, zeige: zeige, weg: weg, roundMm: roundMm, formatMm: formatMm };
  if (typeof module === 'object' && module.exports) module.exports = API;
  if (root.LW) root.LW.fuehrung = API;
})(typeof window !== 'undefined' ? window : this);
