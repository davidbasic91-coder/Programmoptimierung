/* == 06-modell.js: Dokument anlegen, Formatvorlagen, Layouts, Listen-Nummern, Migration. Besitzer: Leitung == */
(function () {
  'use strict';
  var LW = window.LW;
  LW.MODELL_V = 3;   // 2 (Etappe 2): feste Blöcke (bild, feld), Medien in der Ablage, doc.sprache, doc.serie
                     // 3 (K-01d): Stories (verkettete Rahmen, doc.stories). Nur bei Bedarf: Dokumente ohne Stories bleiben v2 (04-ablage.js zielVersion).

  LW.FORMATE = {
    dokument: { b: 210, h: 297 },
    praesentation: { b: 338.67, h: 190.5 }
  };
  /* Eingebaute Layouts: Platzhalter-Rechtecke in mm. Folienmaster (Etappe 4) legt später doc.layouts darüber. */
  LW.LAYOUTS = {
    'text': { name: 'Textseite', fuer: 'dokument', rahmen: [{ rolle: 'haupt', platzhalter: null, vorlage: 'standard' }] },
    'titel': { name: 'Titelfolie', fuer: 'praesentation', rahmen: [
      { rolle: 'titel', platzhalter: 'titel', x: 25, y: 58, b: 288.67, h: 42, vorlage: 'folientitel' },
      { rolle: 'inhalt', platzhalter: 'inhalt', x: 25, y: 106, b: 288.67, h: 34, vorlage: 'folientext' }] },
    'titel-inhalt': { name: 'Titel und Inhalt', fuer: 'praesentation', rahmen: [
      { rolle: 'titel', platzhalter: 'titel', x: 20, y: 12, b: 298.67, h: 28, vorlage: 'folientitel' },
      { rolle: 'inhalt', platzhalter: 'inhalt', x: 20, y: 46, b: 298.67, h: 130, vorlage: 'folientext' }] },
    'nur-titel': { name: 'Nur Titel', fuer: 'praesentation', rahmen: [
      { rolle: 'titel', platzhalter: 'titel', x: 20, y: 12, b: 298.67, h: 28, vorlage: 'folientitel' }] },
    'zwei-inhalte': { name: 'Zwei Inhalte', fuer: 'praesentation', rahmen: [
      { rolle: 'titel', platzhalter: 'titel', x: 20, y: 12, b: 298.67, h: 28, vorlage: 'folientitel' },
      { rolle: 'inhalt', platzhalter: 'inhalt', x: 20, y: 46, b: 144.33, h: 130, vorlage: 'folientext' },
      { rolle: 'inhalt', platzhalter: 'inhalt2', x: 174.33, y: 46, b: 144.33, h: 130, vorlage: 'folientext' }] },
    'abschnitt': { name: 'Abschnittstitel', fuer: 'praesentation', rahmen: [
      { rolle: 'titel', platzhalter: 'titel', x: 25, y: 74, b: 288.67, h: 42, vorlage: 'folientitel' }] },
    'leer': { name: 'Leer', fuer: 'praesentation', rahmen: [] }
  };
  /* Etappe 4: Layout einer Präsentation = eingebautes Layout, auf das Folienformat umgerechnet, mit den Platzhaltern aus doc.layouts[id]
     darüber (das setzt der Folienmaster). Rückgabe: { id, name, fuer, rahmen: [{ rolle, platzhalter, x, y, b, h, vorlage }] } in mm des Dokuments. */
  LW.layout = function (doc, id) {
    var basis = LW.LAYOUTS[id]; if (!basis) return null;
    var fx = 1, fy = 1, std = LW.FORMATE.praesentation;
    if (basis.fuer === 'praesentation' && doc && doc.format) { fx = doc.format.b / std.b; fy = doc.format.h / std.h; }
    var eigen = (doc && doc.layouts && doc.layouts[id]) || {};
    /* Runde 3, Nachtrag «Vorlage je Layout»: doc.stil.folie.layouts[id].vorlagen und .platzhalter (siehe layoutVorgaben). Fehlen sie: wie bisher. */
    var lv = basis.fuer === 'praesentation' ? layoutVorgaben(doc, id) : null, namen = Object.create(null);
    var rahmen = basis.rahmen.map(function (r) {
      var o = { rolle: r.rolle, platzhalter: r.platzhalter, vorlage: r.vorlage };
      var e = r.platzhalter && eigen[r.platzhalter];
      if (e) { o.x = +e.x; o.y = +e.y; o.b = +e.b; o.h = +e.h; }
      else if (r.x != null) { o.x = rund(r.x * fx); o.y = rund(r.y * fy); o.b = rund(r.b * fx); o.h = rund(r.h * fy); }
      if (r.platzhalter) { namen[r.platzhalter] = 1; if (lv && lv.vorlagen[r.platzhalter]) o.vorlage = lv.vorlagen[r.platzhalter]; }
      return o;
    });
    if (lv) lv.zusatz.forEach(function (z) {
      if (namen[z.platzhalter]) return;
      var o = { rolle: 'zusatz', platzhalter: z.platzhalter, vorlage: lv.vorlagen[z.platzhalter] || 'folientext' };
      var e = eigen[z.platzhalter];
      if (e) { o.x = +e.x; o.y = +e.y; o.b = +e.b; o.h = +e.h; }
      else { o.x = rund(z.x * fx); o.y = rund(z.y * fy); o.b = rund(z.b * fx); o.h = rund(z.h * fy); }
      rahmen.push(o);
    });
    return { id: id, name: basis.name, fuer: basis.fuer, rahmen: rahmen };
  };
  /* Runde 3, Nachtrag «Vorlage je Layout» (VORLAGEN-REGELN.md, Vertrag 2):
       doc.stil.folie.layouts[layoutId].vorlagen    = { platzhalterId: vorlagenId }   Formatvorlage des Platzhalters auf Folien mit diesem Layout
       doc.stil.folie.layouts[layoutId].platzhalter = { platzhalterId: { x, y, b, h } } weitere Platzhalter (Rolle 'zusatz', mm auf 338,67 × 190,5)
     Nur Vorlagen, die es im Dokument gibt; nur Ids aus a bis z, Ziffern und Bindestrich. -> { vorlagen: {}, zusatz: [{ platzhalter, x, y, b, h }] } oder null */
  var PH_ID = /^[a-z0-9-]{1,30}$/;
  function eigenes(o, k) { return !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
  function layoutVorgaben(doc, id) {
    var l = doc && LW.layoutStil ? LW.layoutStil(doc, id) : null; if (!l) return null;
    var vk = l.vorlagen && typeof l.vorlagen === 'object' ? l.vorlagen : null, zk = l.platzhalter && typeof l.platzhalter === 'object' ? l.platzhalter : null;
    if (!vk && !zk) return null;
    var aus = { vorlagen: Object.create(null), zusatz: [] };
    if (vk) Object.keys(vk).forEach(function (ph) { var v = vk[ph]; if (PH_ID.test(ph) && typeof v === 'string' && eigenes(doc.vorlagen, v) && doc.vorlagen[v]) aus.vorlagen[ph] = v; });
    if (zk) Object.keys(zk).forEach(function (ph) {
      var z = zk[ph]; if (!PH_ID.test(ph) || !z || typeof z !== 'object') return;
      var x = +z.x, y = +z.y, b = +z.b, h = +z.h;
      if (isFinite(x) && isFinite(y) && b > 0 && h > 0 && isFinite(b) && isFinite(h)) aus.zusatz.push({ platzhalter: ph, x: x, y: y, b: b, h: h });
    });
    return Object.keys(aus.vorlagen).length || aus.zusatz.length ? aus : null;
  }
  /* Formatvorlagen der Platzhalter nachführen, wenn sich die Vorlage je Layout geändert hat (Vorlagenpaket angewendet).
     alt = { layoutId: LW.layout(...) } von vorher. Je Folie: Absätze eines Platzhalters, die noch die alte Vorlage des Platzhalters tragen,
     bekommen die neue (von Hand gewählte bleiben); fehlende Zusatz-Platzhalter kommen leer dazu; Zusatz-Platzhalter, die das Layout nicht mehr kennt:
     leer -> weg, mit Inhalt -> freier Rahmen (wie LW.layoutAnwenden). Ohne Felder vorher und nachher ändert sich nichts. Nur innerhalb von LW.aendern. */
  LW.layoutVorlagenNachfuehren = function (doc, alt) {
    (doc.seiten || []).forEach(function (s) {
      var a = alt && alt[s.layout], n = LW.layout(doc, s.layout); if (!a || !n || !Array.isArray(s.rahmen)) return;
      function such(lay, ph) { return lay.rahmen.filter(function (x) { return x.platzhalter === ph; })[0] || null; }
      var da = Object.create(null);
      s.rahmen = s.rahmen.filter(function (r) {
        if (!r || !r.platzhalter) return true;
        da[r.platzhalter] = 1;
        var ar = such(a, r.platzhalter), nr = such(n, r.platzhalter);
        if (ar && nr && ar.vorlage !== nr.vorlage) (r.bloecke || []).forEach(function (b) { if (b && b.typ === 'absatz' && b.vorlage === ar.vorlage) b.vorlage = nr.vorlage; });
        if (!nr && r.rolle === 'zusatz') {
          if (leererRahmen(r)) return false;
          r.platzhalter = null; r.rolle = 'frei';
        }
        return true;
      });
      n.rahmen.forEach(function (lr) {
        if (lr.rolle !== 'zusatz' || da[lr.platzhalter]) return;
        s.rahmen.push({ id: LW.neueId('r'), typ: 'text', platzhalter: lr.platzhalter, rolle: lr.rolle, x: lr.x, y: lr.y, b: lr.b, h: lr.h, bloecke: [LW.neuerBlock(lr.vorlage)] });
      });
    });
  };
  function leererRahmen(r) { return r.typ === 'text' && !(r.bloecke || []).some(function (b) { return b.typ !== 'absatz' || LW.textAus(b.html || '').trim(); }); }
  function rund(z) { return Math.round(z * 100) / 100; }
  LW.rund = rund;
  LW.layoutListe = function (doc) {
    var art = doc ? doc.art : 'praesentation';
    return Object.keys(LW.LAYOUTS).filter(function (k) { return LW.LAYOUTS[k].fuer === art; }).map(function (k) { return { id: k, name: LW.LAYOUTS[k].name }; });
  };
  /* Layout auf eine Folie legen: Platzhalter werden gesetzt, Inhalt bleibt. Freie Rahmen und Objekte bleiben, wo sie sind.
     Platzhalter, die das neue Layout nicht kennt: leer -> weg, mit Inhalt -> bleiben als freier Rahmen. Nur innerhalb von LW.aendern. */
  LW.layoutAnwenden = function (doc, seite, layoutId) {
    var lay = LW.layout(doc, layoutId); if (!lay) return false;
    var alt = seite.rahmen, benutzt = {}, neu = [];
    /* Runde 3, Nachtrag «Vorlage je Layout»: Absätze eines Platzhalters mit der Vorlage, die das bisherige Layout dem Platzhalter gibt,
       bekommen die Vorlage des neuen Layouts. Ohne doc.stil.folie.layouts[..].vorlagen sind beide gleich, und nichts ändert sich. */
    var vorLay = LW.layout(doc, seite.layout);
    function altVorlage(ph) { var x = vorLay && ph ? vorLay.rahmen.filter(function (r) { return r.platzhalter === ph; })[0] : null; return x ? x.vorlage : null; }
    function umVorlage(q, von, zu) { if (von && zu && von !== zu) (q.bloecke || []).forEach(function (b) { if (b && b.typ === 'absatz' && b.vorlage === von) b.vorlage = zu; }); }
    function leer(r) { return r.typ === 'text' && !(r.bloecke || []).some(function (b) { return b.typ !== 'absatz' || LW.textAus(b.html || '').trim(); }); }
    lay.rahmen.forEach(function (lr) {
      var q = alt.filter(function (x) { return !benutzt[x.id] && x.platzhalter === lr.platzhalter; })[0] ||
              alt.filter(function (x) { return !benutzt[x.id] && x.platzhalter && x.rolle === lr.rolle; })[0];
      if (q) { benutzt[q.id] = 1; umVorlage(q, altVorlage(q.platzhalter), lr.vorlage); q.platzhalter = lr.platzhalter; q.rolle = lr.rolle; q.x = lr.x; q.y = lr.y; q.b = lr.b; q.h = lr.h; neu.push(q); }
      else neu.push({ id: LW.neueId('r'), typ: 'text', platzhalter: lr.platzhalter, rolle: lr.rolle, x: lr.x, y: lr.y, b: lr.b, h: lr.h, bloecke: [LW.neuerBlock(lr.vorlage)] });
    });
    alt.forEach(function (x) {
      if (benutzt[x.id]) return;
      if (x.platzhalter) { if (leer(x)) return; x.platzhalter = null; x.rolle = 'frei'; }
      neu.push(x);
    });
    seite.rahmen = neu; seite.layout = layoutId;
    return true;
  };
  /* Folien- oder Seitenformat ändern: alle Rahmen (auch Master und eigene Layout-Platzhalter) werden im gleichen Verhältnis umgerechnet. Nur innerhalb von LW.aendern. */
  LW.formatSetzen = function (doc, b, h) {
    b = +b; h = +h;
    if (!(b >= 50 && b <= 1500 && h >= 50 && h <= 1500)) throw new Error('Das Format muss zwischen 50 und 1500 mm liegen.');
    var fx = b / doc.format.b, fy = h / doc.format.h;
    function um(r) { if (!r) return; r.x = rund(r.x * fx); r.y = rund(r.y * fy); r.b = rund(r.b * fx); r.h = rund(r.h * fy); }
    doc.seiten.forEach(function (s) { (s.rahmen || []).forEach(um); });
    if (doc.master) (doc.master.elemente || []).forEach(um);
    if (doc.layouts) Object.keys(doc.layouts).forEach(function (k) { Object.keys(doc.layouts[k] || {}).forEach(function (p) { um(doc.layouts[k][p]); }); });
    doc.format.b = rund(b); doc.format.h = rund(h);
    if (doc.art === 'dokument') LW.raenderAnwenden(doc);
  };
  /* A9 «Papierformat»: Papiergrössen eines Dokuments (kurze Seite × lange Seite in mm). Hoch/quer entscheidet nur, welche Seite die Breite ist.
     Den Wechsel setzt LW.papierSetzen (66-folien.js, ein Rückgängig-Schritt); hier nur die Daten und die reinen Prüfungen. */
  LW.PAPIERE = [{ id: 'A4', kurz: 210, lang: 297 }, { id: 'A3', kurz: 297, lang: 420 }, { id: 'A2', kurz: 420, lang: 594 }];
  /* Klartext, warum das Papierformat nicht gewählt werden kann, sonst true. Reine Prüfung der Dokumentart (Sperre «nur Lesen» prüft der Befehl). */
  LW.papierGrund = function (doc) {
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (doc.art === 'praesentation') return 'Das Papierformat gibt es nur bei Dokumenten. Bei Präsentationen stellst du das Folienformat ein.';
    if (doc.art === 'htmldossier') return 'Beim HTML-Dossier bleibt das Original, wie es ist. Das Papierformat lässt sich dort nicht ändern.';
    if (doc.lernpfad || doc.art === 'lernpfad') return 'Im Lernpfad-Dossier bleibt das Format A4.';
    return true;
  };
  /* { papier: 'A4'|'A3'|'A2'|null, ausrichtung: 'hoch'|'quer' } nach doc.format (papier null = eigenes Mass) */
  LW.papierAktuell = function (doc) {
    var f = doc && doc.format || LW.FORMATE.dokument, k = Math.min(f.b, f.h), l = Math.max(f.b, f.h), p = null;
    LW.PAPIERE.forEach(function (x) { if (Math.abs(x.kurz - k) < 0.05 && Math.abs(x.lang - l) < 0.05) p = x.id; });
    return { papier: p, ausrichtung: f.b > f.h ? 'quer' : 'hoch' };
  };
  /* Farben: Ein Wert ist entweder fest ('#RRGGBB') oder eine Rolle des Designs ('@akzent'). doc.farben = { hintergrund, text, ueberschrift, akzent, flaeche, linie }
     (setzt «Designs»). LW.farbe löst auf; ohne Design gelten die Vorgaben. */
  LW.FARBEN_VORGABE = { hintergrund: '#FFFFFF', text: '#2C100E', ueberschrift: '#2C100E', akzent: '#9A4A22', flaeche: '#F3E9E1', linie: '#8A6F63' };
  LW.FARBROLLEN = [['akzent', 'Akzent'], ['flaeche', 'Fläche'], ['linie', 'Linie'], ['text', 'Text'], ['ueberschrift', 'Überschrift'], ['hintergrund', 'Hintergrund']];
  LW.farbe = function (doc, wert, vorgabe) {
    /* Runde 3: '~tonname' = benannter Ton aus doc.stil.toene (der Ton selbst darf '#RRGGBB' oder '@rolle' sein) */
    if (typeof wert === 'string' && wert.charAt(0) === '~') {
      var toene = doc && doc.stil && doc.stil.toene;
      wert = toene && typeof toene === 'object' && Object.prototype.hasOwnProperty.call(toene, wert.slice(1)) ? toene[wert.slice(1)] : null;
    }
    if (typeof wert === 'string' && wert.charAt(0) === '@') {
      var rolle = wert.slice(1), f = (doc && doc.farben) || {};
      wert = f[rolle] || LW.FARBEN_VORGABE[rolle];
    }
    return typeof wert === 'string' && /^#[0-9a-fA-F]{6}$/.test(wert) ? wert.toUpperCase() : (vorgabe === undefined ? null : vorgabe);
  };
  /* Vertrag 2 (Runde 3): eine Farbe aus doc.stil auflösen: '#RRGGBB', '@rolle' oder '~ton'. Ergebnis '#RRGGBB' oder ersatz (sonst null). */
  LW.stilFarbe = function (doc, wert, ersatz) { return LW.farbe(doc, wert, ersatz); };
  /* Teil von doc.stil ('tabelle', 'liste', 'kopfFuss', 'kaesten', 'folie', 'toene') oder null: fehlt er, gilt das bisherige Verhalten */
  LW.stil = function (doc, teil) {
    var s = doc && doc.stil;
    if (!s || typeof s !== 'object') return null;
    if (!teil) return s;
    return s[teil] && typeof s[teil] === 'object' ? s[teil] : null;
  };
  /* Stil eines Folienlayouts aus doc.stil.folie.layouts[layoutId] oder null */
  LW.layoutStil = function (doc, layoutId) {
    var f = doc && doc.art === 'praesentation' ? LW.stil(doc, 'folie') : null;
    var l = f && f.layouts && typeof f.layouts === 'object' ? f.layouts[layoutId] : null;
    return l && typeof l === 'object' ? l : null;
  };
  /* Feste Elemente des Layouts einer Folie (zusätzlich zu den Master-Elementen, hinter dem Inhalt). Folie ohne Master: keine. */
  LW.layoutElemente = function (doc, seite) {
    if (!seite || seite.ohneMaster) return [];
    var l = LW.layoutStil(doc, seite.layout);
    return l && Array.isArray(l.elemente) ? l.elemente : [];
  };
  /* Hintergrund einer Seite oder Folie: Layout (nur mit seite) vor Master vor Folienstil vor Design vor Weiss.
     Ohne doc.stil und ohne seite genau wie bisher: Master vor Design vor Weiss. */
  LW.hintergrund = function (doc, seite) {
    var l = seite ? LW.layoutStil(doc, seite.layout) : null, h = l ? LW.farbe(doc, l.hintergrund, null) : null;
    if (h) return h;
    var fo = doc && doc.art === 'praesentation' ? LW.stil(doc, 'folie') : null;
    return LW.farbe(doc, doc && doc.master && doc.master.hintergrund, null) || (fo ? LW.farbe(doc, fo.hintergrund, null) : null) || LW.farbe(doc, '@hintergrund', '#FFFFFF');
  };

  function vorlage(id, name, groesse, extra) {
    var v = { id: id, name: name, art: 'absatz', schrift: 'Inter', groesse: groesse, fett: false, kursiv: false, farbe: '#2C100E', zeilenhoehe: 1.4, davor: 0, danach: 6, ebene: 0, fest: true };
    Object.keys(extra || {}).forEach(function (k) { v[k] = extra[k]; });
    return v;
  }
  LW.standardVorlagen = function () {
    var l = [
      vorlage('titel', 'Titel', 26, { fett: true, zeilenhoehe: 1.15, danach: 12, folge: 'standard', umbruch: { keepNext: true, keepLines: true } }),
      vorlage('u1', 'Überschrift 1', 18, { fett: true, zeilenhoehe: 1.2, davor: 12, danach: 6, ebene: 1, folge: 'standard', umbruch: { keepNext: true, keepLines: true } }),   // K-04a: Überschriften bleiben beim nächsten Absatz
      vorlage('u2', 'Überschrift 2', 14, { fett: true, zeilenhoehe: 1.25, davor: 10, danach: 4, ebene: 2, folge: 'standard', umbruch: { keepNext: true, keepLines: true } }),
      vorlage('u3', 'Überschrift 3', 12, { fett: true, zeilenhoehe: 1.3, davor: 8, danach: 3, ebene: 3, folge: 'standard', umbruch: { keepNext: true, keepLines: true } }),
      vorlage('standard', 'Standard', 11, {}),
      vorlage('hinweis', 'Hinweis', 10, { farbe: '#764A21' }),
      vorlage('zitat', 'Zitat', 11, { kursiv: true }),
      vorlage('folientitel', 'Folientitel', 32, { fett: true, zeilenhoehe: 1.1, danach: 0, ebene: 1 }),
      vorlage('folientext', 'Folientext', 20, { zeilenhoehe: 1.3, danach: 8 })
    ];
    var o = {};
    l.forEach(function (v) { o[v.id] = v; });
    return o;
  };

  LW.neuerBlock = function (vorlageId, html) {
    return { id: LW.neueId('b'), typ: 'absatz', vorlage: vorlageId || 'standard', html: html || '', liste: null, ausrichtung: null };
  };
  LW.neueSeite = function (doc, layoutId) {
    layoutId = LW.LAYOUTS[layoutId] ? layoutId : (doc.art === 'praesentation' ? 'titel-inhalt' : 'text');
    var lay = LW.layout(doc, layoutId);
    var s = { id: LW.neueId('s'), layout: layoutId, rahmen: [], notizen: '' };
    lay.rahmen.forEach(function (r) {
      var x = r.x, y = r.y, b = r.b, h = r.h;
      if (r.rolle === 'haupt') {
        x = doc.raender.l; y = doc.raender.o;
        b = doc.format.b - doc.raender.l - doc.raender.r; h = doc.format.h - doc.raender.o - doc.raender.u;
      }
      s.rahmen.push({ id: LW.neueId('r'), typ: 'text', platzhalter: r.platzhalter, rolle: r.rolle, x: x, y: y, b: b, h: h, bloecke: [LW.neuerBlock(r.vorlage)] });
    });
    return s;
  };
  /* A10: opt.ohneVorlage (nur Dokument, nur wenn kein Vorlagenpaket gewählt ist, setzt LW.neu): Standardtext 12 pt, Ränder links/rechts 35 mm = Satzspiegel 140 mm,
     etwa 66 Zeichen je Zeile (Inter ≈ 0,5 em je Zeichen). Ohne die Option bleibt alles wie bisher (Pakete, Importe, Lernpfad, Präsentation). */
  LW.neuesDokument = function (titel, art, opt) {
    art = art === 'praesentation' ? 'praesentation' : 'dokument';
    var doc = {
      id: LW.neueId('d'), titel: titel || 'Ohne Titel', art: art,
      format: JSON.parse(JSON.stringify(LW.FORMATE[art])),
      raender: { o: 20, r: 20, u: 20, l: 25 },
      vorlagen: LW.standardVorlagen(), seiten: [],
      sprache: 'de-CH', erstellt: LW.jetzt(), geaendert: LW.jetzt(), v: 2   /* v3 erst mit Stories (K-01d) */
    };
    if (opt && opt.ohneVorlage && art === 'dokument') { doc.raender = { o: 20, r: 35, u: 20, l: 35 }; doc.vorlagen.standard.groesse = 12; }
    doc.seiten.push(LW.neueSeite(doc, art === 'praesentation' ? 'titel' : 'text'));
    return doc;
  };
  /* Gemeinsamer Durchlauf über jeden Medienverweis eines Dokuments (K2, SONST-Q03 / BUG-05): fn(objekt, feld) wird je Verweis einmal gerufen,
     objekt[feld] ist die Medien-ID. Gelesen wird damit in LW.medienIds, umgeschrieben (neue IDs) beim Übernehmen einer Projektdatei (34-fassungen.js).
     Erfasst: Rahmen (medienId, posterId) und ihre Blöcke auf Seiten, im Folienmaster und in den Mustern, die Blöcke der Stories (verkettete Rahmen),
     die Sprachaufnahme je Folie und die Bilder eines Lernpfad-Dossiers (doc.lernpfad.medien: Name -> ID). Jedes Objekt zählt nur einmal. */
  LW.medienDurchlauf = function (doc, fn) {
    if (!doc || typeof fn !== 'function') return;
    var gesehen = new Set();
    function ref(o, feld) { if (o && typeof o[feld] === 'string' && o[feld]) fn(o, feld); }
    function block(b) { if (b && typeof b === 'object' && !gesehen.has(b)) { gesehen.add(b); ref(b, 'medienId'); } }
    function rahmen(r) {
      if (!r || typeof r !== 'object' || gesehen.has(r)) return;
      gesehen.add(r); ref(r, 'medienId'); ref(r, 'posterId');   // posterId: Vorschaubild von Video und Audio (Etappe 5)
      (Array.isArray(r.bloecke) ? r.bloecke : []).forEach(block);
    }
    (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(rahmen); if (s.aufnahme) ref(s.aufnahme, 'medienId'); });   // Sprachaufnahme je Folie (Etappe 5)
    Object.keys(doc.stories || {}).forEach(function (k) { ((doc.stories[k] && doc.stories[k].bloecke) || []).forEach(block); });   // Text verketteter Rahmen (X-06c)
    if (doc.master) (doc.master.elemente || []).forEach(rahmen);
    Object.keys(doc.muster || {}).forEach(function (k) { ((doc.muster[k] && doc.muster[k].elemente) || []).forEach(rahmen); });   // weitere Muster (67b-muster.js)
    var lm = doc.lernpfad && doc.lernpfad.medien;   // Bilder und Symbole eines Lernpfad-Dossiers (59-lernpfad.js)
    if (lm && typeof lm === 'object') Object.keys(lm).forEach(function (n) { ref(lm, n); });
  };
  /* Alle Medien-IDs, die ein Dokument braucht (Bilder in Blöcken und Rahmen, Muster, Stories, Lernpfad) */
  LW.medienIds = function (doc) {
    var ids = {};
    LW.medienDurchlauf(doc, function (o, f) { ids[o[f]] = 1; });
    return Object.keys(ids);
  };
  /* Animationen einer kopierten Seite auf die neuen IDs umhängen (Etappe 5, AUFBAU §17). rahmenKarte / blockKarte: { alteId: neueId }.
     Wer Seiten oder Rahmen kopiert und neue IDs vergibt, ruft das auf; Einträge ohne Ziel auf der Seite fallen weg. */
  LW.animationenNachfuehren = function (seite, rahmenKarte, blockKarte) {
    if (!seite || !Array.isArray(seite.animationen)) return;
    var da = {}, bl = {};
    (seite.rahmen || []).forEach(function (r) { da[r.id] = 1; (r.bloecke || []).forEach(function (b) { bl[b.id] = 1; }); });
    seite.animationen = seite.animationen.map(function (a) {
      var n = Object.assign({}, a, { id: LW.neueId('a') });
      if (rahmenKarte && rahmenKarte[n.ziel]) n.ziel = rahmenKarte[n.ziel];
      if (n.absatz && blockKarte && blockKarte[n.absatz]) n.absatz = blockKarte[n.absatz];
      return n;
    }).filter(function (a) { return da[a.ziel] && (!a.absatz || bl[a.absatz]); });
  };
  /* Freier Textrahmen auf einer Seite oder Folie (Masse in mm) */
  LW.neuerRahmen = function (x, y, b, h, bloecke) {
    return { id: LW.neueId('r'), typ: 'text', platzhalter: null, rolle: 'frei', x: x, y: y, b: b, h: h, bloecke: bloecke || [LW.neuerBlock('standard')] };
  };
  /* Bildblock. Die Bilddaten liegen in der Ablage (LW.medien), im Dokument steht nur die ID. b = Breite in mm, v = Höhe durch Breite. */
  LW.neuerBildblock = function (medium, breiteMm) {
    return { id: LW.neueId('b'), typ: 'bild', medienId: medium.id, alt: '', dekorativ: false, b: breiteMm, v: medium.hpx && medium.bpx ? medium.hpx / medium.bpx : 0.75, ausrichtung: null };
  };

  /* Standardvorlage für neue Absätze in einem Rahmen */
  LW.rahmenVorlage = function (rahmen) {
    /* Runde 3, Nachtrag «Vorlage je Layout»: Platzhalter einer Folie, deren Layout eine eigene Vorlage nennt (doc.stil.folie.layouts[..].vorlagen) */
    var doc = LW.zustand && LW.zustand.doc;
    var fo = doc && doc.art === 'praesentation' ? LW.stil(doc, 'folie') : null, fl = fo && fo.layouts && typeof fo.layouts === 'object' ? fo.layouts : null;
    if (rahmen && fl && Object.keys(fl).some(function (k) { return fl[k] && (fl[k].vorlagen || fl[k].platzhalter); })) {
      var echt = null, s = (doc.seiten || []).filter(function (x) {
        return (x.rahmen || []).some(function (r) { if (r === rahmen || (rahmen.id && r && r.id === rahmen.id)) { echt = r; return true; } return false; });
      })[0];
      var ph = echt && echt.platzhalter, lv = s && ph ? layoutVorgaben(doc, s.layout) : null;
      if (lv) { var lr = LW.layout(doc, s.layout).rahmen.filter(function (r) { return r.platzhalter === ph; })[0]; if (lr && lr.vorlage) return lr.vorlage; }
    }
    return rahmen.rolle === 'titel' ? 'folientitel' : rahmen.rolle === 'inhalt' ? 'folientext' : rahmen.rolle === 'zusatz' ? 'folientext' : 'standard';
  };
  /* Satzspiegel der A4-Seiten an geänderte Ränder anpassen */
  /* K-13c: je Seite die Ränder ihres Abschnitts (07b-abschnitte.js LW.raenderJeSeite); ohne Abschnitte überall doc.raender */
  LW.raenderAnwenden = function (doc) {
    var je = doc.art === 'dokument' && LW.raenderJeSeite ? LW.raenderJeSeite(doc) : null, fj = doc.art === 'dokument' && LW.formatJeSeite ? LW.formatJeSeite(doc) : null;   // K-13d: Format je Seite
    doc.seiten.forEach(function (s, si) {
      var ra = je && je[si] || doc.raender, pf = fj && fj[si] || doc.format;
      s.rahmen.forEach(function (r) {
        if (r.rolle !== 'haupt') return;
        r.x = ra.l; r.y = ra.o;
        r.b = pf.b - ra.l - ra.r; r.h = pf.h - ra.o - ra.u;
      });
    });
  };

  /* ---------- Runde 7, M2-A: optionale Modellfelder (NF-01, NF-02/NK-01, NF-03, NF-04, NO-05) ----------
     Alle Felder sind freiwillig. Fehlt ein Feld, gilt das bisherige Verhalten; das Dokument bleibt, wie es ist (kein MODELL_V-Sprung,
     goldene Dokumente unverändert). LW.migriere bereinigt ein Feld nur, wenn es vorhanden ist; ein unbrauchbarer Wert wird entfernt.
     Die Lesefunktionen LW.nummerierung, LW.objektformat, LW.anker, LW.bogen, LW.seitenfarbe, LW.wasserzeichen liefern den bereinigten
     Wert oder null (= Feld fehlt, altes Verhalten).
     doc.nummerierungen = { <id>: { id, name, ebenen: [ { art: 'nummer'|'punkt', format: '1.'|'1)'|'a)'|'a.'|'A.'|'i.'|'I.', zeichen: '•',
                            start: 1, einzug: mm, haengend: mm } ] } }   (1 bis 9 Ebenen; Ebene 0 zuerst). Instanz am Absatz: block.liste.def = <id>
                            (M2-B), fehlt sie, gilt die bisherige Liste.
     doc.objektformate  = { <id>: { id, name, art: 'objekt'|'tabelle'|'zelle', basis: <id>|null, werte: { <Feld>: Zahl|Text|true/false } } }
                            Anwendung: rahmen.objektformat = <id> (Objekt), block.format = <id> (Tabelle), zelle.format = <id> (M2-B).
     rahmen.anker       = { block: <Block-Id>, art: 'inline'|'ueber'|'eigen', dx: mm, dy: mm }   (NF-02/NK-01, M1-3): das Objekt hängt an
                            diesem Absatz und folgt ihm im Fluss; inline = in der Zeile, ueber = über der Zeile (ganze Breite), eigen = Versatz dx/dy
                            zum Absatzanfang. Ohne anker liegt das Objekt wie bisher fest auf der Seite.
     doc.bogen          = { an: true, erste: 'rechts'|'links', bundsteg: mm, gespiegelt?: true }   (NF-04, M1-5): Druckbogen (Doppelseiten); erste = Lage der
                            ersten Seite (Vorgabe rechts wie Buch/InDesign).
     doc.seitenfarbe    = Farbe ('#RRGGBB', '@rolle' oder '~ton')   (NO-05, M2-C)
     doc.wasserzeichen  = { text, farbe, groesse: pt, winkel: Grad, deckkraft: 0..1 }   (NO-05, M2-C; text Pflicht) */
  function zahlBereich(w, min, max, vorgabe) { w = +w; return isFinite(w) ? Math.max(min, Math.min(max, w)) : vorgabe; }
  function farbWert(w) { return typeof w === 'string' && (/^#[0-9a-fA-F]{6}$/.test(w) || /^[@~][\w-]{1,40}$/.test(w)) ? w : null; }
  function kurzText(w, n) { return typeof w === 'string' && w.trim() ? w.slice(0, n || 200) : null; }
  function idOk(k) { return typeof k === 'string' && /^[\w-]{1,60}$/.test(k); }
  var NUM_FORMATE = ['1.', '1)', 'a)', 'a.', 'A.', 'i.', 'I.'];
  LW.normNummerierung = function (n, id) {
    if (!n || typeof n !== 'object' || !Array.isArray(n.ebenen)) return null;
    var eb = n.ebenen.slice(0, 9).map(function (e) {
      e = e && typeof e === 'object' ? e : {};
      var o = { art: e.art === 'punkt' ? 'punkt' : 'nummer' };
      if (o.art === 'nummer') o.format = NUM_FORMATE.indexOf(e.format) >= 0 ? e.format : '1.';
      else o.zeichen = typeof e.zeichen === 'string' && e.zeichen.length >= 1 && e.zeichen.length <= 3 ? e.zeichen : '•';
      o.start = Math.round(zahlBereich(e.start, 0, 9999, 1));
      o.einzug = zahlBereich(e.einzug, 0, 100, 0);
      o.haengend = zahlBereich(e.haengend, 0, 50, 6);
      return o;
    });
    if (!eb.length) return null;
    return { id: id, name: kurzText(n.name, 80) || id, ebenen: eb };
  };
  var OF_ARTEN = ['objekt', 'tabelle', 'zelle'];
  LW.normObjektformat = function (f, id) {
    if (!f || typeof f !== 'object') return null;
    var w = {}, roh = f.werte && typeof f.werte === 'object' ? f.werte : {};
    Object.keys(roh).forEach(function (k) {
      var v = roh[k];
      if (!/^[\w-]{1,40}$/.test(k)) return;
      if ((typeof v === 'number' && isFinite(v)) || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 200)) w[k] = v;
    });
    return { id: id, name: kurzText(f.name, 80) || id, art: OF_ARTEN.indexOf(f.art) >= 0 ? f.art : 'objekt', basis: idOk(f.basis) && f.basis !== id ? f.basis : null, werte: w };
  };
  var ANKER_ARTEN = ['inline', 'ueber', 'eigen'];
  LW.normAnker = function (a) {
    if (!a || typeof a !== 'object' || !idOk(a.block)) return null;
    var o = { block: a.block, art: ANKER_ARTEN.indexOf(a.art) >= 0 ? a.art : 'eigen' };
    if (o.art === 'eigen') { o.dx = zahlBereich(a.dx, -1000, 1000, 0); o.dy = zahlBereich(a.dy, -1000, 1000, 0); }
    return o;
  };
  LW.normBogen = function (b) {
    if (!b || typeof b !== 'object' || b.an !== true) return null;
    var n = { an: true, erste: b.erste === 'links' ? 'links' : 'rechts', bundsteg: zahlBereich(b.bundsteg, 0, 50, 0) };
    if (b.gespiegelt === true) n.gespiegelt = true;   // gespiegelte Ränder (innen/aussen statt links/rechts); fehlt = aus
    return n;
  };
  LW.normSeitenfarbe = function (f) { return farbWert(f); };
  LW.normWasserzeichen = function (w) {
    if (!w || typeof w !== 'object') return null;
    var t = kurzText(w.text, 120); if (!t) return null;
    return { text: t, farbe: farbWert(w.farbe) || '#9E9E9E', groesse: zahlBereich(w.groesse, 8, 400, 72), winkel: zahlBereich(w.winkel, -90, 90, -45), deckkraft: zahlBereich(w.deckkraft, 0.02, 1, 0.15) };
  };
  function sammlung(x, norm) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    var aus = {}, n = 0;
    Object.keys(x).forEach(function (k) { if (!idOk(k)) return; var v = norm(x[k], k); if (v) { aus[k] = v; n++; } });
    return n ? aus : null;
  }
  /* Bereinigt die Felder am Dokument (nur vorhandene; unbrauchbare werden entfernt). Gibt true zurück, wenn sich etwas geändert hat. */
  LW.modellFelderBereinigen = function (doc) {
    if (!doc || typeof doc !== 'object') return false;
    var vorher = JSON.stringify([doc.nummerierungen, doc.objektformate, doc.bogen, doc.seitenfarbe, doc.wasserzeichen]), anker = false;
    function setze(feld, wert) { if (wert == null) delete doc[feld]; else doc[feld] = wert; }
    if ('nummerierungen' in doc) setze('nummerierungen', sammlung(doc.nummerierungen, LW.normNummerierung));
    if ('objektformate' in doc) setze('objektformate', sammlung(doc.objektformate, LW.normObjektformat));
    if ('bogen' in doc) setze('bogen', LW.normBogen(doc.bogen));
    if ('seitenfarbe' in doc) setze('seitenfarbe', LW.normSeitenfarbe(doc.seitenfarbe));
    if ('wasserzeichen' in doc) setze('wasserzeichen', LW.normWasserzeichen(doc.wasserzeichen));
    (doc.seiten || []).forEach(function (s) {
      (s && s.rahmen || []).forEach(function (r) {
        if (!r || !('anker' in r)) return;
        var a = LW.normAnker(r.anker), alt = JSON.stringify(r.anker);
        if (a) { if (JSON.stringify(a) !== alt) { r.anker = a; anker = true; } } else { delete r.anker; anker = true; }
      });
    });
    return anker || vorher !== JSON.stringify([doc.nummerierungen, doc.objektformate, doc.bogen, doc.seitenfarbe, doc.wasserzeichen]);
  };
  /* Lesen (bereinigt, ohne das Dokument zu ändern); null = Feld fehlt */
  LW.nummerierung = function (doc, id) { var n = doc && doc.nummerierungen && idOk(id) ? doc.nummerierungen[id] : null; return n ? LW.normNummerierung(n, id) : null; };
  LW.objektformat = function (doc, id) { var f = doc && doc.objektformate && idOk(id) ? doc.objektformate[id] : null; return f ? LW.normObjektformat(f, id) : null; };
  LW.anker = function (rahmen) { return rahmen && rahmen.anker ? LW.normAnker(rahmen.anker) : null; };
  LW.bogen = function (doc) { return doc && doc.bogen ? LW.normBogen(doc.bogen) : null; };
  LW.seitenfarbe = function (doc) { return doc ? LW.normSeitenfarbe(doc.seitenfarbe) : null; };
  LW.wasserzeichen = function (doc) { return doc && doc.wasserzeichen ? LW.normWasserzeichen(doc.wasserzeichen) : null; };

  /* Migration: läuft bei jedem Laden. Neuere Modellversion als der Code kennt: nur lesen. */
  LW.migriere = function (doc) {
    if (!doc || typeof doc !== 'object') throw new Error('Die Datei enthält kein Dokument.');
    if (!doc.v) doc.v = 1;
    if (doc.v > LW.MODELL_V) { doc.nurLesen = true; return doc; }
    // v1: fehlende Felder mit Vorgaben füllen, nichts wegwerfen
    doc.vorlagen = doc.vorlagen || LW.standardVorlagen();
    var std = LW.standardVorlagen();
    Object.keys(std).forEach(function (k) { if (!doc.vorlagen[k]) doc.vorlagen[k] = std[k]; });
    doc.raender = doc.raender || { o: 20, r: 20, u: 20, l: 25 };
    doc.format = doc.format || JSON.parse(JSON.stringify(LW.FORMATE[doc.art] || LW.FORMATE.dokument));
    (doc.seiten || (doc.seiten = [])).forEach(function (s) {
      if (s.notizen == null) s.notizen = '';
      (s.rahmen || (s.rahmen = [])).forEach(function (r) {
        if (!r.typ) r.typ = 'text';
        if (r.platzhalter === undefined) r.platzhalter = (r.rolle === 'titel' || r.rolle === 'inhalt') ? r.rolle : null;
        if (r.typ === 'text' && !r.bloecke) r.bloecke = [];
      });
    });
    // v2: neue Blocktypen und Felder kommen dazu; alte Dokumente brauchen nur die Vorgaben
    if (!doc.sprache) doc.sprache = 'de-CH';
    if (doc.v < 2) doc.v = 2;
    LW.modellFelderBereinigen(doc);   // Runde 7, M2-A: nur vorhandene optionale Felder
    return doc;
  };

  /* ---------- Listen: Zeichen und Nummern (gleiche Regel für Bildschirm und Export) ---------- */
  var PUNKTE = ['•', '–', '◦', '▪'];
  function nummerText(n, ebene) {
    if (ebene === 1) { var s = ''; while (n > 0) { n -= 1; s = String.fromCharCode(97 + (n % 26)) + s; n = Math.floor(n / 26); } return s + ')'; }
    return n + '.';
  }
  /* Zeichen der Aufzählung: doc.stil.liste.zeichen (Runde 3, 1 bis 4 kurze Zeichen für Ebene 0 bis 3), sonst die Vorgabe • – ◦ ▪ */
  LW.listenPunkte = function (doc) {
    var l = LW.stil(doc, 'liste'), z = l && Array.isArray(l.zeichen) ? l.zeichen.filter(function (x) { return typeof x === 'string' && x.length > 0 && x.length <= 3; }) : [];
    return z.length ? z : PUNKTE;
  };
  /* liste: Array von { liste: {art, ebene} | null } in Reihenfolge; index: Position. doc (freiwillig): Dokument für eigene Zeichen; fehlt es, das offene Dokument. */
  LW.listenZeichen = function (eintraege, index, doc) {
    var e = eintraege[index];
    if (!e || !e.liste) return '';
    if (e.liste.def && LW.nummerierungZeichen) { var nd = LW.nummerierungZeichen(eintraege, index, doc); if (nd !== null && nd !== undefined) return nd; }   // Runde 7, M2-B (NF-01): Zeichen aus der Definition (12c-nummerierung.js); ohne def oder ohne Definition die bisherige Regel
    var ebene = e.liste.ebene || 0;
    if (e.liste.art !== 'nummer') {
      var pk = LW.listenPunkte(doc !== undefined ? doc : (LW.zustand && LW.zustand.doc));
      return pk[ebene % pk.length];
    }
    var n = 1;
    for (var i = index - 1; i >= 0; i--) {
      var v = eintraege[i];
      if (!v || !v.liste) break;
      var ve = v.liste.ebene || 0;
      if (ve < ebene) break;
      if (ve === ebene) { if (v.liste.art === 'nummer') n += 1; else break; }
    }
    return nummerText(n, ebene);
  };
  LW.listenNummer = function (block) {
    var f = LW.block(block.id);
    if (!f) return '';
    var l = f.rahmen.bloecke.map(function (b) { return { liste: b.typ === 'absatz' ? b.liste : null }; });
    return LW.listenZeichen(l, f.index);
  };

  /* ---------- Überschriften-Nummern (Runde 3, Vertrag 1: vorlage.nummer '1' | '1.1' | '1.1.1') ----------
     Gezählt über das ganze Dokument in der Reihenfolge der Seiten und Rahmen; nur Absätze, deren Vorlage «nummer» hat.
     Die Stufe ergibt sich aus der Länge der Angabe ('1.1' = Stufe 2). Ergebnis: { blockId: '1.2' }. Ohne nummer in keiner Vorlage: {} */
  LW.NUMMER_STUFE = { '1': 1, '1.1': 2, '1.1.1': 3 };
  LW.hatNummern = function (doc) {
    var v = doc && doc.vorlagen; if (!v) return false;
    return Object.keys(v).some(function (k) { return v[k] && LW.NUMMER_STUFE[v[k].nummer]; });
  };
  LW.ueberschriftNummern = function (doc) {
    var aus = {};
    if (!LW.hatNummern(doc)) return aus;
    var z = [0, 0, 0, 0];
    (doc.seiten || []).forEach(function (s) {
      (s.rahmen || []).forEach(function (r) {
        (r.bloecke || []).forEach(function (b) {
          if (!b || (b.typ && b.typ !== 'absatz')) return;
          var v = doc.vorlagen[b.vorlage], st = v && LW.NUMMER_STUFE[v.nummer];
          if (!st || !LW.textAus(b.html || '').trim()) return;
          z[st] += 1; for (var i = st + 1; i < z.length; i++) z[i] = 0;
          aus[b.id] = z.slice(1, st + 1).join('.');
        });
      });
    });
    return aus;
  };

  /* ---------- Formatvorlagen als CSS ----------
     LW.vorlagenCss(doc, wurzel): wurzel = CSS-Auswahl der Seite (Vorgabe '.lw-seite'; die Miniaturen der Vorlagenauswahl geben ihre eigene).
     Dieselbe Funktion für Editor und Miniatur, damit Vorschau und Ergebnis übereinstimmen.
     Runde 3: Die neuen Felder (Vertrag 1) und doc.stil (Vertrag 2) erzeugen nur dann CSS, wenn sie gesetzt sind. Ohne sie ist die Ausgabe
     Zeichen für Zeichen dieselbe wie vorher. */
  function zahlIn(w, min, max) { w = +w; if (!isFinite(w)) return null; return Math.max(min, Math.min(max, Math.round(w * 100) / 100)); }
  function linieCss(doc, l, seite) {
    if (!l || typeof l !== 'object') return '';
    var b = zahlIn(l.breite, 0, 12), f = LW.farbe(doc, l.farbe, null);
    if (!b || !f) return '';
    return 'border-' + seite + ':' + b + 'pt ' + (l.stil === 'gestrichelt' ? 'dashed' : 'solid') + ' ' + f + ';';
  }
  var AUSRICHTUNG_CSS = { links: 'text-align:left;', mitte: 'text-align:center;', rechts: 'text-align:right;', block: 'text-align:justify;hyphens:auto;' };
  LW.SCHRIFT_ERSATZ = { 'Source Serif 4': 'Georgia,serif', 'Zilla Slab': 'Georgia,serif', 'IBM Plex Mono': '"Courier New",monospace' };
  /* K-12a: Mass in pt mal Faktor --lw-fs (12b-autofit.js setzt ihn nur im Speicher am Rahmen-Element, «Text verkleinern»). Ohne --lw-fs gilt 1: dieselbe Darstellung wie vorher. */
  function fsPt(n) { return 'calc(' + n + 'pt * var(--lw-fs,1))'; }
  function vorlageZusatzCss(doc, v) {
    var c = '', innen = zahlIn(v.innen, 0, 30) || 0, flaeche = LW.farbe(doc, v.flaeche, null);
    if (AUSRICHTUNG_CSS[v.ausrichtung]) c += AUSRICHTUNG_CSS[v.ausrichtung];
    /* Runde 7, NK-02 Satzqualität je Vorlage: ausgewogener Umbruch (text-wrap: pretty) und Silbentrennung. Ohne Feld: keine Ausgabe (CSS gleich wie vorher). */
    if (v.satzqualitaet === true) c += 'text-wrap:pretty;hyphens:auto;-webkit-hyphens:auto;';
    var lu = linieCss(doc, v.linieUnten, 'bottom'), lo = linieCss(doc, v.linieOben, 'top'), ll = linieCss(doc, v.linieLinks, 'left');
    var rahmen = !!(flaeche || lu || lo || ll);
    if (flaeche) c += 'background-color:' + flaeche + ';';
    c += lu + lo + ll;
    if (rahmen) {
      /* Innenabstand: auf Seiten mit Linie innen + Abstand der Linie, sonst innen nur bei Fläche */
      var seitenAbstand = function (l, an) { return an ? innen + (zahlIn(l.abstand, 0, 30) || 0) : (flaeche ? innen : 0); };
      var po = seitenAbstand(v.linieOben, lo), pr = flaeche ? innen : 0, pu = seitenAbstand(v.linieUnten, lu), pl = seitenAbstand(v.linieLinks, ll);
      if (pu || po || pl || pr) c += 'padding:' + LW.rund(po) + 'pt ' + LW.rund(pr) + 'pt ' + LW.rund(pu) + 'pt ' + LW.rund(pl) + 'pt;';
    }
    var el = zahlIn(v.einzugLinks, -50, 150), er = zahlIn(v.einzugRechts, -50, 190), ee = zahlIn(v.einzugErste, -50, 50);
    if (el) c += 'margin-left:' + el + 'mm;';
    if (er) c += 'margin-right:' + er + 'mm;';
    if (ee) c += 'text-indent:' + ee + 'mm;';
    if (v.versal === 'gross') c += 'text-transform:uppercase;';
    else if (v.versal === 'kapitaelchen') c += 'font-variant:small-caps;';
    var lw = zahlIn(v.laufweite, -5, 20);
    if (lw) c += 'letter-spacing:' + fsPt(lw) + ';';
    if (v.unterstrichen === true) c += 'text-decoration:underline;';
    return c;
  }
  function schriftCss(name) {
    var n = String(name || 'Inter').replace(/[^a-zA-Z0-9 _-]/g, '');
    return '"' + n + '",' + (LW.SCHRIFT_ERSATZ[n] ? LW.SCHRIFT_ERSATZ[n] + ',' : '') + 'system-ui,sans-serif';
  }
  /* CSS aus doc.stil (nur, wenn gesetzt) */
  function stilCss(doc, W) {
    var css = '', t = LW.stil(doc, 'tabelle'), li = LW.stil(doc, 'liste'), kf = LW.stil(doc, 'kopfFuss'), ka = LW.stil(doc, 'kaesten');
    function f(w) { return LW.farbe(doc, w, null); }
    if (t) {
      var T = W + ' table.lw-tabelle', S = W + ' table.lw-tabelle:not([data-stil])';
      if (f(t.kopf) || f(t.kopfText)) css += S + ' th{' + (f(t.kopf) ? 'background:' + f(t.kopf) + ';' : '') + (f(t.kopfText) ? 'color:' + f(t.kopfText) + ';' : '') + '}\n';
      if (f(t.band)) css += S + ' tr:nth-child(even)>td{background:' + f(t.band) + '}\n';
      var lb = zahlIn(t.linienbreite, 0, 6);
      if (f(t.linie) || lb != null) css += T + ' th,' + T + ' td{' + (f(t.linie) ? 'border-color:' + f(t.linie) + ';' : '') + (lb != null ? 'border-width:' + lb + 'pt;' : '') + '}\n';
      if (t.nurWaagrecht === true) css += T + ' th,' + T + ' td{border-left-style:none;border-right-style:none}\n';
    }
    if (li) {
      if (f(li.farbe)) css += W + ' p.lw-b[data-liste]::before{color:' + f(li.farbe) + '}\n';
      if (li.nummerFett === true) css += W + ' p.lw-b[data-liste="nummer"]::before{font-weight:700}\n';
    }
    if (kf) {
      var K = W + ' .lw-kopfzeile,' + W + ' .lw-fusszeile', g = zahlIn(kf.groesse, 5, 14);
      if (g || f(kf.farbe)) css += K + '{' + (g ? 'font-size:' + g + 'pt;' : '') + (f(kf.farbe) ? 'color:' + f(kf.farbe) + ';' : '') + '}\n';
      var l = kf.linie && typeof kf.linie === 'object' ? kf.linie : null, lbr = l ? zahlIn(l.breite, 0, 6) : 0;
      if (l && lbr && f(l.farbe)) {
        if (l.wo === 'unten') css += W + ' .lw-kopfzeile{border-bottom:' + lbr + 'pt solid ' + f(l.farbe) + ';padding-bottom:1mm}\n';
        else css += W + ' .lw-fusszeile{border-top:' + lbr + 'pt solid ' + f(l.farbe) + ';padding-top:1mm;align-items:flex-start}\n';
      }
      var sz = kf.seitenzahl && typeof kf.seitenzahl === 'object' ? kf.seitenzahl : null;
      if (sz) css += W + ' .lw-kf-nr{display:inline-block;min-width:4mm;padding:0 1.2mm;text-align:center;line-height:1.6;' + (f(sz.kasten) ? 'background:' + f(sz.kasten) + ';' : '') +
        (f(sz.text) ? 'color:' + f(sz.text) + ';' : '') + (sz.fett === true ? 'font-weight:700;' : '') + '}\n';
    }
    if (ka) {
      Object.keys(ka).forEach(function (art) {
        var k = ka[art]; if (!k || typeof k !== 'object') return;
        var sel = art === '*' ? W + ' .lw-kasten' : W + ' .lw-kasten[data-art="' + String(art).replace(/[^a-zA-Z0-9_-]/g, '') + '"]', c = '';
        if (f(k.rand)) c += '--k-rand:' + f(k.rand) + ';';
        if (f(k.flaeche)) c += '--k-grund:' + f(k.flaeche) + ';background:' + f(k.flaeche) + ';';
        if (f(k.titel)) c += '--k-kopf:' + f(k.titel) + ';';
        if (f(k.text)) c += 'color:' + f(k.text) + ';';
        var rb = zahlIn(k.randBreite, 0, 8); rb = rb == null ? 1 : rb;
        if (k.randStil === 'links') c += 'border-style:solid;border-width:0 0 0 ' + rb + 'pt;border-radius:0;';
        else if (k.randStil === 'gestrichelt') c += 'border-style:dashed;border-width:' + rb + 'pt;';
        else if (k.randStil === 'voll') c += 'border-style:solid;border-width:' + rb + 'pt;';
        else if (k.randStil === 'keiner') c += 'border:0;';
        if (c) css += sel + '{' + c + '}\n';
        if (f(k.text)) css += sel + ' .lw-kasten-text,' + sel + ' .lw-kasten-eintrag-text{color:' + f(k.text) + '}\n';
      });
    }
    /* Folien: Titel- und Textfarbe je Layout (doc.stil.folie.layouts[id].titelFarbe / .textFarbe, Bitte von Paket «daten»).
       Wirkt auf die Platzhalter (Rolle titel bzw. inhalt) der Folien mit diesem Layout; Master- und Layout-Elemente bleiben. */
    var fo = doc && doc.art === 'praesentation' ? LW.stil(doc, 'folie') : null;
    if (fo && fo.layouts && typeof fo.layouts === 'object') {
      Object.keys(fo.layouts).forEach(function (lid) {
        var l = fo.layouts[lid]; if (!l || typeof l !== 'object') return;
        var L = W + '[data-layout="' + String(lid).replace(/[^a-zA-Z0-9_-]/g, '') + '"]';
        if (f(l.titelFarbe)) css += L + ' .lw-rahmen[data-rolle="titel"]:not(.lw-master) .lw-b{color:' + f(l.titelFarbe) + '}\n';
        if (f(l.textFarbe)) css += L + ' .lw-rahmen[data-rolle="inhalt"]:not(.lw-master) .lw-b{color:' + f(l.textFarbe) + '}\n';
      });
    }
    return css;
  }
  /* K-10d Grundlinienraster (näherungsweise, ohne Schriftmetriken): Eine Absatzvorlage mit anGrundlinie: true rundet Zeilenhöhe (nach oben) sowie Abstand davor
     und danach (auf das nächste Vielfache) auf den Rasterabstand des Dokuments (doc.grundlinie.abstand in pt, Vorgabe 12). So beginnt jede Zeile solcher Absätze auf einer
     Rasterlinie (gemessen ab Oberkante des Rahmens), auch in Nachbarspalten und -rahmen. Das ist keine echte Grundlinienausrichtung wie in InDesign: Linien, Fläche und
     direkte Zeilenhöhe am Absatz sowie andere Blöcke (Tabellen, Bilder) im Rahmen verschieben das Raster. Ohne das Feld: kein CSS, das Dokument bleibt, wie es ist.
     Beides sind freiwillige Felder; ältere Programme ignorieren sie (LW.braucheV3 bleibt unberührt). */
  var GRUND_VORGABE = 12, GRUND_MIN = 4, GRUND_MAX = 48;
  LW.grundlinieAbstand = function (doc) {
    var a = doc && doc.grundlinie && typeof doc.grundlinie === 'object' ? +doc.grundlinie.abstand : NaN;
    return a >= GRUND_MIN && a <= GRUND_MAX ? a : GRUND_VORGABE;
  };
  LW.GRUNDLINIE = { vorgabe: GRUND_VORGABE, min: GRUND_MIN, max: GRUND_MAX };
  function grundlinieCss(doc, v) {
    if (!v || v.anGrundlinie !== true) return '';
    var g = LW.grundlinieAbstand(doc), n = Math.max(1, Math.ceil(((+v.groesse || 11) * (+v.zeilenhoehe || 1.4)) / g - 1e-9));
    function vielfaches(pt) { return Math.round((+pt || 0) / g) * g; }
    return 'line-height:' + fsPt(LW.rund(n * g)) + ';margin-top:' + fsPt(LW.rund(vielfaches(v.davor))) + ';margin-bottom:' + fsPt(LW.rund(vielfaches(v.danach))) + ';';
  }
  LW.grundlinieCss = grundlinieCss;   // für Tests
  LW.vorlagenCss = function (doc, wurzel) {
    var css = '', W = wurzel || '.lw-seite';
    Object.keys(doc.vorlagen).forEach(function (id) {
      var v = doc.vorlagen[id];
      if (!v || typeof v !== 'object') return;
      if (v.art === 'zeichen') return;   /* K-05c: Zeichenvorlagen als [data-zv] am Ende (LW.zeichenvorlagenCss) */
      if (LW.vorlageWerte) v = LW.vorlageWerte(doc, id) || v;   /* K-05a: «basiert auf» aufgelöst (06c-kaskade.js) */
      var farbe = /^#[0-9a-fA-F]{3,8}$/.test(v.farbe) ? v.farbe : (LW.farbe(doc, v.farbe, null) || '#2C100E');
      css += W + ' [data-vorlage="' + id.replace(/[^a-zA-Z0-9_-]/g, '') + '"]{' +
        'font-family:' + schriftCss(v.schrift) + ';' +
        'font-size:' + fsPt(+v.groesse || 11) + ';font-weight:' + (v.fett ? 700 : 400) + ';font-style:' + (v.kursiv ? 'italic' : 'normal') + ';' +
        'color:' + farbe + ';line-height:' + (+v.zeilenhoehe || 1.4) + ';' +
        'margin-top:' + fsPt(+v.davor || 0) + ';margin-bottom:' + fsPt(+v.danach || 0) + vorlageZusatzCss(doc, v).replace(/;$/, '').replace(/^(.)/, ';$1') + (v.anGrundlinie === true ? ';' + grundlinieCss(doc, v).replace(/;$/, '') : '') + '}\n';
    });
    /* Runde 4: Tabellen, Kästen sowie Kopf- und Fusszeile tragen die Schrift der Formatvorlage «standard» (wie Word und PowerPoint);
       ohne diese Regel erben sie die Schrift der Oberfläche (Inter, var(--schrift)) von .lw-seite. */
    if (doc.vorlagen.standard && typeof doc.vorlagen.standard === 'object' && doc.vorlagen.standard.schrift) {
      css += W + ' table.lw-tabelle,' + W + ' .lw-kasten,' + W + ' .lw-kopfzeile,' + W + ' .lw-fusszeile{font-family:' + schriftCss(((LW.vorlageWerte && LW.vorlageWerte(doc, 'standard')) || doc.vorlagen.standard).schrift) + '}\n';
    }
    if (LW.zeichenvorlagenCss) css += LW.zeichenvorlagenCss(doc, W);   /* K-05c */
    if (LW.hatNummern(doc)) css += W + ' p.lw-b[data-unr]:not([data-liste])::before{content:attr(data-unr) "\\2002"}\n';
    css += W + ' [data-aus="mitte"]{text-align:center}' + W + ' [data-aus="rechts"]{text-align:right}' + W + ' [data-aus="block"]{text-align:justify}\n';
    if (Object.keys(doc.vorlagen).some(function (k) { return doc.vorlagen[k] && AUSRICHTUNG_CSS[doc.vorlagen[k].ausrichtung]; })) css += W + ' [data-aus="links"]{text-align:left}\n';
    css += W + ' p.lw-b[data-liste]::before{content:attr(data-nr) !important;counter-increment:none !important}\n';
    if (LW.nummerierungCss) css += LW.nummerierungCss(doc, W);   /* Runde 7, M2-B (NF-01): Einzug und hängender Einzug je Ebene; nur mit doc.nummerierungen */
    css += W + ' p.lw-b:first-child{margin-top:0}\n';
    if (LW.stil(doc)) css += stilCss(doc, W);
    return css;
  };
  LW.vorlageZusatzCss = vorlageZusatzCss;   // für Tests und die Vorschau im Dialog «Formatvorlagen»
})();
