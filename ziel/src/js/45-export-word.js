/* == 45-export-word.js: «Als Word-Datei speichern» (export.docx). Besitzer: Paket Word speichern ==
   Schnittstelle: LW.docxExport.erzeuge(doc) -> Promise<Blob>. Die Meldungen des letzten Laufs stehen in LW.docxExport.meldungen
   (Liste von Sätzen: fehlende Bilder, nicht übernommene Blöcke).
   Etappe 3 (Dossier): Kopf- und Fusszeile als echte Word-Kopf-/Fusszeile (Seitenzahl als Feld), echte Word-Fussnoten,
   Textmarken an Überschriften, Abbildungen und Verweiszielen, Querverweise und Sprünge als interne Links,
   Inhaltsverzeichnis als echtes Word-Feld mit vorbelegten Einträgen, Bildbeschriftung mit SEQ-Feld.
   erzeuge(doc) exportiert, was man ihm gibt; der Befehl filtert vorher die gewählte Fassung (LW.fassung.fuerExport).
   Etappe 6 (Überarbeiten): doc.kommentare als echte Word-Kommentare (Bereich im Text, Antworten als Faden, «erledigt»),
   doc.schutz als Dokumentschutz von Word (ohne Kennwort). Zahlen des letzten Laufs: LW.docxExport.ueberarbeiten. */
(function () {
  'use strict';
  var LW = window.LW;
  LW.docxExport = LW.docxExport || {};
  LW.docxExport.meldungen = [];

  /* X-01a: LW.docxExport.alt = true nimmt den bisherigen Weg (jede Seite des Werkzeugs ein fester Behälter, keine Absatzregeln). */
  function alt() { return LW.docxExport.alt === true; }

  /* Schriftart in der Datei: bewusst «Arial». Sie ist auf jedem Rechner mit Word vorhanden;
     «Inter» (Schrift der Seite) wäre dort nicht installiert und würde ersetzt (gleich wie im PowerPoint-Export). */
  var SCHRIFT = 'Arial';
  function schrift(name) { return (!name || /^inter$/i.test(String(name).trim())) ? SCHRIFT : String(name); }

  /* docx 9.16.0, liegt bei der Seite (kein Netz nötig); geladen wird erst beim Export. */
  var BIB = 'lib/docx.iife.js';

  var MARKER = { gelb: { h: 'yellow' }, gruen: { h: 'green' }, blau: { h: 'cyan' }, rosa: { f: 'F8BBD0' }, orange: { f: 'FFCC80' } };
  var TAB = { groesse: 10, zeilenhoehe: 1.35, farbe: '2C100E', rand: '8C6542', kopfFlaeche: 'EFE6D8' };
  var LINK_FARBE = '0563C1';

  /* Tabellenfarben: mit Design (doc.farben) aus den Rollen Text, Linie, Fläche; ohne Design fest wie auf der Seite */
  function tabFarben(doc) {
    if (!doc || !doc.farben) return { farbe: TAB.farbe, rand: TAB.rand, kopfFlaeche: TAB.kopfFlaeche };
    return { farbe: hexOhne(LW.farbe(doc, '@text', '#' + TAB.farbe), TAB.farbe), rand: hexOhne(LW.farbe(doc, '@linie', '#' + TAB.rand), TAB.rand),
      kopfFlaeche: hexOhne(LW.farbe(doc, '@flaeche', '#' + TAB.kopfFlaeche), TAB.kopfFlaeche) };
  }
  function twipMm(mm) { return Math.round((+mm || 0) * 1440 / 25.4); }
  function hexOhne(f, ersatz) {
    var s = String(f || '').replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    return /^[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : ersatz;
  }
  /* ---------- Runde 3: Stil des Dokuments (doc.stil) und neue Felder der Formatvorlage ----------
     Farbe in Vorlage und Stil: '#RRGGBB', '@rolle' (Farbrolle des Designs) oder '~tonname' (doc.stil.toene). Auflösen mit LW.stilFarbe
     (Paket editor); fehlt sie, hier dieselbe Regel. Ein fester Wert ('#…') geht wie bisher durch hexOhne (gleiches Ergebnis wie vor Runde 3). */
  function stilFarbe(doc, wert, ersatz) {
    if (LW.stilFarbe) { try { return LW.stilFarbe(doc, wert, ersatz); } catch (e) { /* unten selbst */ } }
    if (typeof wert === 'string' && wert.charAt(0) === '~') { var t = (doc && doc.stil && doc.stil.toene) || {}; wert = t[wert.slice(1)]; }
    return LW.farbe ? LW.farbe(doc, wert, ersatz) : ersatz;
  }
  function farbHex(doc, wert, ersatz) {
    if (wert == null || wert === '') return ersatz;
    if (typeof wert === 'string' && /^[@~]/.test(wert)) { var f = stilFarbe(doc, wert, null); return f ? hexOhne(f, ersatz) : ersatz; }
    return hexOhne(wert, ersatz);
  }
  /* Teil von doc.stil (tabelle, liste, kopfFuss, kaesten) oder null: dann gilt alles wie bisher */
  function stilTeil(doc, teil) {
    var s = doc && doc.stil;
    return s && typeof s === 'object' && s[teil] && typeof s[teil] === 'object' ? s[teil] : null;
  }
  function zahl(w) { var n = +w; return typeof w !== 'boolean' && w !== null && w !== '' && isFinite(n) ? n : null; }
  function grenzen(n, a, b) { return Math.max(a, Math.min(b, n)); }
  /* Runde 7 (EX-NF03): Rahmen mit Objektformat (rahmen.objektformat) bekommen die Werte des Formats, wie im Editor (LW.rahmenMitFormat, 06c-kaskade.js).
     Eine Kopie des Dokuments nur dort, wo es etwas zu tun gibt; ohne Formate oder ohne Rahmen mit Format kommt dasselbe Dokument zurück (Ausgabe unverändert). */
  function formateAufloesen(doc) {
    if (!doc || !LW.rahmenMitFormat || !doc.objektformate || typeof doc.objektformate !== 'object' || !Object.keys(doc.objektformate).length) return doc;
    var hat = false;
    function ma(l) { return (l || []).map(function (r) { if (r && r.objektformat) { hat = true; return LW.rahmenMitFormat(doc, r); } return r; }); }
    var c = Object.assign({}, doc);
    c.seiten = (doc.seiten || []).map(function (s) { if (!s || !s.rahmen) return s; var k = Object.assign({}, s); k.rahmen = ma(s.rahmen); return k; });
    if (doc.master && Array.isArray(doc.master.elemente)) c.master = Object.assign({}, doc.master, { elemente: ma(doc.master.elemente) });
    return hat ? c : doc;
  }
  /* Linie aus dem Vertrag ({ breite pt, farbe, abstand pt, stil }) -> Rahmen eines Absatzes in Word (Breite in Achtelpunkt, Abstand in pt) */
  function wordLinie(D, doc, l, innen) {
    if (!l || typeof l !== 'object') return null;
    var b = zahl(l.breite); if (b === null) b = 0.5;
    if (b <= 0) return null;
    var ab = zahl(l.abstand); if (ab === null) ab = zahl(innen) || 0;
    return { style: l.stil === 'gestrichelt' ? D.BorderStyle.DASHED : D.BorderStyle.SINGLE, size: grenzen(Math.round(b * 8), 2, 96),
      color: farbHex(doc, l.farbe, '2C100E'), space: grenzen(Math.round(ab), 0, 31) };
  }

  function dateiName(titel, zusatz) { return LW.dateiname((String(titel || '').trim() || 'Ohne Titel') + (zusatz ? ' (' + zusatz + ')' : '') + '.docx'); }

  /* Textmarke für einen Block: gültig für Word (Buchstabe am Anfang, nur Buchstaben, Ziffern, _; höchstens 40 Zeichen) */
  function marke(blockId) { return ('lw_' + String(blockId || '').replace(/[^A-Za-z0-9_]/g, '_')).slice(0, 40); }
  function datumHeute() { var d = new Date(); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); }

  /* Formatvorlagen-ID in Word: nur Buchstaben und Ziffern */
  function styleId(id) { return 'LW' + String(id).replace(/[^a-zA-Z0-9]/g, ''); }

  /* ---------- Inline-HTML in Stücke (in einem toten Dokument zerlegt) ----------
     Stück: { text, st } | { br } | { fn: fnId } | { xe: begriff }. st.link: äussere Adresse, st.anker: Textmarke (interner Link). */
  function zerlege(html, ctx) {
    var t = document.createElement('template');
    t.innerHTML = LW.saeubern(html || '');
    var aus = [];
    function geh(knoten, st) {
      Array.prototype.forEach.call(knoten.childNodes, function (k) {
        if (k.nodeType === 3) {
          var tx = k.nodeValue.replace(/[\r\n]+/g, ' ');
          if (tx) aus.push({ text: tx, st: st });
          return;
        }
        if (k.nodeType !== 1) return;
        var tag = k.nodeName.toLowerCase(), n = Object.assign({}, st);
        if (tag === 'br') { aus.push({ br: true }); return; }
        if (tag === 'b' || tag === 'strong') { n.fett = true; if (n.zv) n.fettIn = true; }   // fettIn: innerhalb einer Zeichenvorlage (X-01a Teil 2)
        else if (tag === 'i' || tag === 'em') { n.kursiv = true; if (n.zv) n.kursivIn = true; }
        else if (tag === 'u') n.unter = true;
        else if (tag === 's' || tag === 'strike' || tag === 'del') n.streich = true;
        else if (tag === 'sup') { n.hoch = true; n.tief = false; }
        else if (tag === 'sub') { n.tief = true; n.hoch = false; }
        else if (tag === 'mark') n.marker = MARKER[k.getAttribute('data-farbe')] || MARKER.gelb;
        else if (tag === 'a') {
          var href = k.getAttribute('href') || '';
          if (/^(https?:|mailto:)/i.test(href)) { n.link = href; n.anker = null; }
          else if (href.charAt(0) === '#' && ctx && ctx.hatZiel(href.slice(1))) { n.anker = marke(href.slice(1)); n.link = null; n.sprung = true; }
        } else if (tag === 'span') {
          if (k.hasAttribute('data-lw-fn')) { aus.push({ fn: k.getAttribute('data-lw-fn'), st: st }); return; }
          var ref = k.getAttribute('data-lw-ref');
          if (ref && ctx && ctx.hatZiel(ref) && !n.link) n.anker = marke(ref);
          if (k.hasAttribute('data-zv')) { n.zv = k.getAttribute('data-zv'); n.fettIn = false; n.kursivIn = false; }   // Zeichenvorlage (K-05c); eine Stelle trägt höchstens eine
          var tf = hexOhne(k.getAttribute('data-tf'), null);
          if (tf) n.farbe = tf;
          if (k.hasAttribute('data-fmt') && k.style) {   // direkte Formatierung (Modul direktformat): Schrift, Grösse, Farbe des Laufs
            var ff = String(k.style.fontFamily || '').split(',')[0].replace(/^\s*["']|["']\s*$/g, '').trim();
            if (ff) n.schrift = ff;
            if (parseFloat(k.style.fontSize) > 0) n.groesse = parseFloat(k.style.fontSize);
            var fc = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(k.style.color || '');
            if (fc) n.farbe = [fc[1], fc[2], fc[3]].map(function (z) { return ('0' + (+z).toString(16)).slice(-2); }).join('').toUpperCase();
          }
          // Marke eines Kommentars: ändert nichts am Text und am Aussehen, merkt nur den Bereich (mehrere Kommentare dürfen sich überlagern)
          var kid = k.getAttribute('data-lw-kommentar');
          if (kid) n.kom = (st.kom || []).concat([kid]);
          if (k.hasAttribute('data-lw-ix')) {
            geh(k, n);
            var begriff = (k.getAttribute('data-lw-ix') || k.textContent || '').replace(/["\\]/g, '').replace(/\s+/g, ' ').trim();
            if (begriff) aus.push({ xe: begriff });
            return;
          }
        }
        geh(k, n);
      });
    }
    geh(t.content, {});
    return aus;
  }

  /* Stücke -> docx-Kinder (TextRun, ExternalHyperlink, InternalHyperlink, FootnoteReferenceRun, XE-Feld).
     basis: Zusatzeigenschaften jedes Laufs (z. B. fett in der Kopfzeile). ctx.inNote: im Fussnotentext (keine Fussnoten, keine XE). */
  function laeufe(D, html, basis, ctx, vorl) {
    var kinder = [], gruppe = null, gruppeZiel = null;
    function schliesse() { gruppe = null; gruppeZiel = null; }
    var stuecke = zerlege(html, ctx);
    // Kommentare: Bereich vom ersten bis zum letzten markierten Stück dieser Stelle (über Formatwechsel hinweg)
    var kom = ctx && !ctx.inNote ? ctx.kom : null, kAuf = {}, kZu = {};
    if (kom) {
      var erst = {}, letzt = {};
      stuecke.forEach(function (s, i) { ((s.st && s.st.kom) || []).forEach(function (id) { if (erst[id] == null) erst[id] = i; letzt[id] = i; }); });
      Object.keys(erst).forEach(function (id) {
        (kAuf[erst[id]] = kAuf[erst[id]] || []).push(id);
        (kZu[letzt[id]] = kZu[letzt[id]] || []).push(id);
      });
    }
    stuecke.forEach(function (s, i) {
      if (kAuf[i]) kAuf[i].forEach(function (id) { var a = kom.beginne(D, id); if (a.length) { schliesse(); Array.prototype.push.apply(kinder, a); } });
      stueck(s);
      if (kZu[i]) kZu[i].forEach(function (id) { var z = kom.beende(D, id, ctx.kOrt); if (z.length) { schliesse(); Array.prototype.push.apply(kinder, z); } });
    });
    function stueck(s) {
      if (s.br) { kinder.push(new D.TextRun({ break: 1 })); schliesse(); return; }
      if (s.fn) {
        schliesse();
        if (ctx && !ctx.inNote && ctx.fussnote) { var nr = ctx.fussnote(D, s.fn); if (nr) kinder.push(new D.FootnoteReferenceRun(nr)); }
        return;
      }
      if (s.xe) {
        if (ctx && !ctx.inNote) { schliesse(); kinder.push(new D.SimpleField('XE "' + s.xe + '"')); }
        return;
      }
      var st = s.st, o = Object.assign({}, basis || {}, { text: s.text });
      if (st.fett) o.bold = true;
      if (st.kursiv) o.italics = true;
      if (st.zv && ctx && ctx.zids && ctx.zids[st.zv]) zeichenLauf(o, st, ctx, basis, vorl);
      if (st.unter) o.underline = {};
      if (st.streich) o.strike = true;
      if (st.hoch) o.superScript = true;
      if (st.tief) o.subScript = true;
      if (st.farbe) o.color = st.farbe;
      if (st.schrift) o.font = schrift(st.schrift);
      if (st.groesse) o.size = Math.round(st.groesse * 2);   // halbe Punkt
      if (st.marker) { if (st.marker.h) o.highlight = st.marker.h; else o.shading = { type: D.ShadingType.CLEAR, color: 'auto', fill: st.marker.f }; }
      var ziel = st.link ? 'l:' + st.link : st.anker ? 'a:' + st.anker : null;
      if (st.link || st.sprung) { o.color = LINK_FARBE; o.underline = {}; }   // Links und Sprünge sehen aus wie Links; Querverweise wie Text
      var lauf = new D.TextRun(o);
      if (ziel) {
        if (gruppe && gruppeZiel === ziel) gruppe.push(lauf);
        else {
          gruppe = [lauf]; gruppeZiel = ziel;
          kinder.push(st.link ? new D.ExternalHyperlink({ link: st.link, children: gruppe }) : new D.InternalHyperlink({ anchor: st.anker, children: gruppe }));
        }
      } else { kinder.push(lauf); schliesse(); }
    }
    return kinder;
  }
  /* X-01a Teil 2: Lauf in einer Zeichenvorlage. rStyle = Zeichenstil. Fett und kursiv sind in Word «umschaltende» Eigenschaften:
     direkt am Lauf gewinnt, sonst XOR aus Absatzstil und Zeichenstil. Das Werkzeug (LW.zeichenvorlagenCss) zeigt: setzt die Zeichenvorlage fett (kursiv)
     ausdrücklich, gilt ihr Wert, ausser der Absatz ist schon fett (kursiv) und sie auch: dann normal. Weicht Word davon ab, steht der Wert des Werkzeugs direkt am Lauf. */
  function zeichenLauf(o, st, ctx, basis, vorl) {
    o.style = ctx.zids[st.zv];
    var zw = (ctx.zwerte && ctx.zwerte[st.zv]) || {};
    var pw = vorl && ctx.doc && LW.vorlageWerte ? LW.vorlageWerte(ctx.doc, vorl) : null;
    [['fett', 'bold', 'fettIn'], ['kursiv', 'italics', 'kursivIn']].forEach(function (f) {
      if (basis && basis[f[1]] !== undefined) return;                       // direkt vorgegeben (z. B. Tabellenkopf): gewinnt in beiden
      if (typeof zw[f[0]] !== 'boolean') return;                           // Zeichenvorlage schweigt: Absatz und Direktes gelten in beiden gleich
      var absatz = !!(pw && pw[f[0]] === true), direkt = !!st[f[0]];
      var werkzeug = st[f[2]] ? true : (zw[f[0]] ? !absatz : false);          // was der Editor zeigt (direkt innerhalb der Zeichenvorlage: gewinnt; sonst ihre Regel)
      var word = direkt ? true : (absatz !== zw[f[0]]);                     // was Word aus den Stilen macht
      if (werkzeug !== word) o[f[1]] = werkzeug;
    });
  }
  /* Kinder eines Absatzes in eine Textmarke legen, wenn der Block ein Ziel ist */
  function mitMarke(D, ctx, blockId, kinder) {
    if (!ctx.marken[blockId] || ctx.gesetzt[blockId]) return kinder;
    ctx.gesetzt[blockId] = true;
    return [new D.Bookmark({ id: marke(blockId), children: kinder })];
  }

  /* ---------- Etappe 6: Kommentare ----------
     Modell: doc.kommentare = [{ id, autor, zeit, text, erledigt, antworten: [{ id, autor, zeit, text }], anker }], Marke im Text
     span[data-lw-kommentar="ID"]. In Word: je Kommentar und je Antwort ein eigener w:comment (Antworten hängen über
     commentsExtended.xml am Kommentar, dort steht auch «erledigt»). Der Bereich (commentRangeStart/End) reicht vom ersten bis zum
     letzten markierten Stück, auch über mehrere Absätze oder Zellen desselben Rahmens. Jeder Kommentar steht genau einmal in der Datei. */
  function kuerzel(name) {
    var w = String(name || '').trim().split(/\s+/).filter(Boolean);
    return (w.map(function (x) { return x.charAt(0); }).join('').slice(0, 3) || 'LW').toUpperCase();
  }
  function kDatum(zeit) { var d = new Date(zeit); return isNaN(d.getTime()) ? new Date() : d; }
  function kAbsaetze(D, text, vor) {
    var zeilen = String(text == null ? '' : text).replace(/\r/g, '').split('\n');
    var ps = zeilen.map(function (z) { return new D.Paragraph({ children: [new D.TextRun({ text: z })] }); });
    if (vor) ps.unshift(new D.Paragraph({ children: [new D.TextRun({ text: vor, italics: true })] }));
    return ps;
  }
  function kommentarWerk(doc) {
    var liste = (Array.isArray(doc.kommentare) ? doc.kommentare : []).filter(function (k) { return k && k.id != null; });
    var K = { nach: {}, nummern: {}, offen: {}, fertig: {}, letzter: {}, eintraege: [], n: 0,
      zahl: { kommentare: 0, antworten: 0, erledigt: 0, amText: 0, amObjekt: 0, ohneStelle: 0 } };
    liste.forEach(function (k) { if (!K.nach[k.id]) K.nach[k.id] = k; });
    K.da = liste.length > 0;
    // Vor jedem Rahmen: an welcher Stelle (Absatz oder Zelle) steht die letzte Marke eines Kommentars?
    K.plane = function (bloecke) {
      K.letzter = {};
      function merke(html, ort) {
        if (!html || html.indexOf('data-lw-kommentar') < 0) return;
        var re = /data-lw-kommentar="([^"]+)"/g, t;
        while ((t = re.exec(html))) K.letzter[t[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')] = ort;
      }
      (bloecke || []).forEach(function (b) {
        if (!b || typeof b !== 'object') return;
        if (b.typ === 'absatz') merke(b.html, b.id);
        else if (b.typ === 'tabelle') (b.zeilen || []).forEach(function (z, r) { (z || []).forEach(function (c, ci) { if (c && !c.weg) merke(c.html, b.id + ':' + r + ':' + ci); }); });
      });
    };
    // Nummern in Word vergeben und die Einträge für comments.xml anlegen (einmal je Kommentar)
    function lege(id, vor) {
      var k = K.nach[id], nrn = [K.n++], erledigt = !!k.erledigt;
      K.eintraege.push({ id: nrn[0], author: String(k.autor || 'Unbekannt'), initials: kuerzel(k.autor), date: kDatum(k.zeit),
        children: kAbsaetze(window.docx, k.text, vor), parentId: null, resolved: erledigt });
      K.zahl.kommentare += 1; if (erledigt) K.zahl.erledigt += 1;
      (Array.isArray(k.antworten) ? k.antworten : []).forEach(function (a) {
        if (!a) return;
        var nr = K.n++; nrn.push(nr);
        K.eintraege.push({ id: nr, author: String(a.autor || 'Unbekannt'), initials: kuerzel(a.autor), date: kDatum(a.zeit),
          children: kAbsaetze(window.docx, a.text), parentId: nrn[0], resolved: erledigt });
        K.zahl.antworten += 1;
      });
      K.nummern[id] = nrn;
      return nrn;
    }
    function anfang(D, nrn) { return nrn.map(function (n) { return new D.CommentRangeStart(n); }); }
    function schluss(D, nrn) {
      var a = [];
      nrn.forEach(function (n) { a.push(new D.CommentRangeEnd(n)); });
      nrn.forEach(function (n) { a.push(new D.TextRun({ children: [new D.CommentReference(n)] })); });
      return a;
    }
    K.beginne = function (D, id) {
      if (!K.nach[id] || K.fertig[id] || K.offen[id]) return [];
      K.offen[id] = lege(id); K.zahl.amText += 1;
      return anfang(D, K.offen[id]);
    };
    K.beende = function (D, id, ort) {
      if (!K.offen[id] || (K.letzter[id] != null && K.letzter[id] !== ort)) return [];
      var nrn = K.offen[id]; delete K.offen[id]; K.fertig[id] = true;
      return schluss(D, nrn);
    };
    // Am Ende eines Rahmens: Bereiche, die noch offen sind (ein Block liess sich nicht übertragen), hier schliessen
    K.schliesseOffene = function (D) {
      var a = [];
      Object.keys(K.offen).forEach(function (id) { var nrn = K.offen[id]; delete K.offen[id]; K.fertig[id] = true; Array.prototype.push.apply(a, schluss(D, nrn)); });
      return a;
    };
    // Kommentar an einem Objekt: um dessen Lauf herum; ohne Lauf (kinder leer) als Punkt an dieser Stelle
    K.um = function (D, id, kinder, vor) {
      if (!K.nach[id] || K.fertig[id] || K.offen[id]) return kinder || [];
      var nrn = lege(id, vor); K.fertig[id] = true;
      return anfang(D, nrn).concat(kinder || [], schluss(D, nrn));
    };
    K.amRahmen = function (rahmenId) {
      return liste.filter(function (k) { return !K.fertig[k.id] && k.anker && k.anker.typ === 'objekt' && k.anker.rahmenId === rahmenId; }).map(function (k) { return k.id; });
    };
    K.rest = function () { return liste.filter(function (k) { return K.nach[k.id] === k && !K.fertig[k.id] && !K.offen[k.id]; }); };
    return K;
  }
  function zitatVon(k) {
    var z = k.anker && typeof k.anker.zitat === 'string' ? k.anker.zitat.replace(/\s+/g, ' ').trim() : '';
    if (z.length > 200) z = z.slice(0, 199) + '…';
    return z ? 'Stelle gelöscht. Markiert war: «' + z + '»' : 'Stelle gelöscht.';
  }
  /* Läufe eines Objekts mit seinen Kommentaren umgeben */
  function mitObjektKommentar(D, ctx, r, laeufeListe) {
    if (!ctx.kom || !r) return laeufeListe;
    ctx.kom.amRahmen(r.id).forEach(function (id) { laeufeListe = ctx.kom.um(D, id, laeufeListe); ctx.kom.zahl.amObjekt += 1; });
    return laeufeListe;
  }
  function winzig(D, ctx, kinder) { return new D.Paragraph({ style: ctx.ids.standard, spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' }, children: kinder }); }

  /* ---------- Formatvorlagen ---------- */
  /* D (docx) und doc nur für die neuen Felder (Runde 3); ohne sie ist das Ergebnis genau wie bisher. */
  function vorlageEigenschaften(v, D, doc) {
    var g = +v.groesse || 11, zh = +v.zeilenhoehe || 1.4;
    var e = {
      run: { font: schrift(v.schrift), size: Math.round(g * 2), bold: !!v.fett, italics: !!v.kursiv, color: farbHex(doc, v.farbe, '2C100E'), language: { value: 'de-CH' } },
      paragraph: { spacing: { before: Math.round((+v.davor || 0) * 20), after: Math.round((+v.danach || 0) * 20), line: Math.round(zh * 240), lineRule: 'auto' } }
    };
    if (D) neueFelder(D, doc, v, e);
    return e;
  }
  /* Neue Felder der Formatvorlage (Vertrag 1) -> Eigenschaften der Word-Formatvorlage */
  function neueFelder(D, doc, v, e) {
    var p = e.paragraph, r = e.run;
    var al = ausrichtung(D, v.ausrichtung); if (al) p.alignment = al;
    // Absatzrahmen und Schattierung. «innen» ist der Abstand zwischen Text und Linie bzw. Rand der Fläche.
    var innen = zahl(v.innen), fl = v.flaeche ? farbHex(doc, v.flaeche, null) : null, rand = {};
    [['linieOben', 'top'], ['linieUnten', 'bottom'], ['linieLinks', 'left']].forEach(function (x) { var l = wordLinie(D, doc, v[x[0]], innen); if (l) rand[x[1]] = l; });
    if (fl) {
      p.shading = { type: D.ShadingType.CLEAR, color: 'auto', fill: fl };
      // Innenabstand um die Fläche: Word kennt ihn nur als Abstand eines Absatzrahmens. Darum unsichtbare Linien in der Farbe der Fläche.
      if (innen > 0) ['top', 'bottom', 'left', 'right'].forEach(function (s) { if (!rand[s]) rand[s] = { style: D.BorderStyle.SINGLE, size: 2, color: fl, space: grenzen(Math.round(innen), 0, 31) }; });
    }
    if (Object.keys(rand).length) p.border = rand;
    // Einzüge (mm): links, rechts, erste Zeile (negativ = hängend)
    var el = zahl(v.einzugLinks), er = zahl(v.einzugRechts), ee = zahl(v.einzugErste), ind = {};
    if (el) ind.left = twipMm(el);
    if (er) ind.right = twipMm(er);
    if (ee > 0) ind.firstLine = twipMm(ee); else if (ee < 0) ind.hanging = twipMm(-ee);
    if (Object.keys(ind).length) p.indent = ind;
    // Zeichen: Grossbuchstaben, Kapitälchen, Laufweite (pt -> Zwanzigstelpunkt), Unterstreichung
    if (v.versal === 'gross') r.allCaps = true; else if (v.versal === 'kapitaelchen') r.smallCaps = true;
    var lw = zahl(v.laufweite); if (lw) r.characterSpacing = Math.round(lw * 20);
    if (v.unterstrichen === true) r.underline = {};
  }
  /* Überschriften-Nummerierung (Feld «nummer»: '1' | '1.1' | '1.1.1'): eine gemeinsame Word-Liste, Ebene aus der Tiefe der Angabe */
  var NUMMER_EBENE = { '1': 0, '1.1': 1, '1.1.1': 2 };
  function nummerListe(D, doc) {
    var lv = [0, 1, 2].map(function (e) {
      return { level: e, format: D.LevelFormat.DECIMAL, text: ['%1', '%1.%2', '%1.%2.%3'][e], alignment: D.AlignmentType.LEFT, suffix: D.LevelSuffix ? D.LevelSuffix.SPACE : undefined,
        style: { paragraph: { indent: { left: 0, hanging: 0 } } } };
    });
    // Einzug der Überschrift (hängend) gilt auch für die Nummer: dann Tabulator statt Leerzeichen nach der Nummer
    Object.keys(doc.vorlagen || {}).forEach(function (id) {
      var v = doc.vorlagen[id], n = NUMMER_EBENE[v && v.nummer];
      if (n == null) return;
      var ee = zahl(v.einzugErste), el = zahl(v.einzugLinks) || 0;
      if (ee < 0) { lv[n].style.paragraph.indent = { left: twipMm(el), hanging: twipMm(-ee) }; lv[n].suffix = D.LevelSuffix ? D.LevelSuffix.TAB : undefined; }
    });
    return { reference: 'lw-ueberschrift', levels: lv };
  }
  var FEST = { titel: ['Title', 'Title'], u1: ['Heading1', 'heading 1'], u2: ['Heading2', 'heading 2'], u3: ['Heading3', 'heading 3'] };
  function vorlagenIds(doc) {
    var ids = {};
    Object.keys(doc.vorlagen || {}).forEach(function (id) {
      var v = doc.vorlagen[id], f = FEST[id];
      if (!alt() && (!v || typeof v !== 'object' || v.art === 'zeichen')) return;   // X-01a Teil 2: Zeichenvorlagen sind keine Absatzstile (sie gehen in zeichenStile)
      if (f && (id === 'titel' || (+v.ebene || 0) === +id.charAt(1))) ids[id] = f[0];
      else ids[id] = styleId(id);
    });
    return ids;
  }
  /* ---------- X-01a: Umbruchregeln (LW.umbruch, 10d-fluss.js) ----------
     Vorlage: keepNext (nicht vom nächsten Absatz trennen) und keepLines (Zeilen nicht trennen) gehen in die Formatvorlage.
     Absatz: nur die Abweichung davon, dazu «Seitenumbruch davor» (pageBreakBefore, nie in der Vorlage: false lässt sich dort nicht schreiben).
     «Seitenumbruch davor» übersteuert «nicht trennen» (wie LW.fluss.grenze): steht vor einem Absatz mit Seitenumbruch, wird keepNext dort aufgehoben. */
  function vorlagenRegel(doc, id) {
    var aus = { keepNext: false, keepLines: false };
    if (alt() || !LW.umbruch) return aus;
    var r = LW.umbruch(doc, { vorlage: id });
    aus.keepNext = !!r.keepNext; aus.keepLines = !!r.keepLines;
    return aus;
  }
  function regelAbweichung(ctx, b, naechster, mitUmbruch) {
    var o = {};
    if (alt() || !LW.umbruch || !b) return o;
    var r = LW.umbruch(ctx.doc, b), s = ctx.stilRegel[b.vorlage] || (ctx.stilRegel[b.vorlage] = vorlagenRegel(ctx.doc, b.vorlage));
    var kn = !!r.keepNext && !(naechster && LW.umbruch(ctx.doc, naechster).seiteVorher);
    if (kn !== s.keepNext) o.keepNext = kn;
    if (!!r.keepLines !== s.keepLines) o.keepLines = !!r.keepLines;
    if (mitUmbruch && r.seiteVorher) o.pageBreakBefore = true;
    return o;
  }
  /* Word kennt nur Witwen und Waisen zusammen (2 Zeilen): an, sobald das Werkzeug mindestens eines von beiden auf 2 oder mehr hält (Vorgabe 2/2) */
  function witwenWaisen() {
    var F = LW.fluss;
    if (alt() || !F) return undefined;
    return (F.witwen | 0) >= 2 || (F.waisen | 0) >= 2;
  }

  /* ---------- X-01a Teil 2: Vererbung («Basiert auf», Folgevorlage) und Zeichenvorlagen ---------- */
  function gleichWert(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function einfach(x) { return !!x && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype; }
  /* Basis der Vorlage, wenn sie gilt (es gibt sie, gleiche Art, kein Zyklus); sonst null (= Normal) */
  function elternVon(doc, id) {
    var v = doc.vorlagen && doc.vorlagen[id], b = v && v.basis;
    return b && LW.vorlageBasisMoeglich && LW.vorlageBasisMoeglich(doc, id, b) ? b : null;
  }
  /* Eigenschaften einer Absatzvorlage, vollständig und aufgelöst (wie das Werkzeug sie zeigt) */
  function stilTeile(doc, id, D, numbering) {
    var v = doc.vorlagen[id], vw = (!alt() && LW.vorlageWerte && LW.vorlageWerte(doc, id)) || v;
    var e = vorlageEigenschaften(vw, D, doc), ebene = +vw.ebene || 0;
    var p = Object.assign({}, e.paragraph);
    if (ebene > 0) p.outlineLevel = ebene - 1;
    // X-01a: Umbruchregeln der Vorlage (aufgelöst wie im Werkzeug) stehen in der Formatvorlage; am Absatz nur noch Abweichungen
    var ur = vorlagenRegel(doc, id);
    if (ur.keepNext) p.keepNext = true;
    if (ur.keepLines) p.keepLines = true;
    // Runde 3: gezählte Überschrift (Feld «nummer»)
    if (D && numbering && NUMMER_EBENE[vw.nummer] != null) {
      if (!numbering.ueberschrift) { numbering.ueberschrift = true; numbering.konfig.push(nummerListe(D, doc)); }
      p.numbering = { reference: 'lw-ueberschrift', level: NUMMER_EBENE[vw.nummer] };
    }
    return { run: e.run, paragraph: p };
  }
  /* Nur die Abweichung des Kindes zum Elternstil. Was der Elternstil hat und das Kind nicht (zurückgesetzt), wird ausdrücklich ausgeschaltet. */
  function abweichung(D, kind, eltern, art) {
    var aus = {}, TEILE = { spacing: 1, indent: 1, border: 1 };
    Object.keys(kind).forEach(function (k) {
      if (gleichWert(kind[k], eltern[k])) return;
      if (TEILE[k] && einfach(kind[k]) && einfach(eltern[k])) {
        var t = {};
        Object.keys(kind[k]).forEach(function (s) { if (!gleichWert(kind[k][s], eltern[k][s])) t[s] = kind[k][s]; });
        if (k === 'border') Object.keys(eltern[k]).forEach(function (s) { if (!kind[k][s]) t[s] = { style: D.BorderStyle.NONE, size: 0, color: 'auto', space: 0 }; });
        if (Object.keys(t).length) aus[k] = t;
        return;
      }
      aus[k] = kind[k];
    });
    Object.keys(eltern).forEach(function (k) {
      if (kind[k] !== undefined) return;
      if (k === 'keepNext' || k === 'keepLines' || k === 'allCaps' || k === 'smallCaps') aus[k] = false;
      else if (k === 'characterSpacing') aus[k] = 0;
      else if (k === 'underline') aus[k] = { type: D.UnderlineType.NONE };
      else if (k === 'alignment') aus[k] = D.AlignmentType.LEFT;
      else if (k === 'shading') aus[k] = { type: D.ShadingType.CLEAR, color: 'auto', fill: 'auto' };
      else if (k === 'indent') aus[k] = { left: 0, right: 0, firstLine: 0 };
      else if (k === 'border') { var b = {}; Object.keys(eltern[k]).forEach(function (s) { b[s] = { style: D.BorderStyle.NONE, size: 0, color: 'auto', space: 0 }; }); aus[k] = b; }
    });
    return aus;
  }
  function baueStile(doc, ids, D, numbering) {
    var liste = [], vs = doc.vorlagen || {};
    if (alt()) {   // bisheriger Weg: alles in jedem Stil, basedOn und next «Normal»
      Object.keys(vs).forEach(function (id) {
        var v = vs[id], e = vorlageEigenschaften(v, D, doc), f = FEST[id], ebene = +v.ebene || 0;
        var s = { id: ids[id], name: (f && ids[id] === f[0]) ? f[1] : (v.name || id), basedOn: 'Normal', next: 'Normal', quickFormat: true, run: e.run, paragraph: Object.assign({}, e.paragraph) };
        if (ebene > 0) s.paragraph.outlineLevel = ebene - 1;
        var ur = vorlagenRegel(doc, id);
        if (ur.keepNext) s.paragraph.keepNext = true;
        if (ur.keepLines) s.paragraph.keepLines = true;
        if (D && numbering && NUMMER_EBENE[v.nummer] != null) {
          if (!numbering.ueberschrift) { numbering.ueberschrift = true; numbering.konfig.push(nummerListe(D, doc)); }
          s.paragraph.numbering = { reference: 'lw-ueberschrift', level: NUMMER_EBENE[v.nummer] };
        }
        liste.push(s);
      });
      return liste;
    }
    // Eltern vor Kindern (die Bibliothek schreibt in Listenreihenfolge); Zyklen sind in elternVon schon ausgeschlossen
    var gesehen = {}, reihe = [];
    function besuche(id) {
      if (gesehen[id]) return;
      gesehen[id] = true;
      var el = elternVon(doc, id);
      if (el && ids[el]) besuche(el);
      reihe.push(id);
    }
    Object.keys(vs).forEach(function (id) { if (ids[id]) besuche(id); });
    reihe.forEach(function (id) {
      var v = vs[id], f = FEST[id], el = elternVon(doc, id), t = stilTeile(doc, id, D, numbering), run = t.run, par = t.paragraph;
      if (el && ids[el]) {
        var et = stilTeile(doc, el, D, numbering);
        run = abweichung(D, t.run, et.run, 'run'); par = abweichung(D, t.paragraph, et.paragraph, 'paragraph');
      } else el = null;
      var fo = LW.folgeVorlage ? LW.folgeVorlage(doc, id) : null;
      var s = { id: ids[id], name: (f && ids[id] === f[0]) ? f[1] : (v.name || id), basedOn: el ? ids[el] : 'Normal', next: (fo && ids[fo]) || (LW.folgeVorlage ? ids[id] : 'Normal'), quickFormat: true };
      if (Object.keys(run).length) s.run = run;
      if (Object.keys(par).length) s.paragraph = par;
      liste.push(s);
    });
    return liste;
  }
  /* Zeichenvorlagen (art 'zeichen'): die des Dokuments und die eingebauten, die der Text braucht. Id in Word: 'LWZ' + Id ohne Sonderzeichen.
     Rückgabe { ids: {Werkzeug-Id: Word-Id}, werte: {Werkzeug-Id: aufgelöste Werte}, reihe: [Ids, Eltern vor Kindern], ganz: {vorlagen} }. Alter Weg: leer. */
  function zeichenIds(doc, absatzIds) {
    var aus = { ids: {}, werte: {}, reihe: [], ganz: null };
    if (alt() || !LW.zeichenvorlagen || !LW.vorlageWerte) return aus;
    var zl = LW.zeichenvorlagen(doc), vs = doc.vorlagen || {}, benutzt = {}, m, re = /data-zv=\\"([^"\\]+)\\"/g, txt = JSON.stringify(doc);
    while ((m = re.exec(txt))) benutzt[m[1]] = true;
    var ganz = { vorlagen: zl }, belegt = {};
    Object.keys(absatzIds || {}).forEach(function (k) { belegt[String(absatzIds[k]).toLowerCase()] = true; });
    Object.keys(zl).forEach(function (id) {
      if (!vs[id] && !benutzt[id]) return;          // eingebaute nur, wenn ein Text sie braucht
      var w = 'LWZ' + String(id).replace(/[^a-zA-Z0-9]/g, ''), n = 1, basis = w;
      while (belegt[w.toLowerCase()]) w = basis + (++n);
      belegt[w.toLowerCase()] = true; aus.ids[id] = w; aus.werte[id] = LW.vorlageWerte(ganz, id);
    });
    var gesehen = {};
    function besuche(id) {
      if (gesehen[id]) return;
      gesehen[id] = true;
      var b = zl[id].basis;
      if (b && aus.ids[b] && LW.vorlageBasisMoeglich(ganz, id, b)) besuche(b);
      aus.reihe.push(id);
    }
    Object.keys(aus.ids).forEach(besuche);
    aus.ganz = ganz;
    return aus;
  }
  function zeichenStile(doc, z) {
    return z.reihe.map(function (id) {
      var v = z.ganz.vorlagen[id], b = v.basis, run = {}, f;
      if (v.schrift) run.font = schrift(v.schrift);
      if (+v.groesse) run.size = Math.round(+v.groesse * 2);
      if (typeof v.fett === 'boolean') run.bold = v.fett;
      if (typeof v.kursiv === 'boolean') run.italics = v.kursiv;
      f = v.farbe ? farbHex(doc, v.farbe, null) : null;
      if (f) run.color = f;
      var s = { id: z.ids[id], name: v.name || id, quickFormat: true };
      if (b && z.ids[b] && LW.vorlageBasisMoeglich(z.ganz, id, b)) s.basedOn = z.ids[b];
      if (Object.keys(run).length) s.run = run;
      return s;
    });
  }

  /* ---------- Listen (Nummerierung beginnt bei jeder neuen Liste wieder bei 1, wie LW.listenZeichen am Bildschirm) ---------- */
  var PUNKTE = ['•', '–', '◦', '▪'];
  function nummerWert(z) {
    var m = /^(\d+)/.exec(z || '');
    if (m) return parseInt(m[1], 10);
    var s = String(z || '').replace(/[^a-z]/g, ''), n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 96);
    return n || 1;
  }
  /* stil: doc.stil.liste (Runde 3) mit zeichen (je Ebene), farbe, nummerFett; ohne: wie bisher. doc nur zum Auflösen der Farbe. */
  function listenEbenen(D, art, stil, doc) {
    var arr = [], zeichen = stil && Array.isArray(stil.zeichen) ? stil.zeichen : [];
    var farbe = stil && stil.farbe ? farbHex(doc, stil.farbe, null) : null;
    for (var e = 0; e < 4; e++) {
      var l = { level: e, alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 567 * (e + 1), hanging: 360 } } } };
      if (art === 'punkt') { l.format = D.LevelFormat.BULLET; l.text = (typeof zeichen[e] === 'string' && zeichen[e]) ? zeichen[e] : PUNKTE[e]; }
      else { l.format = e === 1 ? D.LevelFormat.LOWER_LETTER : D.LevelFormat.DECIMAL; l.text = '%' + (e + 1) + (e === 1 ? ')' : '.'); }
      var run = {};
      if (farbe) run.color = farbe;
      if (art !== 'punkt' && stil && stil.nummerFett === true) run.bold = true;
      if (Object.keys(run).length) l.style.run = run;
      arr.push(l);
    }
    return arr;
  }
  /* ---------- Listen mit Definition (Runde 7, M2-E, EX-NF01): je doc.nummerierungen-Eintrag eine abstractNum, Instanzen für Neubeginn ---------- */
  var DEF_FORMAT = { '1.': ['DECIMAL', '.'], '1)': ['DECIMAL', ')'], 'a)': ['LOWER_LETTER', ')'], 'a.': ['LOWER_LETTER', '.'], 'A.': ['UPPER_LETTER', '.'], 'i.': ['LOWER_ROMAN', '.'], 'I.': ['UPPER_ROMAN', '.'] };
  /* Format der Definition -> { fmt: Name in LevelFormat, schluss: '.' | ')' } */
  function defFormat(format) { var f = DEF_FORMAT[format] || DEF_FORMAT['1.']; return { fmt: f[0], schluss: f[1] }; }
  /* Zeichen aus dem Werkzeug ('b)', 'IV.', '12.') -> Zahl nach dem Format der Ebene; null, wenn nicht lesbar */
  function defWert(text, format) {
    var t = String(text || '').replace(/[.)]$/, ''), k = String(format || '1.').charAt(0), n = 0, i;
    if (k === '1') return /^-?\d+$/.test(t) ? parseInt(t, 10) : null;
    if (k === 'a' || k === 'A') {
      if (!/^[a-zA-Z]+$/.test(t)) return null;
      t = t.toLowerCase();
      for (i = 0; i < t.length; i++) n = n * 26 + (t.charCodeAt(i) - 96);
      return n;
    }
    var R = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 }; t = t.toLowerCase();
    if (!/^[ivxlcdm]+$/.test(t)) return null;
    for (i = 0; i < t.length; i++) { var w = R[t.charAt(i)], nx = R[t.charAt(i + 1)]; n += (nx && nx > w) ? -w : w; }
    return n;
  }
  /* Die Ebenen einer Definition als docx-Ebenen (Einzug links = einzug + haengend, hängend = haengend, beides mm -> Twips).
     starts: Anfangswert je Ebene (Vorgabe: start der Definition). */
  function defEbenen(D, d, stil, doc, starts) {
    var farbe = stil && stil.farbe ? farbHex(doc, stil.farbe, null) : null;
    return d.ebenen.map(function (lv, e) {
      var l = { level: e, alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: twipMm(lv.einzug + lv.haengend), hanging: twipMm(lv.haengend) } } } };
      if (lv.art === 'punkt') { l.format = D.LevelFormat.BULLET; l.text = lv.zeichen; }
      else {
        var f = defFormat(lv.format);
        l.format = D.LevelFormat[f.fmt]; l.text = '%' + (e + 1) + f.schluss;
        l.start = starts && starts[e] != null ? starts[e] : lv.start;
      }
      var run = {};
      if (farbe) run.color = farbe;
      if (lv.art !== 'punkt' && stil && stil.nummerFett === true) run.bold = true;
      if (Object.keys(run).length) l.style.run = run;
      return l;
    });
  }
  /* Planung eines Absatzes mit Definition, wie Word zählt: je Definition eine fortlaufende Zählung (Zustand st über das ganze Dokument).
     d: Definition (LW.nummerierung), e: Ebene, neu: «Neu beginnen», soll: Zahl, die das Werkzeug an dieser Stelle zeigt (oder null).
     Neubeginn = neue Instanz (num mit startOverride); stimmt die Zahl danach noch nicht (eine höhere Ebene läuft weiter), eine Variante
     der Definition mit anderem start dieser Ebene. Ergebnis { ref, level, instance, neueRef: { ref, starts } | null } (neueRef: Konfiguration fehlt noch). */
  function defSchritt(st, d, e, neu, soll) {
    var lv = d.ebenen[e], i, neueRef = null, basisRef = 'lw-def-' + d.id, basis = d.ebenen.map(function (x) { return x.start; });
    if (!st.ref) { st.ref = basisRef; st.starts = basis.slice(); st.zaehler = []; st.instanz = 0; st.naechste = {}; st.naechste[basisRef] = 1; st.bekannt = {}; st.bekannt[basisRef] = true; neueRef = { ref: basisRef, starts: basis.slice() }; }
    function neueInstanz(ref, starts) {
      if (!st.bekannt[ref]) { st.bekannt[ref] = true; neueRef = { ref: ref, starts: starts.slice() }; }
      st.ref = ref; st.starts = starts.slice(); st.instanz = st.naechste[ref] || 0; st.naechste[ref] = st.instanz + 1; st.zaehler = [];
    }
    if (lv.art === 'nummer') {
      if (neu === true && st.zaehler[e] !== undefined) neueInstanz(basisRef, basis);
      var w = st.zaehler[e] === undefined ? st.starts[e] : st.zaehler[e] + 1;
      if (soll != null && w !== soll) {
        var starts = basis.slice(); starts[e] = soll;
        var gleich = starts.every(function (x, k) { return x === basis[k]; });
        neueInstanz(gleich ? basisRef : basisRef + '-s' + starts.join('_'), starts);
        w = soll;
      }
      st.zaehler[e] = w;
    }
    for (i = e + 1; i < 9; i++) st.zaehler[i] = undefined;
    return { ref: st.ref, level: e, instance: st.instanz, neueRef: neueRef };
  }

  /* Je Rahmen: Liste von { ref, level } für jeden Block (oder null); bei Listen mit Definition zusätzlich instance. */
  function listenZuordnung(D, bloecke, numbering) {
    // id: b.id, damit LW.listenZeichen die Definition auch auf einer Kopie findet (12c-nummerierung.js)
    var eintraege = bloecke.map(function (b) { return { liste: (b && b.typ === 'absatz') ? b.liste : null, id: b ? b.id : undefined }; });
    var res = [], aktRef = null, zaehler = [0, 0, 0, 0];
    bloecke.forEach(function (b, i) {
      var l = eintraege[i].liste;
      var d = (l && l.def && numbering.doc && LW.nummerierung) ? LW.nummerierung(numbering.doc, l.def) : null;
      if (d) {
        aktRef = null; zaehler = [0, 0, 0, 0];   // eine Liste mit Definition beendet die bisherige Liste
        var de = Math.max(0, Math.min(d.ebenen.length - 1, parseInt(l.ebene, 10) || 0));
        var sollD = d.ebenen[de].art === 'nummer' ? defWert(LW.listenZeichen(eintraege, i, numbering.doc), d.ebenen[de].format) : null;
        var defs = numbering.defs || (numbering.defs = {});
        var p = defSchritt(defs[d.id] || (defs[d.id] = {}), d, de, l.neu === true, sollD);
        if (p.neueRef) numbering.konfig.push({ reference: p.neueRef.ref, levels: defEbenen(D, d, numbering.liste, numbering.doc, p.neueRef.starts) });
        res.push({ ref: p.ref, level: p.level, instance: p.instance });
        return;
      }
      if (!l || !l.art) { res.push(null); aktRef = null; zaehler = [0, 0, 0, 0]; return; }
      var e = Math.max(0, Math.min(3, l.ebene || 0));
      if (l.art === 'punkt') {
        if (!numbering.punkt) { numbering.punkt = 'lw-punkt'; numbering.konfig.push({ reference: 'lw-punkt', levels: listenEbenen(D, 'punkt', numbering.liste, numbering.doc) }); }
        res.push({ ref: 'lw-punkt', level: e });
        return;
      }
      var soll = nummerWert(LW.listenZeichen(eintraege, i));
      var istWord = zaehler[e] + 1;
      if (!aktRef || soll !== istWord) {
        numbering.n += 1; aktRef = 'lw-nr-' + numbering.n; zaehler = [0, 0, 0, 0];
        numbering.konfig.push({ reference: aktRef, levels: listenEbenen(D, 'nummer', numbering.liste, numbering.doc) });
      }
      zaehler[e] += 1; for (var k = e + 1; k < 4; k++) zaehler[k] = 0;
      res.push({ ref: aktRef, level: e });
    });
    return res;
  }

  /* ---------- Blöcke ---------- */
  function ausrichtung(D, a) {
    return { mitte: D.AlignmentType.CENTER, rechts: D.AlignmentType.RIGHT, block: D.AlignmentType.JUSTIFIED, links: D.AlignmentType.LEFT }[a];
  }

  function absatz(D, ctx, block, liste, extra) {
    ctx.kOrt = block.id;
    var vor = extra && extra.vorLaeufe;
    if (extra && 'vorLaeufe' in extra) { extra = Object.assign({}, extra); delete extra.vorLaeufe; }
    var o = { style: ctx.ids[block.vorlage] || ctx.ids.standard || undefined, children: mitMarke(D, ctx, block.id, laeufe(D, block.html, block.nichtPruefen === true ? { noProof: true } : null, ctx, block.vorlage)) };   // «nicht prüfen»: w:noProof an jedem Lauf
    if (vor && vor.length) o.children = vor.concat(o.children);   // X-01a: verankerte Objekte der Seite am ersten Absatz, der auf ihr beginnt
    var al = ausrichtung(D, block.ausrichtung);
    if (al) o.alignment = al;
    if (liste) { o.numbering = { reference: liste.ref, level: liste.level }; if (liste.instance !== undefined) o.numbering.instance = liste.instance; }   // instance: nur Listen mit Definition (EX-NF01)
    if (extra) Object.assign(o, extra);
    if (+block.zeilenhoehe) o.spacing = Object.assign({}, o.spacing, { line: Math.round(+block.zeilenhoehe * 240), lineRule: 'auto' });   // direkter Zeilenabstand des Absatzes
    return new D.Paragraph(o);
  }

  function tabelle(D, ctx, block) {
    var zeilen = block.zeilen || [];
    var sp = (block.spalten && block.spalten.length) ? block.spalten : (zeilen[0] || []).map(function () { return 1; });
    var summe = sp.reduce(function (a, b) { return a + (+b || 0); }, 0) || 1;
    var gesamt = ctx.textBreite;
    var cw = sp.map(function (a) { return Math.max(200, Math.round(gesamt * (+a || 0) / summe)); });
    var kopf = Math.min(block.kopfzeilen || 0, zeilen.length);
    var TF = tabStil(D, ctx.doc, block), keine = { style: D.BorderStyle.NONE, size: 0, color: 'auto' };
    var rand = TF.ohneLinien ? keine : { style: D.BorderStyle.SINGLE, size: TF.size, color: TF.rand };
    var rows = zeilen.map(function (zeile, r) {
      var cells = [], istKopf = r < kopf, minMm = 0;
      zeile.forEach(function (z, c) {
        if (!z || z.weg) return;
        var cs = Math.max(1, z.cs || 1), rs = Math.max(1, z.rs || 1), w = 0;
        for (var k = c; k < c + cs && k < cw.length; k++) w += cw[k];
        var basis = { font: SCHRIFT, size: TAB.groesse * 2, color: TF.farbe, language: { value: 'de-CH' } };
        var zs = LW.tabellen.zellStil(block, r, c, ctx.doc);   // Tabellenstil (Paket T); Runde 7: mit zs.zf (Tabellen- und Zellenformat)
        var zp = zellPlan(ctx.doc, block, r, c, TF, zs);   // null ohne Format und eigene Werte: dann alles wie bisher
        if (istKopf || zs.fett) basis.bold = true;
        if (istKopf && TF.kopfText) basis.color = TF.kopfText;   // Runde 3: Schriftfarbe im Tabellenkopf
        if (zp) { if (zp.bold !== undefined) basis.bold = zp.bold; if (zp.color) basis.color = zp.color; }
        if (block.nichtPruefen === true) basis.noProof = true;
        ctx.kOrt = block.id + ':' + r + ':' + c;
        var kz = laeufe(D, z.html, basis, ctx);
        if (zs.ampel) kz.unshift(new D.TextRun(Object.assign({}, basis, { text: zs.ampel.form + ' ' + zs.ampel.text + ' ', bold: true })));
        if (!cells.length && r === 0) kz = mitMarke(D, ctx, block.id, kz);
        var po = { style: ctx.ids.standard, spacing: { before: 0, after: 0, line: Math.round(TAB.zeilenhoehe * 240), lineRule: 'auto' }, children: kz };
        if (zs.ausrichtung === 'center') po.alignment = D.AlignmentType.CENTER;
        if (zp && zp.align) po.alignment = zp.align === 'center' ? D.AlignmentType.CENTER : zp.align === 'right' ? D.AlignmentType.RIGHT : D.AlignmentType.LEFT;
        var p = new D.Paragraph(po);
        var zr = zs.gestrichelt ? { style: D.BorderStyle.DASHED, size: TF.size, color: TF.rand } : rand;
        if (zp && (zp.linie || zp.linienbreite !== null)) {   // Linie der Zelle (oder der Tabelle, über das Zellenformat)
          if (zp.linienbreite !== null && zp.linienbreite <= 0) zr = keine;
          else if (zr !== keine) zr = { style: zr.style, size: zp.linienbreite > 0 ? grenzen(Math.round(zp.linienbreite * 8), 2, 96) : zr.size, color: zp.linie || zr.color };
        }
        var o = { children: [p], width: { size: w || 200, type: D.WidthType.DXA }, borders: { top: zr, bottom: zr, left: TF.nurWaagrecht ? keine : zr, right: TF.nurWaagrecht ? keine : zr },
          margins: { top: 60, bottom: 60, left: 100, right: 100 } };
        if (zp) {
          if (zp.innenV !== null) { o.margins.top = twipMm(zp.innenV); o.margins.bottom = twipMm(zp.innenV); }
          if (zp.innenH !== null) { o.margins.left = twipMm(zp.innenH); o.margins.right = twipMm(zp.innenH); }
          if (zp.valign) o.verticalAlign = zp.valign === 'center' ? D.VerticalAlignTable.CENTER : zp.valign === 'bottom' ? D.VerticalAlignTable.BOTTOM : D.VerticalAlignTable.TOP;
        }
        if (zs.minHoeheMm > minMm) minMm = zs.minHoeheMm;
        if (cs > 1) o.columnSpan = cs;
        if (rs > 1) o.rowSpan = rs;
        if (zp && zp.fill !== undefined) { if (zp.fill) o.shading = { type: D.ShadingType.CLEAR, color: 'auto', fill: zp.fill }; }   // Füllung der Zelle (null = keine) oder Streifen vor der Füllung der Tabelle
        else if (istKopf) o.shading = { type: D.ShadingType.CLEAR, color: 'auto', fill: TF.kopfFlaeche };
        else if (zs.fuellung) o.shading = { type: D.ShadingType.CLEAR, color: 'auto', fill: zs.fuellung };
        else if (TF.band && (r - kopf) % 2 === 1) o.shading = { type: D.ShadingType.CLEAR, color: 'auto', fill: TF.band };   // Runde 3: jede zweite Zeile
        cells.push(new D.TableCell(o));
      });
      var ro = { children: cells, cantSplit: true };
      if (minMm) ro.height = { value: Math.round(minMm * 1440 / 25.4), rule: D.HeightRule.ATLEAST };
      if (istKopf) ro.tableHeader = true;
      return new D.TableRow(ro);
    });
    var gs = cw.reduce(function (a, b) { return a + b; }, 0);
    var stilId = block.format && ctx.tabStile && ctx.tabStile.ids[block.format];   // Runde 7 (EX-NF03): Tabellenformat als Word-Tabellenformatvorlage
    var tf = stilId ? { style: stilId, tableLook: { firstRow: kopf > 0, lastRow: false, firstColumn: false, lastColumn: false, noHBand: false, noVBand: true } } : {};
    return new D.Table(Object.assign(tf, { rows: rows, width: { size: gs, type: D.WidthType.DXA }, columnWidths: cw, layout: D.TableLayoutType.FIXED,
      borders: { top: rand, bottom: rand, left: TF.nurWaagrecht ? keine : rand, right: TF.nurWaagrecht ? keine : rand, insideHorizontal: rand, insideVertical: TF.nurWaagrecht ? keine : rand } }));
  }
  /* Runde 7 (EX-NF03): Aussehen der Zelle aus Tabellen- und Zellenformat (zs.zf aus LW.tabellen.zellStil); null, wenn die Zelle kein Format und keine eigenen Werte hat.
     { fill: undefined (bisherige Reihenfolge) | null (keine Füllung) | hex, color: hex|null, bold: undefined|bool, align: 'left'|'center'|'right'|null, valign: 'top'|'center'|'bottom'|null,
       linie: hex|null, linienbreite: pt|null, innenV, innenH: mm|null }. Reihenfolge der Füllung wie im Editor: Füllung der Zelle, Kopf, Streifen, Füllung der Tabelle. */
  var SENKR_W = { oben: 'top', mitte: 'center', unten: 'bottom' }, AUSR_W = { links: 'left', mitte: 'center', rechts: 'right' };
  function zellPlan(doc, block, r, c, TF, zs) {
    var zf = zs && zs.zf; if (!zf) return null;
    var q = zf.quelle || {}, kopfN = Math.min(block.kopfzeilen || 0, (block.zeilen || []).length), istKopf = r < kopfN;
    var p = { fill: undefined, color: null, bold: undefined, align: null, valign: null, linie: null, linienbreite: null, innenV: null, innenH: null };
    if (q.fuellung === 'zelle') p.fill = farbHex(doc, zf.fuellung, null);
    else if (q.fuellung === 'tabelle' && !istKopf && TF.band && (r - kopfN) % 2 === 1) p.fill = TF.band;
    if (zf.farbe) p.color = farbHex(doc, zf.farbe, null);
    if (q.fett === 'zelle') p.bold = zf.fett === true;
    if (zf.ausrichtung && (q.ausrichtung === 'zelle' || !zs.ausrichtung) && AUSR_W[zf.ausrichtung]) p.align = AUSR_W[zf.ausrichtung];
    if (zf.senkrecht && SENKR_W[zf.senkrecht]) p.valign = SENKR_W[zf.senkrecht];
    if (zf.linie) p.linie = farbHex(doc, zf.linie, null);
    if (zf.linienbreite != null && isFinite(+zf.linienbreite)) p.linienbreite = +zf.linienbreite;
    if (zf.innenV != null && isFinite(+zf.innenV)) p.innenV = +zf.innenV;
    if (zf.innenH != null && isFinite(+zf.innenH)) p.innenH = +zf.innenH;
    return p;
  }
  /* Runde 7 (EX-NF03): Tabellenformate (doc.objektformate, art 'tabelle') als Word-Tabellenformatvorlagen (w:style w:type="table"). Die docx-Bibliothek 9.16 hat dafür keine Klasse
     (Styles kennt nur Absatz- und Zeichenformate); darum entsteht das XML hier und wandert nach D.Packer.toBlob in word/styles.xml (stilDatei, wie die Gruppen).
     Jede Vorlage trägt nur die Werte ihres Formats und ist auf die Vorlage ihrer Basis aufgebaut (w:basedOn); die Zellen tragen die aufgelösten Werte zusätzlich direkt,
     das Aussehen hängt also nicht von der Formatvorlage ab. Zellenformate und Objektformate gibt es in Word nicht als Vorlage: dort stehen nur die Werte.
     Rückgabe: { xml, ids: { formatId: styleId }, n } ; ohne Tabellenformate n = 0. */
  function xmlText(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function tabellenStile(doc) {
    var res = { xml: '', ids: {}, n: 0 }, fm = doc && doc.objektformate;
    if (!fm || typeof fm !== 'object' || !LW.objektformatKette) return res;
    var ids = Object.keys(fm).filter(function (k) { return fm[k] && fm[k].art === 'tabelle'; });
    ids.forEach(function (k) { res.ids[k] = 'LWT' + String(k).replace(/[^a-zA-Z0-9]/g, ''); });
    ids.forEach(function (k) {
      var f = fm[k], w = f.werte || {}, kette = LW.objektformatKette(doc, k), basis = kette[1] && res.ids[kette[1]] ? res.ids[kette[1]] : 'TableNormal';
      function hex(n) { return n in w ? farbHex(doc, w[n], null) : null; }
      function shd(h) { return '<w:shd w:val="clear" w:color="auto" w:fill="' + h + '"/>'; }
      var x = '<w:style w:type="table" w:customStyle="1" w:styleId="' + res.ids[k] + '"><w:name w:val="' + xmlText(f.name || k) + '"/><w:basedOn w:val="' + basis + '"/><w:uiPriority w:val="99"/><w:qFormat/>';
      if (w.ausrichtung) x += '<w:pPr><w:jc w:val="' + AUSR_W[w.ausrichtung] + '"/></w:pPr>';
      var tb = '', lh = hex('linie'), lb = 'linienbreite' in w ? +w.linienbreite : null, nw = w.nurWaagrecht === true;
      if (lh || lb !== null || 'nurWaagrecht' in w) {
        var sz = lb !== null && lb > 0 ? grenzen(Math.round(lb * 8), 2, 96) : 4;
        var seite = function (n, aus) { return aus || lb === 0 ? '<w:' + n + ' w:val="nil"/>' : '<w:' + n + ' w:val="single" w:sz="' + sz + '" w:space="0" w:color="' + (lh || 'auto') + '"/>'; };
        tb = '<w:tblBorders>' + seite('top') + seite('left', nw) + seite('bottom') + seite('right', nw) + seite('insideH') + seite('insideV', nw) + '</w:tblBorders>';
      }
      var iv = 'innenV' in w ? twipMm(w.innenV) : null, ih = 'innenH' in w ? twipMm(w.innenH) : null, cm = '';
      if (iv !== null || ih !== null) cm = '<w:tblCellMar>' + (iv !== null ? '<w:top w:w="' + iv + '" w:type="dxa"/>' : '') + (ih !== null ? '<w:left w:w="' + ih + '" w:type="dxa"/>' : '') + (iv !== null ? '<w:bottom w:w="' + iv + '" w:type="dxa"/>' : '') + (ih !== null ? '<w:right w:w="' + ih + '" w:type="dxa"/>' : '') + '</w:tblCellMar>';
      if (tb || cm) x += '<w:tblPr>' + tb + cm + '</w:tblPr>';
      var fl = hex('fuellung'), tc = (fl ? shd(fl) : '') + (w.senkrecht && SENKR_W[w.senkrecht] ? '<w:vAlign w:val="' + SENKR_W[w.senkrecht] + '"/>' : '');
      if (tc) x += '<w:tcPr>' + tc + '</w:tcPr>';
      var kh = hex('kopf'), kt = hex('kopfText');
      if (kh || kt) x += '<w:tblStylePr w:type="firstRow">' + (kt ? '<w:rPr><w:color w:val="' + kt + '"/></w:rPr>' : '') + (kh ? '<w:tcPr>' + shd(kh) + '</w:tcPr>' : '') + '</w:tblStylePr>';
      var bh = hex('band');
      if (bh) x += '<w:tblStylePr w:type="band2Horz"><w:tcPr>' + shd(bh) + '</w:tcPr></w:tblStylePr>';
      res.xml += x + '</w:style>';
      res.n += 1;
    });
    return res;
  }
  /* styles.xml um die Tabellenformatvorlagen ergänzen (vor dem Ende von w:styles); schon vorhandene Kennungen werden nicht doppelt geschrieben */
  function stilNachziehen(xml, ts) {
    if (!ts || !ts.n) return xml;
    var neu = ts.xml, vorhanden = {};
    String(xml).replace(/w:styleId="([^"]+)"/g, function (m, i) { vorhanden[i] = 1; return m; });
    Object.keys(ts.ids).forEach(function (k) { if (vorhanden[ts.ids[k]]) neu = neu.replace(new RegExp('<w:style [^>]*w:styleId="' + ts.ids[k] + '"[\\s\\S]*?</w:style>'), ''); });
    return String(xml).replace('</w:styles>', neu + '</w:styles>');
  }
  /* Datei in einer geladenen .docx ersetzen, ohne Ordnereintrag (JSZip legt sonst beim Schreiben «word/» als leeren Eintrag an; Word kommt damit zurecht, die Datei enthält dann aber einen leeren Zip-Eintrag) */
  function zipText(zip, name, text) { zip.file(name, text, { createFolders: false }); }
  function stilDatei(ctx, blob) {
    if (!ctx.tabStile || !ctx.tabStile.n) return Promise.resolve(blob);
    var jz = window.JSZip ? Promise.resolve() : LW.ladeSkript('lib/jszip.min.js');
    return jz.then(function () { return window.JSZip.loadAsync(blob); }).then(function (zip) {
      return zip.file('word/styles.xml').async('string').then(function (x) {
        zipText(zip, 'word/styles.xml', stilNachziehen(x, ctx.tabStile));
        return zip.generateAsync({ type: 'blob', mimeType: blob.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
      });
    }).catch(function (e) {
      if (window.console) console.warn('LW Word Tabellenformate', e);
      ctx.meldungen.push('Die Tabellenformate liessen sich nicht als Word-Tabellenformatvorlagen in die Datei schreiben; die Tabellen tragen ihre Werte direkt.');
      return blob;
    });
  }
  /* Tabellenfarben: wie bisher (tabFarben, Linie 0,5 pt), darüber doc.stil.tabelle (Runde 3): Kopf-Füllung, Kopf-Schriftfarbe, Band, Linie, Linienbreite, nur waagrecht */
  /* Runde 7 (EX-NF03): wirksame Werte des Tabellenformats (Format, darüber block.abw und block.stil) oder null, wenn die Tabelle weder Format noch eigene Werte hat */
  function tabWerte(doc, block) {
    if (!block || !(block.format || block.abw) || !LW.wirksamWerte) return null;
    return LW.wirksamWerte(doc, block, 'tabelle').werte;
  }
  function tabStil(D, doc, block) {
    var TF = tabFarben(doc), T = stilTeil(doc, 'tabelle'), W = tabWerte(doc, block);
    TF.size = 4; TF.kopfText = null; TF.band = null; TF.nurWaagrecht = false;
    if (W) {   // Format und eigene Werte der Tabelle gehen vor doc.stil.tabelle
      var T2 = Object.assign({}, T || {});
      ['kopf', 'kopfText', 'band', 'linie', 'linienbreite', 'nurWaagrecht'].forEach(function (n) { if (n in W) T2[n] = W[n]; });
      T = T2;
      if ('linienbreite' in W && +W.linienbreite === 0) TF.ohneLinien = true;
    }
    if (!T) return TF;
    // Tabellenstile gl, up, fill, ampel behalten ihr Aussehen und übernehmen nur Linienfarbe und -breite (Ergänzung 7)
    var stil = W && W.stil !== undefined ? W.stil : block && block.stil;
    var eigen = stil && stil !== 'standard';
    if (T.linie) TF.rand = farbHex(doc, T.linie, TF.rand);
    var lb = zahl(T.linienbreite); if (lb > 0) TF.size = grenzen(Math.round(lb * 8), 2, 96);
    if (eigen) return TF;
    if (T.kopf) TF.kopfFlaeche = farbHex(doc, T.kopf, TF.kopfFlaeche);
    if (T.kopfText) TF.kopfText = farbHex(doc, T.kopfText, null);
    if (T.band) TF.band = farbHex(doc, T.band, null);
    TF.nurWaagrecht = T.nurWaagrecht === true;
    return TF;
  }

  function bild(D, ctx, block) {
    var fehlt = function (grund) {
      ctx.meldungen.push('Ein Bild konnte nicht gespeichert werden (' + grund + '). An seiner Stelle steht ein Platzhaltertext.');
      var cap = beschriftung(D, ctx, block), kids = [new D.TextRun({ text: '[Bild fehlt' + (block.alt ? ': ' + block.alt : '') + ']', italics: true })];
      if (!cap) kids = mitMarke(D, ctx, block.id, kids);
      var ps = [new D.Paragraph({ style: ctx.ids.standard, keepNext: !!cap, children: kids })];
      if (cap) ps.push(cap);
      return ps;
    };
    if (!block.medienId) return Promise.resolve(fehlt('keine Bilddatei verknüpft'));
    return Promise.resolve(LW.medien.hole(block.medienId)).then(function (m) {
      if (!m) return fehlt('die Bilddatei fehlt in der Ablage');
      var typ = /jpe?g/i.test(m.typ || '') ? 'jpg' : /png/i.test(m.typ || '') ? 'png' : null;
      var bMm = Math.min(+block.b || 60, ctx.textBreiteMm), v = +block.v || ((m.hpx && m.bpx) ? m.hpx / m.bpx : 0.75);
      var wPx = Math.max(1, Math.round(bMm * 96 / 25.4)), hPx = Math.max(1, Math.round(bMm * v * 96 / 25.4));
      // SVG kennt Word-Export nicht überall: als PNG gerastert einbetten (wie Formen), statt «[Bild fehlt]»
      if (!typ && istSvg(m)) {
        return svgAlsPng(m, wPx, hPx).then(function (png) { return mitBild(png.bytes, 'png'); }, function () { return fehlt('das SVG-Bild liess sich nicht in ein PNG umrechnen'); });
      }
      if (!typ) return fehlt('Bildtyp ' + (m.typ || 'unbekannt') + ' wird nicht unterstützt');
      return mitBild(m.bytes(), typ);
      function mitBild(daten, art) {
      var o = { type: art, data: daten, transformation: { width: wPx, height: hPx } };
      var alt = block.dekorativ ? '' : String(block.alt || '');
      o.altText = { name: block.dekorativ ? '' : (m.name || 'Bild'), title: alt ? alt : '', description: alt };
      if (block.dekorativ) o.decorative = true;
      var cap = beschriftung(D, ctx, block);
      var p = { style: ctx.ids.standard, children: [new D.ImageRun(o)], keepNext: !!cap };
      if (!cap) p.children = mitMarke(D, ctx, block.id, p.children);
      var al = ausrichtung(D, block.ausrichtung);
      if (al) p.alignment = al;
      return cap ? [new D.Paragraph(p), cap] : [new D.Paragraph(p)];
      }
    }, function (e) { console.warn('LW Word-Export: Bild', e); return fehlt('Bild konnte nicht gelesen werden'); });
  }
  /* SVG-Medium (typ image/svg+xml) -> PNG-Bytes über LW.objekte.svgZuPng (Dreifachauflösung, damit es scharf bleibt) */
  function istSvg(m) { return /svg/i.test((m && m.typ) || ''); }
  function svgAlsPng(m, wPx, hPx) {
    return Promise.resolve().then(function () {
      var svg = new TextDecoder('utf-8').decode(m.bytes());
      if (!LW.objekte || !LW.objekte.svgZuPng) throw new Error('keine Rasterung');
      return LW.objekte.svgZuPng(svg, wPx * 3, hPx * 3);
    }).then(function (p) { if (!p || !p.bytes) throw new Error('leer'); return p; });
  }

  /* Bildbeschriftung: «Abbildung N: Text» direkt unter dem Bild, Formatvorlage «Caption» (Beschriftung), N als SEQ-Feld mit vorbelegter Zahl */
  function beschriftung(D, ctx, block) {
    var text = typeof block.beschriftung === 'string' ? block.beschriftung.trim() : '';
    if (!text) return null;
    var z = ctx.ix.ziel[block.id], nr = z && z.art === 'abbildung' ? z.nr : 0;
    var kids = [new D.TextRun({ text: 'Abbildung ' }), new D.SimpleField('SEQ Abbildung \\* ARABIC', String(nr || 1)), new D.TextRun({ text: ': ' + text })];
    ctx.beschriftungen += 1;
    return new D.Paragraph({ style: 'Caption', children: mitMarke(D, ctx, block.id, kids) });
  }

  /* Verzeichnis-Block. Inhaltsverzeichnis: echtes Word-Feld TOC mit vorbelegten Einträgen (Text, Seitenzahl, Link auf die Textmarke),
     damit es in jedem Programm ohne «Felder aktualisieren» sichtbar ist. Stichwort- und Abbildungsverzeichnis: feste Einträge. */
  function verzeichnis(D, ctx, block) {
    var art = block.art === 'stichwort' || block.art === 'abbildungen' ? block.art : 'inhalt';
    var liste = LW.dossier.verzeichnis(ctx.doc, block), out = [];
    var titel = String(block.titel == null ? '' : block.titel).trim();
    if (titel) out.push(new D.Paragraph({ style: 'TOCHeading', keepNext: true, children: mitMarke(D, ctx, block.id, [new D.TextRun({ text: titel })]) }));
    ctx.verzeichnisse[art] = (ctx.verzeichnisse[art] || 0) + 1;
    if (art === 'inhalt') {
      var eb = Math.max(1, Math.min(3, +block.ebenen || 3));
      if (!liste.length) {
        out.push(new D.Paragraph({ style: ctx.ids.standard, children: [new D.TextRun({ text: 'Noch keine Überschriften im Dokument.', italics: true })] }));
        return out;
      }
      out.push(new D.TableOfContents('Inhaltsverzeichnis', {
        hyperlink: true, headingStyleRange: '1-' + eb, useAppliedParagraphOutlineLevel: true,
        cachedEntries: liste.map(function (e) {
          var o = { title: e.text, level: Math.max(1, Math.min(3, e.ebene || 1)), page: e.seiten && e.seiten.length ? e.seiten[0] : '' };
          if (ctx.marken[e.blockId]) o.href = marke(e.blockId);
          return o;
        })
      }));
      return out;
    }
    if (!liste.length) {
      out.push(new D.Paragraph({ style: ctx.ids.standard, children: [new D.TextRun({ text: art === 'stichwort' ? 'Noch keine Stichworte markiert.' : 'Noch keine beschrifteten Abbildungen.', italics: true })] }));
      return out;
    }
    liste.forEach(function (e) {
      var kids = [new D.TextRun({ text: e.text }), new D.TextRun({ children: [new D.Tab()] }), new D.TextRun({ text: (e.seiten || []).join(', ') })];
      if (art === 'abbildungen' && ctx.marken[e.blockId]) kids = [new D.InternalHyperlink({ anchor: marke(e.blockId), children: kids })];
      out.push(new D.Paragraph({ style: ctx.ids.standard, spacing: { before: 0, after: 60 },
        tabStops: [{ type: D.TabStopType.RIGHT, position: ctx.textBreite, leader: D.LeaderType.DOT }], children: kids }));
    });
    return out;
  }

  /* Klassisches Textformularfeld von Word: Feld FORMTEXT mit w:ffData/w:textInput. docx 9 hat dafür keine Klasse; die Läufe werden
     mit ImportedXmlComponent (Teil der Bibliothek) Element für Element gebaut. Vorbelegt mit fünf Halbgeviert-Leerzeichen wie in Word. */
  function formtext(D, ctx, hilfe) {
    var X = function (name, attr, kinder) { var e = new D.ImportedXmlComponent(name, attr); (kinder || []).forEach(function (k) { e.push(k); }); return e; };
    var nr = ctx.felder.formtext;
    var daten = X('w:ffData', null, [X('w:name', { 'w:val': 'Text' + nr }), X('w:enabled'), X('w:calcOnExit', { 'w:val': '0' }),
      X('w:statusText', { 'w:type': 'text', 'w:val': String(hilfe).replace(/\s+/g, ' ').slice(0, 138) }), X('w:textInput')]);
    return [
      X('w:r', null, [X('w:fldChar', { 'w:fldCharType': 'begin' }, [daten])]),
      X('w:r', null, [X('w:instrText', { 'xml:space': 'preserve' }, [' FORMTEXT '])]),
      X('w:r', null, [X('w:fldChar', { 'w:fldCharType': 'separate' })]),
      X('w:r', null, [X('w:rPr', null, [X('w:noProof')]), X('w:t', { 'xml:space': 'preserve' }, ['\u2002\u2002\u2002\u2002\u2002'])]),
      X('w:r', null, [X('w:fldChar', { 'w:fldCharType': 'end' })])
    ];
  }
  function feld(D, ctx, block) {
    var text = String(block.beschriftung || '');
    var stil = ctx.ids.standard;
    if (block.art === 'ankreuz') {
      ctx.felder.ankreuz += 1;
      return [new D.Paragraph({ style: stil, children: [
        new D.CheckBox({ alias: text || block.name || 'Ankreuzfeld', checked: false, checkedState: { value: '2612', font: 'MS Gothic' }, uncheckedState: { value: '2610', font: 'MS Gothic' } }),
        new D.TextRun({ text: ' ' + text })] })];
    }
    if (ctx.formular) {
      // Schutz «nur Ausfüllfelder»: echtes Word-Textformularfeld (FORMTEXT), unter «Ausfüllen von Formularen» beschreibbar
      ctx.felder.formtext = (ctx.felder.formtext || 0) + 1;
      var ff = formtext(D, ctx, text || block.name || 'Feld');
      if (block.art === 'mehrzeilig') {
        var pm = [];
        if (text) pm.push(new D.Paragraph({ style: stil, keepNext: true, children: [new D.TextRun({ text: text })] }));
        pm.push(new D.Paragraph({ style: stil, children: ff }));
        return pm;
      }
      return [new D.Paragraph({ style: stil, children: [new D.TextRun({ text: text ? text + ' ' : '' })].concat(ff) })];
    }
    var tabs = [{ type: D.TabStopType.RIGHT, position: ctx.textBreite, leader: D.LeaderType.UNDERSCORE }];
    var linie = function () { return new D.TextRun({ children: [new D.Tab()] }); };
    ctx.felder.linie += 1;
    if (block.art === 'mehrzeilig') {
      var n = Math.max(2, Math.min(12, +block.zeilen || 3)), ps = [];
      if (text) ps.push(new D.Paragraph({ style: stil, keepNext: true, children: [new D.TextRun({ text: text })] }));
      for (var i = 0; i < n; i++) ps.push(new D.Paragraph({ style: stil, tabStops: tabs, spacing: { before: 120, after: 0 }, children: [linie()] }));
      return ps;
    }
    return [new D.Paragraph({ style: stil, tabStops: tabs, children: [new D.TextRun({ text: text ? text + ' ' : '' }), linie()] })];
  }

  /* ---------- Baustein «Kasten» (typ 'kasten', LW.kasten.teile): eine einspaltige Tabelle mit Rand und Füllung in der Farbe der Gruppe ----------
     Kopfzeile mit Beschriftung, Text, Einträge je nach «liste» (Zeichen im Text, keine Bilder, keine Textfelder), Lösung abgesetzt nur in der
     Lehrfassung. Tabellentitel und -beschreibung (tblCaption/tblDescription) für Bildschirmleser; die Beschreibung enthält nie die Lösung.
     Farben: nur die Variablen der Gruppe aus 00-werte.css (wie 59-kasten.css), nie Mahagoni; ohne Seite (Test) die Werte als Ersatz. */
  var KASTEN_FARBEN = {
    akzent:  { rand: '--akzent-rahmen', grund: '--auswahl', r0: 'BA7F62', g0: 'EEE0D9' },
    hinweis: { rand: '--hinweis', grund: '--hinweis-f', r0: '764A21', g0: 'F0E7E0' },
    ok:      { rand: '--ok', grund: '--ok-f', r0: '4C3826', g0: 'EEE6DB' },
    auswahl: { rand: '--auswahl-strich', grund: '--auswahl', r0: 'A3542D', g0: 'EEE0D9' },
    fokus:   { rand: '--fokus-rahmen', grund: '--grund', r0: 'BD9C6F', g0: 'F8F5F1' }
  };
  function kastenFarbe(gruppe) {
    var k = KASTEN_FARBEN[gruppe] || KASTEN_FARBEN.hinweis;
    var v = function (n, ers) { return hexOhne(LW.papierWert ? LW.papierWert(n) : '', ers); };   // Farben des Blatts, nicht der Glas-Oberfläche
    return { rand: v(k.rand, k.r0), grund: v(k.grund, k.g0), text: v('--text', '2C100E') };
  }
  /* Runde 3: Eintrag in doc.stil.kaesten für eine Kastenart, sonst der Eintrag '*' (Vorgabe für alle Arten), sonst null (wie bisher) */
  function kastenStil(doc, art) {
    var KS = stilTeil(doc, 'kaesten');
    if (!KS) return null;
    var k = art && KS[art] && typeof KS[art] === 'object' ? KS[art] : null;
    if (!k && KS['*'] && typeof KS['*'] === 'object') k = KS['*'];
    return k;
  }
  function kastenLernend(doc) {
    return doc.fassungSicht === 'lern' || (LW.zustand && LW.zustand.modus === 'lernende') || !!(LW.fassung && LW.fassung.wahl && LW.fassung.wahl() !== 'lehr');
  }
  function kasten(D, ctx, block) {
    var p = LW.kasten.teile(block, { fassung: kastenLernend(ctx.doc) ? 'lern' : 'lehr' });
    var F = kastenFarbe(p.farbe), STIL = ctx.ids.standard;
    // Runde 3: Farben und Rand je Kastenart aus doc.stil.kaesten (Fläche, Rand, Randstil, Randbreite, Titel- und Textfarbe)
    var ks = kastenStil(ctx.doc, block.art);
    var titelFarbe = null, randGroesse = 8, randArt = D.BorderStyle.SINGLE, nurLinks = false;
    if (ks) {
      F = { rand: farbHex(ctx.doc, ks.rand, F.rand), grund: farbHex(ctx.doc, ks.flaeche, F.grund), text: farbHex(ctx.doc, ks.text, F.text) };
      titelFarbe = ks.titel ? farbHex(ctx.doc, ks.titel, null) : null;
      var rb = zahl(ks.randBreite); if (rb !== null) randGroesse = rb > 0 ? grenzen(Math.round(rb * 8), 2, 96) : 0;
      if (ks.randStil === 'gestrichelt') randArt = D.BorderStyle.DASHED;
      if (ks.randStil === 'keiner') randGroesse = 0;
      nurLinks = ks.randStil === 'links';
    }
    var linie = randGroesse > 0 ? { style: randArt, size: randGroesse, color: F.rand } : { style: D.BorderStyle.NONE, size: 0, color: 'auto' }, keine = { style: D.BorderStyle.NONE, size: 0, color: 'auto' };
    var seite = nurLinks ? keine : linie;   // Randstil «links»: nur die linke Linie
    var breite = ctx.textBreite, X = function (n, a) { return new D.ImportedXmlComponent(n, a); };
    var lang = (p.text.length + p.eintraege.reduce(function (a, e) { return a + e.text.length + e.titel.length; }, 0)) > 2500;   // sehr lange Kästen dürfen umbrechen
    var rows = [], erste = true;
    function lauf(html, extra) {
      var o = Object.assign({ font: SCHRIFT, color: F.text, language: { value: 'de-CH' } }, extra || {});
      ctx.kOrt = block.id;
      return laeufe(D, html, o, ctx);
    }
    function reintext(t, extra) { return new D.TextRun(Object.assign({ text: t, font: SCHRIFT, color: F.text, language: { value: 'de-CH' } }, extra || {})); }
    function zeile(absaetze, opt) {
      opt = opt || {};
      var rd = opt.oben ? { top: opt.oben } : {};
      var c = new D.TableCell({ children: absaetze, width: { size: breite, type: D.WidthType.DXA }, shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: F.grund },
        borders: Object.assign({ top: keine, bottom: keine, left: linie, right: seite }, rd), margins: { top: 50, bottom: 50, left: 140, right: 140 } });
      rows.push(new D.TableRow({ children: [c], cantSplit: !lang }));
    }
    function para(kinder, extra) {
      if (erste) { kinder = mitMarke(D, ctx, block.id, kinder); erste = false; }
      return new D.Paragraph(Object.assign({ style: STIL, spacing: { before: 0, after: 20, line: Math.round(TAB.zeilenhoehe * 240), lineRule: 'auto' }, children: kinder }, extra || {}));
    }
    // Kopf: Symbol gibt es in Word nicht, die Beschriftung trägt die Art
    zeile([para([reintext(p.titel, titelFarbe ? { bold: true, color: titelFarbe } : { bold: true })], { keepNext: true })], { oben: seite });
    if (p.text) {
      var th = p.text.replace(/<br\s*\/?>/gi, '').replace(/<[^>]*>/g, '').trim();
      if (th) zeile([para(lauf(p.text), { keepNext: !!p.eintraege.length })]);
    }
    var gesamt = p.eintraege.length;
    p.eintraege.forEach(function (e, i) {
      var leer = !e.titel && !(e.text.replace(/<[^>]*>/g, '').trim());
      var art = p.liste, nr = e.nr, ps = [], kopf = [], st = { left: 400, hanging: 400 };
      if (leer && art !== 'ankreuz' && art !== 'eingabe') return;
      var mit = function (zeichen) { return reintext(zeichen + '\t', art === 'schritte' ? { bold: true } : {}); };
      var tabs = [{ type: D.TabStopType.LEFT, position: 400 }];
      if (art === 'punkte') kopf.push(mit('•'));
      else if (art === 'nummern') kopf.push(mit(nr + '.'));
      else if (art === 'schritte') kopf.push(mit(nr + '.'));
      else if (art === 'ankreuz') kopf.push(mit('☐'));
      else if (art === 'kette') kopf.push(mit(i === 0 ? '▶' : '→'));
      else st = { left: 0, hanging: 0 };
      if (e.titel) kopf.push(reintext(e.titel + (art === 'felder' ? ':' : '') + (e.text.replace(/<[^>]*>/g, '').trim() && (art === 'kacheln' || art === 'agenda' || art === 'skala' || art === 'schritte' || art === 'felder') ? ' ' : ''), { bold: true }));
      var kk = kopf.concat(e.text ? lauf(e.text) : []);
      var extra = { tabStops: tabs, indent: st, keepNext: i < gesamt - 1 || !!p.loesung };
      var pa = [para(kk, extra)];
      if (art === 'eingabe') pa.push(new D.Paragraph({ style: STIL, tabStops: [{ type: D.TabStopType.RIGHT, position: breite - 280, leader: D.LeaderType.UNDERSCORE }],
        spacing: { before: 160, after: 0 }, keepNext: i < gesamt - 1 || !!p.loesung, children: [new D.TextRun({ children: [new D.Tab()] })] }));
      zeile(pa);
    });
    if (p.loesung) {
      var strich = { style: D.BorderStyle.DASHED, size: 6, color: F.rand };
      var lp = para([reintext('Lösung: ', { bold: true })].concat(lauf(p.loesung)));
      zeile([lp], { oben: strich });
    }
    var tab = new D.Table({ rows: rows, width: { size: breite, type: D.WidthType.DXA }, columnWidths: [breite], layout: D.TableLayoutType.FIXED,
      borders: { top: seite, bottom: seite, left: linie, right: seite, insideHorizontal: keine, insideVertical: keine } });
    // Alternativtext der Tabelle für Bildschirmleser (docx 9 kennt ihn nicht: Elemente von Hand an w:tblPr)
    var pr = tab.root && tab.root.filter(function (k) { return k && k.rootKey === 'w:tblPr'; })[0];
    if (pr) {
      var kt = LW.kasten.klartext(block, { loesung: false });
      pr.root.push(X('w:tblCaption', { 'w:val': p.titel }));
      pr.root.push(X('w:tblDescription', { 'w:val': kt.replace(/\s+/g, ' ').slice(0, 1000) }));
    }
    ctx.kaesten = (ctx.kaesten || 0) + 1;
    // Abstand zum nächsten Block: Word schiebt Tabellen sonst an den nächsten Absatz
    return [tab, new D.Paragraph({ style: STIL, spacing: { before: 0, after: 0, line: 120, lineRule: 'exact' }, children: [] })];
  }

  /* Blöcke von..bis -> je Block eine Liste von docx-Elementen (Promises). zuordnung = listenZuordnung über alle bloecke.
     opt (nur im Haupttext): umbruch = «Seitenumbruch davor» schreiben; ohneUmbruch(i), anker(i) (Läufe für den Absatz), bruch(i) (Umbruch erzwingen). */
  function bloeckeBauen(D, ctx, bloecke, von, bis, zuordnung, opt) {
    opt = opt || {};
    var ketten = [];
    for (var i = von; i < bis; i++) ketten.push(einBlock(i));
    return ketten;
    function einBlock(i) {
      var b = bloecke[i];
      return blockInhalt(b, i).then(function (el) {
        // Ziel ohne eigenen Platz für die Textmarke (selten): kaum sichtbarer Absatz mit Textmarke davor
        if (b && ctx.marken[b.id] && !ctx.gesetzt[b.id]) {
          el = [new D.Paragraph({ style: ctx.ids.standard, spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' }, children: mitMarke(D, ctx, b.id, []) })].concat(el);
        }
        return el;
      });
    }
    function blockInhalt(b, i) {
      if (!b || typeof b !== 'object') return Promise.resolve([]);
      try {
        var anker = opt.anker ? opt.anker(i) : null, wil = !!(opt.umbruch && !(opt.ohneUmbruch && opt.ohneUmbruch(i))), bruch = !!(opt.bruch && opt.bruch(i));
        var ei = ctx.blockLaeufe && b.id != null ? ctx.blockLaeufe[b.id] : null;   // EX-NF02: am Absatz verankerte Objekte (einmal)
        if (ei && ei.length) { anker = (anker || []).concat(ei); delete ctx.blockLaeufe[b.id]; }
        if (b.typ === 'absatz') {
          var ex = regelAbweichung(ctx, b, bloecke[i + 1], wil);
          if (bruch && !ex.pageBreakBefore) ex.pageBreakBefore = true;
          if (anker && anker.length) ex.vorLaeufe = anker;
          return Promise.resolve([absatz(D, ctx, b, zuordnung[i], Object.keys(ex).length ? ex : undefined)]);
        }
        // Andere Blöcke tragen keinen Umbruch in Word: ein kaum sichtbarer Absatz davor trägt Anker und Seitenumbruch
        var vorab = [];
        var sv = wil && LW.umbruch && !alt() && LW.umbruch(ctx.doc, b).seiteVorher;
        if ((anker && anker.length) || sv || bruch) vorab.push(new D.Paragraph({ style: ctx.ids.standard, pageBreakBefore: !!(sv || bruch), spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' }, children: anker || [] }));
        if (b.typ === 'tabelle') return Promise.resolve(vorab.concat([tabelle(D, ctx, b)]));
        if (b.typ === 'bild') return bild(D, ctx, b).then(function (el) { return vorab.concat(el); });
        if (b.typ === 'feld') return Promise.resolve(vorab.concat(feld(D, ctx, b)));
        if (b.typ === 'verzeichnis') return Promise.resolve(vorab.concat(verzeichnis(D, ctx, b)));
        if (b.typ === 'kasten' && LW.kasten) return Promise.resolve(vorab.concat(kasten(D, ctx, b)));
      } catch (e) {
        console.warn('LW Word-Export: Block', b.typ, e);
        ctx.meldungen.push('Ein Block vom Typ «' + b.typ + '» liess sich nicht in die Word-Datei übertragen und fehlt dort.');
        return Promise.resolve([]);
      }
      var name = (LW.blocktypen && LW.blocktypen[b.typ] && LW.blocktypen[b.typ].name) || b.typ || 'unbekannt';
      ctx.uebersprungen[name] = (ctx.uebersprungen[name] || 0) + 1;
      return Promise.resolve(vorab.length ? vorab : []);
    }
  }
  /* Ein Rahmen -> Liste von docx-Elementen (Promise). opt: siehe bloeckeBauen */
  function rahmenInhalt(D, ctx, rahmen, opt) {
    var bloecke = LW.rahmenBloecke(rahmen, ctx.doc);
    var zuordnung = listenZuordnung(D, bloecke, ctx.numbering);
    if (ctx.kom) ctx.kom.plane(bloecke);
    var ketten = bloeckeBauen(D, ctx, bloecke, 0, bloecke.length, zuordnung, opt);
    // Absätze und Tabellen sind hier schon gebaut (ohne Warten): ein noch offener Kommentarbereich endet am Schluss dieses Rahmens
    var offen = ctx.kom ? ctx.kom.schliesseOffene(D) : [];
    return Promise.all(ketten).then(function (teile) {
      var alle = [].concat.apply([], teile);
      if (offen.length) alle.push(winzig(D, ctx, offen));
      return alle;
    });
  }

  /* ---------- Etappe 4: freie Objekte und freie Textrahmen ----------
     Dokument: Objekte (alles ausser Textrahmen) werden verankerte, frei platzierte Bilder (Lage relativ zur Seite, ohne Textumbruch,
     hinter dem Text, wenn sie in der Stapelfolge vor dem Satzspiegel stehen, sonst davor). Freie Textrahmen werden verankerte Textfelder.
     Verankert wird am ersten Absatz der Seite, damit das Objekt auf der richtigen Seite steht.
     Präsentation: jede Folie ist ein eigener Abschnitt im Hochformat; Objekte stehen dort als Bild in Lesereihenfolge im Text. */
  function emu(mm) { return Math.round((+mm || 0) * 36000); }
  function px(mm) { return Math.max(1, Math.round((+mm || 0) * 96 / 25.4)); }
  function drehWinkel(r) { var d = +r.drehung || 0; d = ((d % 360) + 360) % 360; return d ? Math.round(d * 100) / 100 : 0; }
  function objName(r) { return r.typ === 'bild' ? 'Bild' : (LW.rahmentypen && LW.rahmentypen[r.typ] && LW.rahmentypen[r.typ].name) || 'Objekt'; }
  function wo(ctx, si) { return ctx.praes ? 'auf Folie ' + (si + 1) : si < 0 ? 'im Folienmaster' : 'auf Seite ' + (si + 1); }
  /* Link eines Objekts: Webadresse und E-Mail gehen an Bildern; Sprünge auf Seiten oder Absätze kennt Word an Bildern nicht */
  function objektLink(ctx, r, si) {
    var l = String(r.link || '').trim();
    if (!l) return null;
    if (/^(https?:|mailto:)/i.test(l)) return l;
    ctx.meldungen.push('Ein Sprung an einem Objekt ' + wo(ctx, si) + ' ist in Word nicht möglich und weggelassen (Links auf Webadressen und E-Mail gehen).');
    return null;
  }
  /* Textumbruch (K-07): r.umfluss 'rechteck' = Quadrat, 'oben-unten' = Oben und unten, 'kontur' = Passend; Abstand (mm) in margins (EMU).
     gilt = true nur, wenn der Umfluss im Werkzeug auf den Fliesstext der Seite wirkt (seiteInhalt prüft das mit LW.umfluss.hindernisse); sonst bleibt es
     «Vor/hinter dem Text» wie bisher. Text läuft in Word nur im Fliesstext um (nicht in freien Textfeldern); dort steht eine Meldung. */
  function floating(D, r, hinten, z, ctx, gilt) {
    var f = { horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.PAGE, offset: emu(r.x) },
      verticalPosition: { relative: D.VerticalPositionRelativeFrom.PAGE, offset: emu(r.y) },
      behindDocument: !!hinten, allowOverlap: true, lockAnchor: true, layoutInCell: true, zIndex: z,
      wrap: { type: D.TextWrappingType.NONE } };
    var art = gilt && !hinten && LW.umfluss && LW.umfluss.art ? LW.umfluss.art(r) : null;
    if (art) {
      var a = emu(LW.umfluss.abstand(r));
      f.margins = { top: a, bottom: a, left: a, right: a };
      // Das Werkzeug lässt den Text nur auf der grösseren Seite stehen (Entscheid K-07): in Word «grösste Seite»
      if (art === 'rechteck') f.wrap = { type: D.TextWrappingType.SQUARE, side: D.TextWrappingSide ? D.TextWrappingSide.LARGEST : 'largest' };
      else if (art === 'oben-unten') f.wrap = { type: D.TextWrappingType.TOP_AND_BOTTOM };
      else f.wrap = { type: D.TextWrappingType.TIGHT, side: D.TextWrappingSide ? D.TextWrappingSide.LARGEST : 'largest' };
      if (ctx) { ctx.umfluss[art === 'oben-unten' ? 'obenUnten' : art] += 1; }
    }
    return f;
  }
  /* ---------- EX-NF02: am Absatz verankerte Objekte (rahmen.anker, Modell M2-A) ----------
     Ein Objekt mit LW.anker(r) hängt in Word am Absatz anker.block (Haupttext der Story oder Absatz im Fliesstext der Seite), nicht am Seitenanfang:
     'inline' = Bild/Textfeld im Absatz am Absatzanfang (wp:inline), 'ueber' = frei, Lage relativ zum Absatz (0), Spalte (0), Umbruch «Oben und unten»,
     'eigen' = frei, Spalte + dx, Absatz + dy, Umfluss wie bisher. Rückfall (Lage fest auf der Seite wie bisher, mit Meldung): Absatz nicht im Export (gelöscht, in
     einem Textfeld, kein Absatz), Objekt gruppiert (die Gruppe in Word braucht Seitenlage) oder Teil einer Kette, Textrahmen mit Fussnoten/Verzeichnis. */
  var ANKER_LUECKE_MM = 2;   // Abstand unter einem Objekt «über dem Text» (wie 13i-anker.js)
  var ANKER_GRUND = { gruppe: 'gruppierte Objekte bleiben in Word an der Seite', kette: 'Textrahmen einer Kette bleiben in Word an der Seite',
    ende: 'Textrahmen mit Fussnoten oder Verzeichnis stehen am Seitenende', absatz: 'der Absatz steht in Word nicht im Text dieser Seite (gelöscht oder nicht im Haupttext)' };
  /* r, istZiel(blockId) (Absatz im Export?), ketteFeld (ctx.ketteFeld) -> null (kein Anker) | { art, block, dx, dy } | { grund } */
  function ankerPlan(r, istZiel, ketteFeld) {
    var a = LW.anker ? LW.anker(r) : null;
    if (!a) return null;
    if (r.gruppe) return { grund: 'gruppe' };
    if (r.story || (ketteFeld && ketteFeld[r.id])) return { grund: 'kette' };
    if (r.typ === 'text' && !textfeldGeht(r)) return { grund: 'ende' };
    if (a.block == null || !istZiel || !istZiel(a.block)) return { grund: 'absatz' };
    return { art: a.art, block: a.block, dx: +a.dx || 0, dy: +a.dy || 0 };
  }
  /* Positionsangaben für docx (floating) je Art; null = inline (ohne floating) */
  function ankerLage(D, r, plan, hinten, z, ctx, gilt) {
    if (plan.art === 'inline') return null;
    var H = D.HorizontalPositionRelativeFrom, V = D.VerticalPositionRelativeFrom;
    if (plan.art === 'ueber') {
      return { horizontalPosition: { relative: H.COLUMN, offset: 0 }, verticalPosition: { relative: V.PARAGRAPH, offset: 0 },
        behindDocument: false, allowOverlap: true, lockAnchor: true, layoutInCell: true, zIndex: z,
        wrap: { type: D.TextWrappingType.TOP_AND_BOTTOM }, margins: { top: 0, bottom: emu(ANKER_LUECKE_MM), left: 0, right: 0 } };
    }
    var f = floating(D, r, hinten, z, ctx, gilt);   // 'eigen': Umfluss wie bisher, nur die Bezüge ändern sich
    f.horizontalPosition = { relative: H.COLUMN, offset: emu(plan.dx) };
    f.verticalPosition = { relative: V.PARAGRAPH, offset: emu(plan.dy) };
    return f;
  }
  /* Absatz-Ids, an die sich ein Objekt dieser Seite hängen lässt: Absätze der Hauptstory (ctx.storyAbsaetze) und des Fliesstexts dieser Seite (seitenZiele) */
  function ankerZielPruefer(ctx, seitenZiele) {
    return function (id) {
      var h = Object.prototype.hasOwnProperty;
      return !!((seitenZiele && h.call(seitenZiele, id)) || (ctx.storyAbsaetze && h.call(ctx.storyAbsaetze, id)));
    };
  }
  /* Objekt -> ImageRun (verankert, wenn opt.anker), oder null mit Meldung */
  /* Etappe 5: Video und Ton (typ 'medium') als Vorschaubild (posterId, sonst Bild des Rahmentyps); Zeichnung als Bild des Rahmentyps,
     ohne ein solches werden die Striche hier selbst gezeichnet. Übergänge und Animationen gibt es in Word nicht; sie entfallen ohne Hinweis. */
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
  /* Spiegeln (K-11a, spiegelH/spiegelV): Bild und Form tragen in Word transformation.flip (<a:xfrm flipH/flipV>), die Drehung bleibt unverändert,
     denn auch Word spiegelt zuerst und dreht dann um die Mitte. Eine Form mit Text wird dagegen selbst gespiegelt gemalt (Form gespiegelt, Text darüber
     ungespiegelt), sonst stünde der Text spiegelverkehrt im Bild; solche Bilder tragen gespiegelt = true und bekommen kein flip. */
  function formMitTextGespiegelt(r, doc, ppmm) {
    var def = LW.rahmentypen && LW.rahmentypen[r.typ];
    if (r.typ !== 'form' || !(r.spiegelH || r.spiegelV) || !String(r.text || '').trim() || !def || !def.male) return null;
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(r.b * ppmm)); c.height = Math.max(1, Math.round(r.h * ppmm));
    var ctx = c.getContext('2d'), sx = r.spiegelH ? -1 : 1, sy = r.spiegelV ? -1 : 1;
    ctx.save(); ctx.scale(ppmm, ppmm); ctx.translate(sx < 0 ? r.b : 0, sy < 0 ? r.h : 0); ctx.scale(sx, sy);
    def.male(Object.assign({}, r, { text: '' }), doc, ctx, r.b, r.h); ctx.restore();
    ctx.save(); ctx.scale(ppmm, ppmm);
    def.male(r, doc, new Proxy(ctx, { get: function (t, k) { if (k === 'fill' || k === 'stroke') return function () {}; var v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set: function (t, k, v) { t[k] = v; return true; } }), r.b, r.h);
    ctx.restore();
    var d = c.toDataURL('image/png');
    return { dataUrl: d, bytes: bytesAusDataUrl(d), bpx: c.width, hpx: c.height, mime: 'image/png', gespiegelt: true };
  }
  function objektAlsBild(r, doc) {
    try { var fm = formMitTextGespiegelt(r, doc, 12); if (fm) return Promise.resolve(fm); } catch (e) { /* weiter mit dem gewöhnlichen Bild */ }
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
  function objektBild(D, ctx, r, si, opt) {
    return Promise.resolve().then(function () { return objektAlsBild(r, ctx.doc); }).then(function (p) {
      // Bildrahmen mit SVG-Medium: als PNG gerastert einbetten
      if (p && p.bytes && /svg/i.test(String(p.mime || ''))) {
        return svgAlsPng({ bytes: function () { return p.bytes; } }, px(+r.b || 10), px(+r.h || 10)).then(function (q) { return { bytes: q.bytes, mime: 'image/png' }; });
      }
      return p;
    }).then(function (p) {
      var mime = String((p && p.mime) || ''), typ = /jpe?g/i.test(mime) ? 'jpg' : /png/i.test(mime) ? 'png' : null;
      if (!p || !p.bytes || !typ) throw new Error('kein Bild');
      var bMm = +r.b || 10, hMm = +r.h || 10;
      if (opt.breiteMax && bMm > opt.breiteMax) { hMm = hMm * opt.breiteMax / bMm; bMm = opt.breiteMax; }
      var alt = r.dekorativ ? '' : String(r.alt || '');
      var o = { type: typ, data: p.bytes, transformation: { width: px(bMm), height: px(hMm) },
        altText: { name: (opt.marke || '') + objName(r), title: alt, description: alt } };
      var rot = drehWinkel(r); if (rot) o.transformation.rotation = rot;
      if ((r.typ === 'bild' || r.typ === 'form') && !p.gespiegelt && (r.spiegelH || r.spiegelV)) o.transformation.flip = { horizontal: !!r.spiegelH, vertical: !!r.spiegelV };
      if (r.dekorativ) o.decorative = true;
      var link = objektLink(ctx, r, si); if (link) o.link = link;
      if ('lage' in opt) { if (opt.lage) o.floating = opt.lage; }   // EX-NF02: am Absatz verankert (null = inline)
      else if (opt.anker) o.floating = floating(D, r, opt.hinten, opt.z, ctx, opt.umfluss);
      ctx.objekte.bilder += 1;
      if (r.typ === 'medium') ctx.objekte.medien += 1;
      return new D.ImageRun(o);
    }).catch(function () {
      ctx.meldungen.push('Ein Objekt («' + objName(r) + '») ' + wo(ctx, si) + ' liess sich nicht in ein Bild umrechnen und fehlt.');
      return null;
    });
  }
  /* Freier Textrahmen -> verankertes Textfeld (ohne Rand, ohne Füllung, Innenabstand 0). Nicht möglich bei Fussnoten (gibt es in
     Word-Textfeldern nicht) und Verzeichnissen: dann null, der Text kommt ans Seitenende. */
  function textfeldGeht(r) {
    return LW.rahmenBloecke(r).every(function (b) {
      if (!b) return true;
      if (b.typ === 'verzeichnis') return false;
      return !LW.dossier.htmlStellen(b).some(function (st) { return st.html.indexOf('data-lw-fn') >= 0; });
    });
  }
  /* Runde 14: Gestaltung eines Textrahmens (r.stil, 13c-rahmenstil.js) -> { solidFill, outline } für das Textfeld (a:solidFill, a:ln mit Breite in EMU und Farbe).
     Ohne stil, ohne Füllung und ohne Kontur bleibt es beim bisherigen Aufbau (ohne Füllung, ohne Linie), die XML ist dann dieselbe wie vorher. */
  function textfeldStil(ctx, r) {
    var st = r && r.stil && typeof r.stil === 'object' ? r.stil : null, aus = { solidFill: null, outline: { type: 'noFill' } };
    if (!st) return aus;
    var f = st.fuellung ? farbHex(ctx.doc, st.fuellung, null) : null;
    if (f) aus.solidFill = { type: 'rgb', value: f };
    var k = st.kontur && typeof st.kontur === 'object' ? st.kontur : null, kf = k && k.farbe ? farbHex(ctx.doc, k.farbe, null) : null, kb = k ? +k.breite : 0;
    if (kf && kb > 0) aus.outline = { width: Math.max(1, Math.round(kb * 12700)), type: 'solidFill', solidFillType: 'rgb', value: kf };   // Breite in pt -> EMU (1 pt = 12 700)
    return aus;
  }
  function textfeld(D, ctx, r, si, opt) {
    // X-01b Weg A: erstes Feld einer verketteten Kette trägt den ganzen Text der Story, die Folgefelder bleiben leer (die Nachbearbeitung macht daraus linkedTxbx)
    var kf = ctx.ketteFeld && ctx.ketteFeld[r.id];
    return (kf ? (kf.k === 0 ? rahmenInhalt(D, ctx, { bloecke: kf.kette.bloecke }) : Promise.resolve([])) : rahmenInhalt(D, ctx, r)).then(function (kinder) {
      if (!kinder.length) kinder = [new D.Paragraph({ style: ctx.ids.standard, children: [] })];
      if (r.link) ctx.meldungen.push('Der Link an einem Textrahmen ' + wo(ctx, si) + ' ist in Word nicht übernommen (der Text selbst steht im Textfeld).');
      ctx.objekte.textfelder += 1;
      var tfs = textfeldStil(ctx, r);
      return new D.WpsShapeRun({ type: 'wps', children: kinder,
        transformation: { width: px(r.b), height: px(r.h), rotation: drehWinkel(r) || undefined },
        floating: 'lage' in opt ? (opt.lage || undefined) : floating(D, r, opt.hinten, opt.z, ctx, opt.umfluss),
        outline: tfs.outline, solidFill: tfs.solidFill || undefined,
        bodyProperties: { margins: { left: 0, right: 0, top: 0, bottom: 0 }, verticalAnchor: D.VerticalAnchor ? D.VerticalAnchor.TOP : 't', noAutoFit: true },
        altText: { name: (opt.marke || '') + (kf ? 'LWK' + kf.kette.n + '-' + kf.k + '~' : '') + 'Textrahmen', description: String(r.alt || '') } });
    });
  }
  function lesefolge(liste) {
    return liste.map(function (r, i) { return { r: r, i: i }; }).sort(function (a, b) {
      return ((+a.r.y || 0) - (+b.r.y || 0)) || ((+a.r.x || 0) - (+b.r.x || 0)) || (a.i - b.i);
    }).map(function (e) { return e.r; });
  }

  /* ---------- X-01a Teil 3: Gruppen als echte Word-Gruppe (wpg:wgp in wp:anchor) ----------
     Weg B (Nachbearbeitung): docx 9.16.0 hat kein ShapeGroupRun; WpgGroupRun setzt Bildkinder nicht und kennt keine Schachtelung. Darum schreibt der Export die Objekte
     wie bisher als einzelne Anker, nur mit einer Marke «LWG<n>~» im Namen (wp:docPr name); nach D.Packer.toBlob fasst gruppenNachziehen(xml, info) die Anker
     einer Gruppe in word/document.xml zu einer Gruppe zusammen (wie gruppenNachziehen in 42-export-pptx.js) und entfernt die Marken.
     Gruppe ohne Drehung: off = chOff, ext = chExt = Umhüllende der Kinder (Stufe 1). Gruppe mit Drehung: Kinder um die Mitte zurückgedreht, rot an der Gruppe
     (Stufe 2). Spiegelung: kein flip an der Gruppe, die Kinder tragen flipH/flipV schon. Verschachtelt: innere Gruppen zuerst (wpg:grpSp in wpg:wgp).
     Rückfall (Meldung «Gruppe in Word aufgelöst», Kinder einzeln wie bisher): ein Mitglied ist kein verankertes Objekt (Haupttext, Textrahmen mit Fussnoten oder
     Verzeichnis, Bild nicht umrechenbar), Mitglieder hängen an verschiedenen Absätzen, haben verschiedene Ebene (vor/hinter dem Text) oder verschiedenen Textumbruch,
     ein fremdes Objekt liegt in der Stapelfolge zwischen den Mitgliedern. Textumbruch: die Gruppe trägt den Umbruch ihrer Mitglieder (alle gleich); Word umfliesst
     sie als Ganzes. Ausschalten: LW.docxExport.ohneGruppen = true oder LW.docxExport.alt = true. */
  LW.docxExport.ohneGruppen = false;
  function ohneGruppen() { return alt() || LW.docxExport.ohneGruppen === true; }
  function gruppenMarke(ctx, r, si) {
    if (ctx.praes || ohneGruppen() || !r || !r.gruppe) return '';
    ctx.gruppenMarken.push({ si: si, id: r.id });
    return 'LWG' + (ctx.gruppenMarken.length - 1) + '~';
  }
  function gruppenSeite(ctx, seite, si, alle) {
    if (ctx.praes || ohneGruppen() || !alle.some(function (r) { return r.gruppe; })) return;
    ctx.gruppenSeiten[si] = { gruppen: JSON.parse(JSON.stringify(seite.gruppen || {})), rahmen: alle.filter(function (r) { return r.gruppe; }).map(function (r) { return { id: r.id, gruppe: r.gruppe }; }) };
  }

  /* xml: word/document.xml; info: { marken: [{ si, id }], seiten: { si: { gruppen, rahmen: [{ id, gruppe }] } } } -> { xml, meldungen, gebildet, aufgeloest } */
  function gruppenNachziehen(xml, info) {
    var res = { xml: xml, meldungen: [], gebildet: 0, aufgeloest: 0 };
    if (!info || !info.marken || !info.marken.length || xml.indexOf('name="LWG') < 0) return res;
    var PI = Math.PI, MARKE = /name="LWG(\d+)~/;
    // 1. Zeichnungen auf oberster Ebene (nicht in Textfeldern) samt Absatznummer
    var tok = /<w:p(?=[ >\/])[^>]*>|<\/w:p>|<w:drawing>|<\/w:drawing>/g, t, tiefe = 0, pn = 0, von = -1, dr = [];
    while ((t = tok.exec(xml))) {
      var s = t[0];
      if (s === '<w:drawing>') { if (tiefe++ === 0) von = t.index; }
      else if (s === '</w:drawing>') { if (--tiefe === 0) dr.push({ von: von, bis: t.index + s.length, p: pn }); }
      else if (tiefe === 0 && s !== '</w:p>') pn++;
    }
    var maxId = 0, im, idRe = /<wp:docPr id="(\d+)"/g;
    while ((im = idRe.exec(xml))) maxId = Math.max(maxId, +im[1]);
    var items = {}, alleAnker = [];
    dr.forEach(function (d) {
      var kopfEnde = xml.indexOf('<a:graphic ', d.von);
      if (kopfEnde < 0 || kopfEnde > d.bis) return;
      var kopf = xml.slice(d.von + 11, kopfEnde), tag = /^<wp:anchor\b[^>]*>/.exec(kopf);
      if (!tag) return;
      var it = { von: d.von, bis: d.bis, p: d.p, ok: true, rh: +(/relativeHeight="(-?\d+)"/.exec(tag[0]) || [0, 0])[1] };
      alleAnker.push(it);
      var mk = MARKE.exec(kopf); if (!mk) return;
      var m = info.marken[+mk[1]]; if (!m) return;
      it.n = +mk[1]; it.si = m.si; it.id = m.id;
      var ph = /<wp:positionH relativeFrom="page"><wp:posOffset>(-?\d+)<\/wp:posOffset><\/wp:positionH>/.exec(kopf), pv = /<wp:positionV relativeFrom="page"><wp:posOffset>(-?\d+)<\/wp:posOffset><\/wp:positionV>/.exec(kopf);
      var ex = /<wp:extent cx="(\d+)" cy="(\d+)"\/>/.exec(kopf), ee = /<wp:effectExtent[^>]*\/>/.exec(kopf), dp = /<wp:docPr\b[^>]*>/.exec(kopf);
      var gd = /<a:graphicData\b[^>]*>/.exec(xml.slice(kopfEnde, d.bis)), ende = xml.lastIndexOf('</a:graphicData>', d.bis);
      if (!ph || !pv || !ex || !ee || !dp || !gd || ende < 0 || xml.slice(d.von - 5, d.von) !== '<w:r>' || xml.slice(d.bis, d.bis + 6) !== '</w:r>') { it.ok = false; return; }
      var dpEnde = dp[0].slice(-2) === '/>' ? dp.index + dp[0].length : kopf.indexOf('</wp:docPr>', dp.index) + 11;
      it.docPr = kopf.slice(dp.index, dpEnde).replace(MARKE, 'name="');
      it.tag = tag[0].replace(/ relativeHeight="-?\d+"/, '');
      it.vor = kopf.slice(tag[0].length, kopf.indexOf('<wp:positionH'));
      it.wrap = kopf.slice(ee.index + ee[0].length, dp.index);
      it.inner = xml.slice(kopfEnde + gd.index + gd[0].length, ende);
      it.run = [d.von - 5, d.bis + 6];
      var xf = /<a:xfrm([^>]*)>\s*<a:off x="-?\d+" y="-?\d+"\/>/.exec(it.inner), rot = xf && /\brot="(-?\d+)"/.exec(xf[1]);
      if (!xf || !(it.inner.indexOf('<pic:pic') === 0 || it.inner.indexOf('<wps:wsp>') === 0)) { it.ok = false; return; }
      it.xf = xf[0];
      it.geo = { x: +ph[1], y: +pv[1], w: +ex[1], h: +ex[2], rot: rot ? +rot[1] : 0 };
      items[m.id] = it;
    });
    // 2. je Seite: Gruppenbaum, Prüfung, Geometrie
    var edits = [], rueck = {};
    function drehe(px, py, cx, cy, a) { var c = Math.cos(a), sn = Math.sin(a), dx = px - cx, dy = py - cy; return [cx + dx * c - dy * sn, cy + dx * sn + dy * c]; }
    Object.keys(info.seiten || {}).forEach(function (sk) {
      var sd = info.seiten[sk], gr = sd.gruppen || {}, N = {}, mit = {}, rahmenIds = {};
      var si = +sk;
      sd.rahmen.forEach(function (r) { rahmenIds[r.id] = true; (mit[r.gruppe] = mit[r.gruppe] || []).push(r.id); N[r.gruppe] = N[r.gruppe] || { key: r.gruppe }; });
      Object.keys(gr).forEach(function (k) { N[k] = N[k] || { key: k }; });
      Object.keys(N).forEach(function (k) {
        var n = N[k]; n.kinder = []; n.direkt = mit[k] || [];
        var e = gr[k], p = e && e.eltern; n.eltern = p && p !== k && N[p] ? N[p] : null;
      });
      Object.keys(N).forEach(function (k) { if (N[k].eltern) N[k].eltern.kinder.push(N[k]); });
      function blaetter(n, tief) { var l = n.direkt.slice(); if (tief < 60) n.kinder.forEach(function (c) { l = l.concat(blaetter(c, tief + 1)); }); return l; }
      Object.keys(N).forEach(function (k) { N[k].blaetter = blaetter(N[k], 0); });
      var seitenAnker = alleAnker;   // Stapelfolge: alle Anker der Datei im selben Absatz
      Object.keys(N).forEach(function (k) {
        var n = N[k], ids = n.blaetter;
        n.ok = false;
        if (ids.length < 2) return;
        var its = ids.map(function (id) { return items[id]; }), warum = null, i;
        if (its.some(function (x) { return !x; })) warum = 'ein Mitglied steht in Word nicht als verankertes Objekt (Haupttext, Textrahmen mit Fussnoten oder Verzeichnis, oder ein Objekt, das sich nicht umrechnen liess)';
        else if (its.some(function (x) { return !x.ok; })) warum = 'ein Mitglied lässt sich in Word nicht in eine Gruppe aufnehmen';
        else if (its.some(function (x) { return x.p !== its[0].p; })) warum = 'die Mitglieder hängen an verschiedenen Absätzen';
        else if (its.some(function (x) { return x.tag !== its[0].tag || x.wrap !== its[0].wrap; })) warum = 'die Mitglieder liegen auf verschiedener Ebene (vor/hinter dem Text) oder haben verschiedenen Textumbruch';
        else {
          var lo = Math.min.apply(null, its.map(function (x) { return x.rh; })), hi = Math.max.apply(null, its.map(function (x) { return x.rh; }));
          for (i = 0; i < seitenAnker.length; i++) {
            var a = seitenAnker[i];
            if (its.indexOf(a) < 0 && a.p === its[0].p && a.rh > lo && a.rh < hi) { warum = 'ein anderes Objekt liegt in der Stapelfolge zwischen den Mitgliedern'; break; }
          }
        }
        if (warum) { n.warum = warum; return; }
        n.ok = true; n.items = its;
      });
      // nächste gebildete Nachkommen
      function gebildeteKinder(n) { var l = []; n.kinder.forEach(function (c) { if (c.ok) l.push(c); else l = l.concat(gebildeteKinder(c)); }); return l; }
      var wurzeln = [];
      Object.keys(N).forEach(function (k) {
        var n = N[k]; if (!n.ok) return;
        var a = n.eltern; while (a && !a.ok) a = a.eltern;
        n.formEltern = a || null; n.fk = gebildeteKinder(n);
        if (!a) wurzeln.push(n);
      });
      Object.keys(N).forEach(function (k) {   // Meldungen: aufgelöste Gruppen (nur die oberste je Kette)
        var n = N[k]; if (n.ok || !n.warum) return;
        var a = n.eltern, verdeckt = false; while (a) { if (!a.ok && a.warum) verdeckt = true; a = a.eltern; }
        if (verdeckt) return;
        res.aufgeloest++; res.meldungen.push('Gruppe in Word aufgelöst (Seite ' + (si + 1) + '): ' + n.warum + '; die Objekte stehen dort einzeln.');
      });
      // Geometrie wie in 42-export-pptx.js: von oben nach unten die Kinder in den Raum der Gruppe zurückdrehen
      function huelleVon(g) {
        var x0 = g.x, y0 = g.y, w = g.w, h = g.h;
        if (g.rot % 21600000) {
          var a = (g.rot / 60000) * PI / 180, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a)), mx = x0 + w / 2, my = y0 + h / 2, w2 = w * c + h * sn, h2 = w * sn + h * c;
          w = Math.round(w2); h = Math.round(h2); x0 = Math.round(mx - w2 / 2); y0 = Math.round(my - h2 / 2);
        }
        return [x0, y0, x0 + w, y0 + h];
      }
      function umhuelle(list) {
        var l = null, o = null, r = null, u = null;
        list.forEach(function (it) {
          var b = huelleVon(it.geo);
          l = l === null ? b[0] : Math.min(l, b[0]); o = o === null ? b[1] : Math.min(o, b[1]); r = r === null ? b[2] : Math.max(r, b[2]); u = u === null ? b[3] : Math.max(u, b[3]);
        });
        return [l, o, r, u];
      }
      function rechne(k, eff) {
        var e = gr[k.key], rel = ((((e ? +e.drehung || 0 : 0) - eff) % 360) + 360) % 360;
        if (rel < 0.005 || rel > 359.995) rel = 0;
        if (rel) {
          var a = rel * PI / 180, l = null, o = null, r = null, u = null;
          k.items.forEach(function (it) {
            var g = it.geo, w = g.w, h = g.h, mx = g.x + w / 2, my = g.y + h / 2, dd = g.rot / 60000 * PI / 180;
            [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
              var p = drehe(mx + q[0] * w / 2, my + q[1] * h / 2, mx, my, dd), z = drehe(p[0], p[1], 0, 0, -a);
              l = l === null ? z[0] : Math.min(l, z[0]); r = r === null ? z[0] : Math.max(r, z[0]); o = o === null ? z[1] : Math.min(o, z[1]); u = u === null ? z[1] : Math.max(u, z[1]);
            });
          });
          var c = drehe((l + r) / 2, (o + u) / 2, 0, 0, a), un = Math.round(rel * 60000);
          k.items.forEach(function (it) {
            var g = it.geo, p = drehe(g.x + g.w / 2, g.y + g.h / 2, c[0], c[1], -a);
            g.x = Math.round(p[0] - g.w / 2); g.y = Math.round(p[1] - g.h / 2); g.rot = (((g.rot - un) % 21600000) + 21600000) % 21600000;
          });
        }
        k.rel = rel; k.env = umhuelle(k.items);
        k.fk.forEach(function (kk) { rechne(kk, (eff + rel) % 360); });
      }
      wurzeln.forEach(function (w) { rechne(w, 0); });
      // Ausgabe
      function ersterVon(n) { return Math.min.apply(null, n.items.map(function (x) { return x.run[0]; })); }
      function koerper(it, ox, oy) {
        var g = it.geo, inner = it.inner, kn = ' rot="' + g.rot + '"';
        inner = inner.replace(it.xf, function (all) {
          var attr = /^<a:xfrm([^>]*)>/.exec(all)[1].replace(/\s*\brot="-?\d+"/, '');
          return '<a:xfrm' + (g.rot ? kn : '') + attr + '><a:off x="' + (g.x - ox) + '" y="' + (g.y - oy) + '"/>';
        });
        var cnv = it.docPr.replace('<wp:docPr', '<pic:cNvPr').replace('</wp:docPr>', '</pic:cNvPr>');
        if (inner.indexOf('<pic:pic') === 0) return inner.replace(/<pic:cNvPr\b[^>]*\/>/, function () { return cnv; });
        return inner.replace('<wps:wsp>', function () { return '<wps:wsp>' + cnv.replace(/pic:cNvPr/g, 'wps:cNvPr'); });
      }
      function zeug(n, ox, oy, wurzel) {
        var e = n.env, w = e[2] - e[0], h = e[3] - e[1], rot = n.rel ? ' rot="' + Math.round(n.rel * 60000) + '"' : '';
        var off = wurzel ? '<a:off x="0" y="0"/>' : '<a:off x="' + (e[0] - ox) + '" y="' + (e[1] - oy) + '"/>', ext = '<a:ext cx="' + w + '" cy="' + h + '"/>';
        var ko = [];
        n.items.forEach(function (it) { if (!n.fk.some(function (f) { return f.items.indexOf(it) >= 0; })) ko.push({ pos: it.run[0], x: koerper(it, ox, oy) }); });
        n.fk.forEach(function (f) { ko.push({ pos: ersterVon(f), x: zeug(f, ox, oy, false) }); });
        ko.sort(function (a, b) { return a.pos - b.pos; });
        var id = ++maxId, xf = '<a:xfrm' + rot + '>' + off + ext + off.replace('a:off', 'a:chOff') + ext.replace('a:ext', 'a:chExt') + '</a:xfrm>';
        return (wurzel ? '<wpg:wgp>' : '<wpg:grpSp><wpg:cNvPr id="' + id + '" name="Gruppe"/>') + '<wpg:cNvGrpSpPr/><wpg:grpSpPr>' + xf + '</wpg:grpSpPr>' +
          ko.map(function (q) { return q.x; }).join('') + (wurzel ? '</wpg:wgp>' : '</wpg:grpSp>');
      }
      wurzeln.forEach(function (n) {
        var e = n.env, w = e[2] - e[0], h = e[3] - e[1], erst = n.items.slice().sort(function (a, b) { return a.run[0] - b.run[0]; })[0], rh = Math.min.apply(null, n.items.map(function (x) { return x.rh; }));
        var ee = [0, 0];
        if (n.rel) { var a = n.rel * PI / 180, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a)); ee = [Math.max(0, Math.round((w * c + h * sn - w) / 2)), Math.max(0, Math.round((w * sn + h * c - h) / 2))]; }
        var gid = ++maxId;
        var lauf = '<w:r><w:drawing>' + erst.tag.replace('>', ' relativeHeight="' + rh + '">') + erst.vor + '<wp:positionH relativeFrom="page"><wp:posOffset>' + e[0] + '</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>' + e[1] + '</wp:posOffset></wp:positionV>' +
          '<wp:extent cx="' + w + '" cy="' + h + '"/><wp:effectExtent t="' + ee[1] + '" r="' + ee[0] + '" b="' + ee[1] + '" l="' + ee[0] + '"/>' + erst.wrap + '<wp:docPr id="' + gid + '" name="Gruppe"/><wp:cNvGraphicFramePr/>' +
          '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup">' + zeug(n, e[0], e[1], true) + '</a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>';
        // relativeHeight steht in der ursprünglichen Reihenfolge der Attribute am Ende; Wert ist gesetzt
        edits.push({ von: erst.run[0], bis: erst.run[1], text: lauf });
        n.items.forEach(function (it) { if (it !== erst) edits.push({ von: it.run[0], bis: it.run[1], text: '' }); });
        res.gebildet++;
        function zaehle(q) { var z = 1; q.fk.forEach(function (c) { z += zaehle(c); }); return z; }
        res.gebildet += zaehle(n) - 1;
        if (erst.wrap.indexOf('<wp:wrapNone') < 0) res.meldungen.push('Gruppe mit Textumbruch (Seite ' + (si + 1) + '): Word umfliesst die Gruppe als Ganzes (das Rechteck um alle Mitglieder), nicht die einzelnen Objekte.');
      });
    });
    edits.sort(function (a, b) { return b.von - a.von; });
    var out = xml;
    edits.forEach(function (ed) { out = out.slice(0, ed.von) + ed.text + out.slice(ed.bis); });
    res.xml = out.replace(/name="LWG\d+~/g, 'name="');
    return res;
  }
  function gruppenDatei(ctx, blob) {
    if (!ctx.gruppenMarken.length) return Promise.resolve(blob);
    var jz = window.JSZip ? Promise.resolve() : LW.ladeSkript('lib/jszip.min.js');
    return jz.then(function () { return window.JSZip.loadAsync(blob); }).then(function (zip) {
      return zip.file('word/document.xml').async('string').then(function (x) {
        var r = gruppenNachziehen(x, { marken: ctx.gruppenMarken, seiten: ctx.gruppenSeiten });
        r.meldungen.forEach(function (m) { ctx.meldungen.push(m); });
        LW.docxExport.gruppen = { gebildet: r.gebildet, aufgeloest: r.aufgeloest };
        zipText(zip, 'word/document.xml', r.xml);
        return zip.generateAsync({ type: 'blob', mimeType: blob.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
      });
    }).catch(function (e) {
      if (window.console) console.warn('LW Word Gruppen', e);
      ctx.meldungen.push('Gruppen liessen sich nicht in die Word-Datei übernehmen; die Objekte stehen dort einzeln.');
      return blob;
    });
  }

  /* ---------- NF-04 (M2-F): gespiegelte Ränder (doc.bogen.gespiegelt, 11b-bogen.js von M1) ----------
     Die Bibliothek docx kennt w:mirrorMargins nicht: nach D.Packer.toBlob in word/settings.xml einsetzen (Reihenfolge nach CT_Settings:
     nach den Elementen in SETTINGS_VOR, vor allen anderen). Ränder bleiben wie D.seitenRaender: left = innen (raender.l), right = aussen. */
  var SETTINGS_VOR = { writeProtection: 1, view: 1, zoom: 1, removePersonalInformation: 1, removeDateAndTime: 1, doNotDisplayPageBoundaries: 1, displayBackgroundShape: 1,
    printPostScriptOverText: 1, printFractionalCharacterWidth: 1, printFormsData: 1, embedTrueTypeFonts: 1, embedSystemFonts: 1, saveSubsetFonts: 1, saveFormsData: 1 };
  function spiegelSettings(xml) {
    if (/<w:mirrorMargins\b/.test(xml)) return xml;
    var auf = /<w:settings\b[^>]*>/.exec(xml); if (!auf) return xml;
    var ab = auf.index + auf[0].length, re = /<w:(\w+)\b[^>]*?(\/>|>)/g, m, stelle = -1;
    re.lastIndex = ab;
    while ((m = re.exec(xml))) {
      if (!SETTINGS_VOR[m[1]]) { stelle = m.index; break; }
      if (m[2] === '>') { var zu = xml.indexOf('</w:' + m[1] + '>', re.lastIndex); if (zu < 0) return xml; re.lastIndex = zu + m[1].length + 5; }
    }
    if (stelle < 0) stelle = xml.indexOf('</w:settings>');
    if (stelle < 0) return xml;
    return xml.slice(0, stelle) + '<w:mirrorMargins/>' + xml.slice(stelle);
  }
  function spiegelDatei(ctx, doc, blob) {
    var b = LW.bogenAktiv ? LW.bogenAktiv(doc) : null;
    if (!b || !b.gespiegelt) return Promise.resolve(blob);
    var jz = window.JSZip ? Promise.resolve() : LW.ladeSkript('lib/jszip.min.js');
    return jz.then(function () { return window.JSZip.loadAsync(blob); }).then(function (zip) {
      var f = zip.file('word/settings.xml'); if (!f) throw new Error('settings.xml fehlt');
      return f.async('string').then(function (x) {
        zipText(zip, 'word/settings.xml', spiegelSettings(x));
        LW.docxExport.gespiegelt = true;
        return zip.generateAsync({ type: 'blob', mimeType: blob.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
      });
    }).catch(function (e) {
      if (window.console) console.warn('LW Word gespiegelte Ränder', e);
      ctx.meldungen.push('Die gespiegelten Ränder liessen sich nicht in die Word-Datei übernehmen; dort gelten links und rechts.');
      return blob;
    });
  }

  /* ---------- X-01b: verkettete Textfelder (linkedTxbx) ----------
     Heute und als Vorgabe (Weg B, Fragmente): Jedes Textfeld einer Kette im Werkzeug enthält nur SEINEN Anteil (Blöcke der Kopie), die Felder sind in Word nicht
     verkettet; ist der Text in Word länger (andere Schrift), wird er im Feld abgeschnitten. Meldung im Bericht. Ein Absatz, den das Werkzeug zeilenweise zwischen zwei
     Rahmen teilt (K-04b), steht in Word ganz im Feld, in dem er beginnt.
     Weg A (Schalter LW.docxExport.ketten = true, Vorgabe aus bis zur Prüfung in echtem Word): Das erste Feld der Kette trägt den GANZEN Text der Story, die Folgefelder
     bleiben im Bau leer. Alle Felder tragen eine Marke «LWK<n>-<k>~» im Namen (wp:docPr name); nach D.Packer.toBlob macht ketteNachziehen(xml, info) daraus im ersten Feld
     <wps:txbx id="n"> und in jedem Folgefeld <wps:linkedTxbx id="n" seq="k"/> (statt des ganzen wps:txbx, an derselben Stelle: nach wps:spPr, vor wps:bodyPr; Schema
     CT_WordprocessingShape: txbx oder linkedTxbx). Die Marken fallen weg. Jedes Folgefeld hängt wie jedes Textfeld am ersten Absatz seiner Seite.
     Weg A gilt nur, wenn ALLE Felder der Kette echte Textfelder sind (Seite mit Satzspiegel, nicht der Satzspiegel selbst, nicht in einer Gruppe, kein Verzeichnis und keine
     Fussnote im Text) und die Reihenfolge der Kette der Reihenfolge der Anker im Dokument folgt (Seite, dann Stelle im Rahmen-Array); sonst Weg B für diese Kette, mit Grund
     in der Meldung. Kette in einer Gruppe: Weg B (Word-Gruppen mit verketteten Feldern sind unerprobt). Die Hauptstory eines Flussdokuments ist keine Kette (storyBauen).
     Scheitert die Nachbearbeitung, baut erzeuge() die Datei noch einmal ganz im Weg B. */
  LW.docxExport.ketten = false;
  var ketteStopp = false;
  function kettenAn() { return LW.docxExport.ketten === true && !alt() && !ketteStopp; }
  function inGruppe(ctx, r) { return !ctx.praes && !ohneGruppen() && !!r.gruppe; }
  /* Setzt ctx.ketteFeld[rahmenId] = { kette: { n, bloecke, felder }, k } für die Ketten, die Weg A bekommen; ctx.ketteListe = [{ n, felder }]; schreibt die Meldungen für Weg B */
  function ketteVorbereiten(ctx, doc) {
    ctx.ketteFeld = {}; ctx.ketteListe = [];
    LW.docxExport.kettenErgebnis = { verkettet: 0, fragmente: 0 };
    if (ctx.praes || !LW.story || !LW.story.alle) return;
    var ort = {};
    (doc.seiten || []).forEach(function (s, si) {
      var alle = (s.rahmen || []).filter(Boolean), hi = -1;
      alle.forEach(function (r, i) { if (hi < 0 && r.typ === 'text' && r.rolle === 'haupt') hi = i; });
      alle.forEach(function (r, i) { ort[r.id] = { si: si, i: i, hi: hi }; });
    });
    var nummer = 0, fragm = 0, teilt = false, gruende = {};
    LW.story.alle(doc).forEach(function (st) {
      if (st.art === 'haupt') return;
      var liste = LW.story.rahmenListe(doc, st.id).map(function (x) { return x.rahmen; });
      if (liste.length < 2) return;
      var tf = liste.filter(function (r) { var o = ort[r.id]; return r.typ === 'text' && o && o.hi >= 0 && o.i !== o.hi; });
      if (!tf.length) return;   // alle Rahmen laufen als Fliesstext (Seite ohne Satzspiegel): jeder Rahmen mit seinem Anteil, keine Textfelder
      var bl = [].concat.apply([], liste.map(function (r) { return LW.rahmenBloecke(r, doc); }));
      var grund = null, letzter = null;
      if (!kettenAn()) grund = null;
      else if (tf.length !== liste.length) grund = 'ein Rahmen der Kette ist kein Textfeld (Seite ohne Satzspiegel oder der Satzspiegel selbst)';
      else if (!textfeldGeht({ bloecke: bl })) grund = 'der Text enthält Fussnoten oder ein Verzeichnis';
      else if (liste.some(function (r) { return inGruppe(ctx, r); })) grund = 'ein Rahmen der Kette steht in einer Gruppe';
      else liste.forEach(function (r) {
        var o = ort[r.id];
        if (letzter && (o.si < letzter.si || (o.si === letzter.si && o.i <= letzter.i))) grund = 'die Reihenfolge der Kette weicht von der Reihenfolge der Rahmen auf den Seiten ab';
        letzter = o;
      });
      if (kettenAn() && !grund) {
        nummer += 1;
        var kette = { n: nummer, bloecke: bl, felder: liste.length };
        liste.forEach(function (r, k) { ctx.ketteFeld[r.id] = { kette: kette, k: k }; });
        ctx.ketteListe.push({ n: nummer, felder: liste.length });
      } else {
        fragm += 1;
        if (grund) gruende[grund] = true;
        var stand = LW.fluss && LW.fluss.stand && LW.fluss.stand[st.id];
        if (stand && stand.teile && Object.keys(stand.teile).some(function (k) { return stand.teile[k] && stand.teile[k].schnitt; })) teilt = true;
      }
    });
    LW.docxExport.kettenErgebnis = { verkettet: ctx.ketteListe.length, fragmente: fragm };
    if (fragm) {
      var gr = Object.keys(gruende);
      ctx.meldungen.push((fragm === 1 ? 'Eine Kette verknüpfter Textrahmen steht' : fragm + ' Ketten verknüpfter Textrahmen stehen') + ' in Word nicht verkettet: Jedes Textfeld enthält nur seinen Teil des Textes. Wird der Text in Word länger (andere Schrift), ist er im Feld abgeschnitten.' +
        (teilt ? ' Ein Absatz, den das Lernwerkzeug zwischen zwei Rahmen teilt, steht in Word ganz im Feld, in dem er beginnt.' : '') +
        (gr.length ? ' Grund, warum die Felder nicht verkettet wurden: ' + gr.join('; ') + '.' : ''));
    }
  }
  /* xml: word/document.xml; info: { ketten: [{ n, felder }] } -> { xml, verkettet }. Wirft, wenn die Marken nicht zu info passen (der Aufrufer baut dann im Weg B neu). */
  function ketteNachziehen(xml, info) {
    var res = { xml: xml, verkettet: 0 };
    if (!info || !info.ketten || !info.ketten.length) return res;
    var RE = /name="LWK(\d+)-(\d+)~/g, m, treffer = [], erwartet = {}, gesehen = {};
    info.ketten.forEach(function (c) { erwartet[c.n] = c.felder; });
    while ((m = RE.exec(xml))) treffer.push({ pos: m.index, n: +m[1], k: +m[2] });
    treffer.forEach(function (t) {
      if (erwartet[t.n] == null || t.k !== (gesehen[t.n] || 0)) throw new Error('Kettenmarke ' + t.n + '-' + t.k + ' passt nicht (falsche Reihenfolge oder unbekannt)');
      gesehen[t.n] = t.k + 1;
    });
    info.ketten.forEach(function (c) { if (gesehen[c.n] !== c.felder) throw new Error('Kette ' + c.n + ': ' + (gesehen[c.n] || 0) + ' von ' + c.felder + ' Marken gefunden'); });
    var edits = treffer.map(function (t) {
      var a = xml.indexOf('<wps:txbx>', t.pos);
      if (a < 0 || /<w:drawing|<\/wp:anchor>/.test(xml.slice(t.pos, a))) throw new Error('Kette ' + t.n + '-' + t.k + ': kein wps:txbx im selben Anker');
      if (t.k === 0) return { von: a, bis: a + 10, text: '<wps:txbx id="' + t.n + '">' };
      var e = xml.indexOf('</wps:txbx>', a);
      if (e < 0 || xml.slice(a + 10, e).indexOf('<wps:txbx') >= 0) throw new Error('Kette ' + t.n + '-' + t.k + ': wps:txbx nicht eindeutig');
      return { von: a, bis: e + 11, text: '<wps:linkedTxbx id="' + t.n + '" seq="' + t.k + '"/>' };
    });
    var out = xml;
    edits.sort(function (a, b) { return b.von - a.von; }).forEach(function (ed) { out = out.slice(0, ed.von) + ed.text + out.slice(ed.bis); });
    res.xml = out.replace(/name="LWK\d+-\d+~/g, 'name="');
    res.verkettet = info.ketten.length;
    return res;
  }
  function ketteDatei(ctx, blob) {
    if (!ctx.ketteListe || !ctx.ketteListe.length) return Promise.resolve(blob);
    var jz = window.JSZip ? Promise.resolve() : LW.ladeSkript('lib/jszip.min.js');
    return jz.then(function () { return window.JSZip.loadAsync(blob); }).then(function (zip) {
      return zip.file('word/document.xml').async('string').then(function (x) {
        var r = ketteNachziehen(x, { ketten: ctx.ketteListe });
        zipText(zip, 'word/document.xml', r.xml);
        ctx.meldungen.push((r.verkettet === 1 ? 'Eine Kette von Textfeldern ist' : r.verkettet + ' Ketten von Textfeldern sind') + ' in Word verkettet (der Text läuft von Feld zu Feld). Word bricht den Text nach eigenen Regeln um, die Absatzgrenzen zwischen den Feldern können darum von denen im Lernwerkzeug abweichen.');
        return zip.generateAsync({ type: 'blob', mimeType: blob.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
      });
    }).catch(function (e) {
      var f = new Error('Textfeld-Ketten liessen sich nicht in die Word-Datei übernehmen: ' + (e && e.message));
      f.ketteRueckfall = true;
      throw f;
    });
  }

  /* Eine Seite -> { inhalt: [Absätze/Tabellen], anker: [Läufe mit verankerten Objekten], ende: [Absätze am Seitenende] } */
  function seiteInhalt(D, ctx, seite, si) {
    var alle = (seite.rahmen || []).filter(Boolean);
    if (ctx.praes) {
      // Lesereihenfolge: oben nach unten, dann links nach rechts; Objekte als Bild im Text (höchstens so breit wie der Text)
      return Promise.all(lesefolge(alle).map(function (r) {
        if (r.typ === 'text') return rahmenInhalt(D, ctx, r).then(function (el) {
          // Kommentar am ganzen Textrahmen: als Punkt vor dessen erstem Absatz
          var kk = mitObjektKommentar(D, ctx, r, []);
          return kk.length ? [winzig(D, ctx, kk)].concat(el) : el;
        });
        return objektBild(D, ctx, r, si, { breiteMax: ctx.textBreiteMm }).then(function (run) {
          var kk = mitObjektKommentar(D, ctx, r, run ? [run] : []);
          return kk.length ? [new D.Paragraph({ style: ctx.ids.standard, children: kk })] : [];
        });
      })).then(function (t) { return { inhalt: [].concat.apply([], t), anker: [], ende: [] }; });
    }
    var hi = -1;
    alle.forEach(function (r, i) { if (hi < 0 && r.typ === 'text' && r.rolle === 'haupt') hi = i; });
    var fluss = [], anker = [], ende = [];
    // Musterobjekte (K-09): die der Muster-Kette dieser Seite (Basis zuerst, überschriebene entfallen, «ohne Master» = keine), hinter allem
    var mel = LW.muster && LW.muster.musterElemente ? LW.muster.musterElemente(ctx.doc, seite) : ((!seite.ohneMaster && ctx.doc.master && ctx.doc.master.elemente) || []);
    mel.forEach(function (r, k) {
      if (!r) return;
      anker.push(r.typ === 'text' ? (textfeldGeht(r) ? textfeld(D, ctx, r, -1, { hinten: true, z: 10 + k }) : Promise.resolve(null)) : objektBild(D, ctx, r, -1, { anker: true, hinten: true, z: 10 + k }));
    });
    var ohneHaupt = [];
    gruppenSeite(ctx, seite, si, alle);
    // Textumbruch (K-07): wirkt im Werkzeug auf die Fliesstext-Rahmen (Haupttext, sonst die Textrahmen im Fluss), die auf der Ebene darunter oder gleich stehen;
    // gilt[id] = das Objekt ist für mindestens einen solchen Rahmen ein Hindernis und bekommt in Word den Umbruch. Freie Textfelder weichen in Word nie aus.
    var gilt = {}, flussR = alle.filter(function (r, i) { return r.typ === 'text' && (hi < 0 || i === hi); });
    if (LW.umfluss && LW.umfluss.hindernisse && !ctx.praes) {
      var zaehl = {}, teils = false;
      flussR.forEach(function (t) { LW.umfluss.hindernisse(ctx.doc, seite, t).forEach(function (h) { zaehl[h.id] = (zaehl[h.id] || 0) + 1; }); });
      Object.keys(zaehl).forEach(function (id) { gilt[id] = true; if (zaehl[id] < flussR.length) teils = true; });
      if (teils) ctx.umflussTeils.push(si + 1);
      var tfWeg = false;
      alle.forEach(function (r, i) {
        if (r.typ === 'text' && !(hi < 0 || i === hi) && textfeldGeht(r) && LW.umfluss.hindernisse(ctx.doc, seite, r).length) tfWeg = true;
      });
      if (tfWeg) ctx.umflussTextfeld.push(si + 1);
    }
    // EX-NF02: verankerte Objekte hängen am Absatz (Ziele: Hauptstory, Fliesstext dieser Seite); Rückfall: fest auf der Seite wie bisher
    var gebunden = [], istZiel = null;
    if (alle.some(function (r) { return r.anker; })) {
      var seitenZiele = {};
      alle.forEach(function (r, i) {
        if (r.typ !== 'text' || !(i === hi || hi < 0) || (ctx.storyId && r.story === ctx.storyId)) return;
        LW.rahmenBloecke(r, ctx.doc).forEach(function (bb) { if (bb && bb.id != null && bb.typ === 'absatz') seitenZiele[bb.id] = true; });
      });
      istZiel = ankerZielPruefer(ctx, seitenZiele);
    }
    alle.forEach(function (r, i) {
      var hinten = hi >= 0 && i < hi, z = 1000 + i;
      if (r.typ === 'text' && (i === hi || hi < 0)) { if (i === hi) fluss.push(r); else ohneHaupt.push(r); return; }
      var plan = istZiel ? ankerPlan(r, istZiel, ctx.ketteFeld) : null;
      if (plan && plan.grund) (ctx.ankerRueck[plan.grund] = ctx.ankerRueck[plan.grund] || []).push(si + 1);
      else if (plan) { gebunden.push({ r: r, plan: plan, hinten: plan.art === 'eigen' ? hinten : false, z: z }); return; }
      if (r.typ === 'text') {
        if (textfeldGeht(r)) anker.push(textfeld(D, ctx, r, si, { hinten: hinten, z: z, umfluss: gilt[r.id], marke: gruppenMarke(ctx, r, si) }).then(umgeben(r)));
        else { ende.push(r); ctx.objekte.amEnde += 1; }
        return;
      }
      anker.push(objektBild(D, ctx, r, si, { anker: true, hinten: hinten, z: z, umfluss: gilt[r.id], marke: gruppenMarke(ctx, r, si) }).then(umgeben(r)));
    });
    ctx.ankerGebunden += gebunden.length; ctx.ohneAnkerObj += anker.length + ende.length;   // für den Hinweis «Objekte hängen am ersten Absatz» (nur für Objekte ohne Anker)
    // Kommentar an einem Objekt: an dessen Absatz (dem Ankerabsatz der Seite), genau um das Objekt herum
    function umgeben(r) { return function (run) { var kk = mitObjektKommentar(D, ctx, r, run ? [run] : []); return kk.length ? kk : null; }; }
    fluss = fluss.concat(lesefolge(ohneHaupt));
    // Verankerte Objekte zuerst bauen: ihre Läufe hängen am Anfang des Absatzes (ctx.blockLaeufe), der danach gebaut wird (Story: storyBauen, nach allen Seiten)
    var gebunden_p = Promise.all(gebunden.map(function (g) {
      var lage = ankerLage(D, g.r, g.plan, g.hinten, g.z, ctx, gilt[g.r.id]);
      var o = { hinten: g.hinten, z: g.z, umfluss: gilt[g.r.id], lage: lage };
      return (g.r.typ === 'text' ? textfeld(D, ctx, g.r, si, o) : objektBild(D, ctx, g.r, si, Object.assign({ anker: true }, o))).then(umgeben(g.r));
    })).then(function (listen) {
      gebunden.forEach(function (g, k) { if (listen[k] && listen[k].length) ctx.blockLaeufe[g.plan.block] = (ctx.blockLaeufe[g.plan.block] || []).concat(listen[k]); });
    });
    var weiter = function () { return Promise.all([
      // Haupttext im Fluss (X-01a): Seitenumbruch davor gilt im Haupttext, nicht am ersten Absatz des Rahmens (dort beginnt die Seite schon); der Text der Hauptstory kommt als Ganzes (storyBauen)
      Promise.all(fluss.map(function (r) {
        if (ctx.storyId && r.story === ctx.storyId) return Promise.resolve([]);
        return rahmenInhalt(D, ctx, r, { umbruch: true, ohneUmbruch: function (i) { return i === 0; } });
      })),
      Promise.all(anker),
      Promise.all(ende.map(function (r) { return rahmenInhalt(D, ctx, r); }))
    ]).then(function (t) {
      var ank = [].concat.apply([], t[1].filter(Boolean));
      // Kommentar an einem Rahmen ohne eigenen Lauf (Satzspiegel, Textrahmen am Seitenende): als Punkt am ersten Absatz der Seite
      if (ctx.kom) alle.forEach(function (r) { if (r.typ === 'text') ank = ank.concat(mitObjektKommentar(D, ctx, r, [])); });
      return { inhalt: [].concat.apply([], t[0]), anker: ank, ende: [].concat.apply([], t[2]) };
    }); };
    return gebunden.length ? gebunden_p.then(weiter) : weiter();
  }

  /* ---------- Erzeugen ---------- */
  function ladeBibliothek() {
    if (window.docx && window.docx.Document) return Promise.resolve();
    return LW.ladeSkript(BIB).then(function () {
      if (!window.docx || !window.docx.Document) throw new Error('Die Bibliothek ist geladen, aber unbrauchbar.');
    });
  }

  /* ---------- Kopf- und Fusszeile ----------
     Eine Zeile mit drei Teilen über Tabstopps (Mitte, rechts). {seite} und {seiten} als echte Felder PAGE und NUMPAGES,
     {kapitel} als Feld STYLEREF auf die Überschrift 1 (vorbelegt mit dem Kapitel der ersten Seite mit Kopfzeile), {titel} und {datum} als Text. */
  function kfAbsatz(D, ctx, doc, z, stil, ab) {
    var basis = {}, kinder = [];   // Schrift und Grösse kommen aus der Formatvorlage «header»/«footer» (gilt auch für die Feldergebnisse)
    // Kapitel-Vorbelegung: von der ersten Seite des Abschnitts (bei «Erste Seite anders» von der zweiten, falls es eine gibt)
    var von = ab ? ab.von : 0, ersteSi = von + (z.ersteAnders && (ab ? ab.bis > ab.von : doc.seiten.length > 1) ? 1 : 0);
    // Runde 3: Seitenzahl nach doc.stil.kopfFuss.seitenzahl (Schriftfarbe, fett, Kasten als Zeichenschattierung mit Leerraum davor und danach)
    var KF = stilTeil(doc, 'kopfFuss'), sz = KF && KF.seitenzahl && typeof KF.seitenzahl === 'object' ? KF.seitenzahl : null, szAus = {}, szKasten = null;
    if (sz) {
      if (sz.text) { var szf = farbHex(doc, sz.text, null); if (szf) szAus.color = szf; }
      if (sz.fett === true) szAus.bold = true;
      szKasten = sz.kasten ? farbHex(doc, sz.kasten, null) : null;
      if (szKasten) szAus.shading = { type: D.ShadingType.CLEAR, color: 'auto', fill: szKasten };
    }
    function teil(text) {
      String(text || '').split(/(\{(?:seite|seiten|titel|kapitel|datum)\})/).forEach(function (st) {
        if (!st) return;
        if (st === '{seite}' && sz) {
          if (szKasten) kinder.push(new D.TextRun(Object.assign({}, basis, szAus, { text: ' ' })));
          kinder.push(new D.TextRun(Object.assign({}, basis, szAus, { children: [D.PageNumber.CURRENT] }))); ctx.kfFelder.seite++;
          if (szKasten) kinder.push(new D.TextRun(Object.assign({}, basis, szAus, { text: ' ' })));
        }
        else if (st === '{seite}') { kinder.push(new D.TextRun(Object.assign({}, basis, { children: [D.PageNumber.CURRENT] }))); ctx.kfFelder.seite++; }
        else if (st === '{seiten}') {
          // Mehrere Abschnitte: die Zählung beginnt je Abschnitt neu, «{seiten}» = Seiten des Abschnitts (Feld SECTIONPAGES)
          kinder.push(new D.TextRun(Object.assign({}, basis, { children: [ab && ab.mehrere && D.PageNumber.TOTAL_PAGES_IN_SECTION ? D.PageNumber.TOTAL_PAGES_IN_SECTION : D.PageNumber.TOTAL_PAGES] }))); ctx.kfFelder.seiten++;
        }
        else if (st === '{titel}') kinder.push(new D.TextRun(Object.assign({}, basis, { text: String(doc.titel || '') })));
        else if (st === '{datum}') kinder.push(new D.TextRun(Object.assign({}, basis, { text: datumHeute() })));
        else if (st === '{kapitel}') {
          var kap = ctx.ix.kapitel[ersteSi] || '';
          if (ctx.h1Name) { kinder.push(new D.SimpleField('STYLEREF "' + ctx.h1Name + '"', kap)); ctx.kfFelder.kapitel++; }
          else kinder.push(new D.TextRun(Object.assign({}, basis, { text: kap })));
        } else kinder.push(new D.TextRun(Object.assign({}, basis, { text: st })));
      });
    }
    var l = String(z.links || ''), m = String(z.mitte || ''), r = String(z.rechts || '');
    teil(l);
    if (m.trim() || r.trim()) { kinder.push(new D.TextRun({ children: [new D.Tab()] })); teil(m); }
    if (r.trim()) { kinder.push(new D.TextRun({ children: [new D.Tab()] })); teil(r); }
    return new D.Paragraph({ style: stil,
      tabStops: [{ type: D.TabStopType.CENTER, position: Math.round(ctx.textBreite / 2) }, { type: D.TabStopType.RIGHT, position: ctx.textBreite }],
      children: kinder });
  }
  /* Formatvorlagen «header» und «footer»: wie bisher 9 pt, 5A4A40; Runde 3: Grösse, Farbe und Linie aus doc.stil.kopfFuss.
     Linie: wo 'unten' = Linie unter der Kopfzeile, wo 'oben' = Linie über der Fusszeile (so steht sie in D1: Fusszeile mit Linie oben). */
  function kopfFussStile(D, doc) {
    var KF = stilTeil(doc, 'kopfFuss'), o = {};
    [['Header', 'header', 'unten', 'bottom'], ['Footer', 'footer', 'oben', 'top']].forEach(function (x) {
      var s = { id: x[0], name: x[1], basedOn: 'Normal', run: { size: 18, color: '5A4A40' }, paragraph: { spacing: { before: 0, after: 0, line: 240, lineRule: 'auto' } } };
      if (KF) {
        var g = zahl(KF.groesse); if (g > 0) s.run.size = Math.round(g * 2);
        if (KF.farbe) s.run.color = farbHex(doc, KF.farbe, s.run.color);
        var l = KF.linie && typeof KF.linie === 'object' ? KF.linie : null;
        if (l && l.wo === x[2]) {
          var wl = wordLinie(D, doc, { breite: l.breite, farbe: l.farbe, abstand: zahl(l.abstand) !== null ? l.abstand : 4, stil: l.stil });
          if (wl) { s.paragraph.border = {}; s.paragraph.border[x[3]] = wl; }
        }
      }
      o[x[0]] = s;
    });
    return o;
  }
  /* -> { headers, footers, titlePage } für die Abschnittseigenschaften eines Abschnitts (nur art 'dokument').
     ab = { nr, von, bis, mehrere }; zk / zf = Kopf- und Fusszeile, die im Abschnitt gelten (D.abschnittZeile: eigene oder geerbte, K-13b);
     vorher = { kopfzeile, fusszeile }: gab es in einem früheren Abschnitt schon eine Zeile (dann bekommt ein Abschnitt ohne Zeile eine leere,
     sonst erbte er sie in Word); gerade = true, wenn irgendwo «gerade Seiten anders» gilt (Word kennt das nur für das ganze Dokument).
     NF-04 (M2-F): Mit Druckbogen gilt die Zeile «gerade» für die LINKEN Seiten (11b-bogen.js). Word wählt nach der Seitenzahl (je Abschnitt ab 1,
     Seite 1 ungerade): Beginnt der Abschnitt auf einer linken Seite (ab.links), stehen darum in Word die Inhalte vertauscht (ungerade = linke Zeile). */
  function kopfFuss(D, ctx, doc, ab, zk, zf, vorher, gerade) {
    var o = {}, erste = false, dd = LW.dossier;
    var ART = [['kopfzeile', 'headers', D.Header, 'Header', zk], ['fusszeile', 'footers', D.Footer, 'Footer', zf]];
    var leerAbs = function (x) { return new D.Paragraph({ style: x[3], children: [] }); };
    // NO-05: Wasserzeichen (ctx.wzAbsatz) steht in jeder Kopfzeile des Abschnitts, wie in Word (verankertes Bild hinter dem Text, Lage zur Seite)
    var mach = function (x, kinder) { if (x[0] === 'kopfzeile' && ctx.wzAbsatz) kinder = kinder.concat([ctx.wzAbsatz()]); return new x[2]({ children: kinder }); };
    ART.forEach(function (x) {
      var z = x[4];
      if (!z || dd.zeileLeer(z)) {
        if (vorher[x[0]]) { o[x[1]] = { default: mach(x, [leerAbs(x)]) }; if (gerade) o[x[1]].even = mach(x, [leerAbs(x)]); }
        return;
      }
      var w = { default: mach(x, [kfAbsatz(D, ctx, doc, z, x[3], ab)]) };
      if (z.ersteAnders) { erste = true; w.first = mach(x, [dd.zeileFuerSeite(z, 1) ? kfAbsatz(D, ctx, doc, z.erste, x[3], ab) : leerAbs(x)]); }
      if (gerade) w.even = mach(x, [z.geradeAnders ? (dd.zeileFuerSeite(z, 2) ? kfAbsatz(D, ctx, doc, z.gerade, x[3], ab) : leerAbs(x)) : kfAbsatz(D, ctx, doc, z, x[3], ab)]);
      if (gerade && ab.links && z.geradeAnders) { var tw = w.default; w.default = w.even; w.even = tw; ctx.bogenTausch = (ctx.bogenTausch || 0) + 1; }
      o[x[1]] = w;
      ctx.kf[x[0]] = true; vorher[x[0]] = true;
    });
    if (erste) {
      // «Erste Seite anders» gilt in Word für Kopf- und Fusszeile zusammen: die andere Zeile bekommt auf Seite 1 denselben Inhalt
      ART.forEach(function (x) {
        var z = x[4];
        if (o[x[1]] && !o[x[1]].first) o[x[1]].first = mach(x, [z && !dd.zeileLeer(z) ? kfAbsatz(D, ctx, doc, z, x[3], ab) : leerAbs(x)]);
      });
      o.titlePage = true;
    }
    o.hat = { kopfzeile: !!o.headers, fusszeile: !!o.footers };
    if (ctx.wzAbsatz && !o.headers) {   // keine Kopfzeile: eine nur mit dem Wasserzeichen (o.hat bleibt false, der Kopfabstand bleibt wie ohne Kopfzeile)
      var xk = ART[0]; o.headers = { default: mach(xk, [leerAbs(xk)]) };
      if (o.titlePage) o.headers.first = mach(xk, [leerAbs(xk)]);
      if (gerade) o.headers.even = mach(xk, [leerAbs(xk)]);
    }
    return o;
  }

  /* Alle Blöcke, die eine Textmarke brauchen: Überschriften, beschriftete Abbildungen, Ziele von Querverweisen und Sprüngen */
  /* ---------- X-01a Umsetzung 1: Story statt Seiten ----------
     Dokument mit Textfluss (doc.fluss 'an', Hauptstory): Der Haupttext ist je Word-Abschnitt EIN durchlaufender Absatzstrom, Word bricht die Seiten selbst um.
     Jeder Block der Story steht genau einmal (auch ein über zwei Rahmen geteilter Absatz: im Modell ein Block). Einen Seitenwechsel gibt es nur,
     wo die Umbruchregel «Seitenumbruch davor» ihn verlangt, und am Beginn eines Abschnitts (Word-Abschnittswechsel).
     Die verankerten Objekte, Musterobjekte usw. einer Seite hängen am ersten Block, der auf dieser Seite BEGINNT (= erster Block im Anteil des Hauptrahmens);
     ein Absatz fängt Anker als erste Läufe, ein anderer Block bekommt davor einen kaum sichtbaren Absatz.
     Seite ohne eigenen Blockbeginn (nur Fortsetzung eines geteilten Absatzes, oder kein Text): ihre Anker hängen am letzten Block im selben Abschnitt davor
     (Meldung), gibt es den nicht, steht ein kaum sichtbarer Absatz an dieser Stelle im Strom.
     Seiten ohne Hauptrahmen der Story mit eigenem Inhalt (z. B. feste Lernpfad-Seiten) bleiben feste Behälter mit Seitenwechsel davor und danach. */
  function storyWahl(doc) {
    if (alt() || doc.art !== 'dokument' || doc.fluss !== 'an' || !LW.story || !LW.story.hauptstory) return null;
    var hs = LW.story.hauptstory(doc);
    if (!hs || !(hs.bloecke || []).length) return null;
    var da = (doc.seiten || []).some(function (s) { return (s.rahmen || []).some(function (r) { return r && r.story === hs.id; }); });
    return da ? hs.id : null;
  }
  /* K-13d: Format (b, h in mm) der Seite si: je Abschnitt hoch oder quer (LW.dossier.seitenFormat); sonst das Dokumentformat */
  function formatVon(doc, si) {
    var f = doc.art === 'dokument' && LW.dossier && LW.dossier.seitenFormat ? LW.dossier.seitenFormat(doc, si) : null;
    return f && +f.b > 0 && +f.h > 0 ? f : { b: +doc.format.b || 210, h: +doc.format.h || 297 };
  }
  /* K-13d: Seitengrösse für Word (docx erwartet die Masse hochkant und dreht bei LANDSCAPE selbst) */
  function wordGroesse(D, f) {
    var quer = f.b > f.h;
    return { width: twipMm(quer ? f.h : f.b), height: twipMm(quer ? f.b : f.h), orientation: quer ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT };
  }
  function storyBauen(D, ctx, doc, proSeite, liste, rDef, seitenBreite) {
    var hs = ctx.storyId && doc.stories && doc.stories[ctx.storyId];
    if (!hs) return Promise.resolve(null);
    var bl = hs.bloecke || [], n = bl.length, seiten = doc.seiten || [], idx = {}, seiteVon = [], j, i;
    bl.forEach(function (b, k) { if (b && b.id != null && !Object.prototype.hasOwnProperty.call(idx, b.id)) idx[b.id] = k; });
    seiten.forEach(function (s, si) {
      (s.rahmen || []).forEach(function (r) {
        if (!r || r.story !== ctx.storyId) return;
        LW.rahmenBloecke(r, doc).forEach(function (b) {
          if (b && Object.prototype.hasOwnProperty.call(idx, b.id) && seiteVon[idx[b.id]] == null) seiteVon[idx[b.id]] = si;
        });
      });
    });
    for (j = 0; j < n; j++) {   // Blöcke ohne Anteil (sollte es nicht geben): bei der Seite des Vorgängers; Reihenfolge nie rückwärts
      if (seiteVon[j] == null) seiteVon[j] = j ? seiteVon[j - 1] : 0;
      if (j && seiteVon[j] < seiteVon[j - 1]) seiteVon[j] = seiteVon[j - 1];
    }
    var abJe = {};
    liste.forEach(function (a) { for (var q = a.vonSeite; q <= a.bisSeite; q++) abJe[q] = a.nr; });
    var erste = {}, fest = {}, eigen = {}, ank = [], fremd = [];
    for (j = 0; j < n; j++) { ank.push([]); if (erste[seiteVon[j]] == null) erste[seiteVon[j]] = j; }
    var letzter = -1;   // letzter Block, der auf einer früheren Seite begann
    for (i = 0; i < seiten.length; i++) {
      var el = proSeite[i] || { inhalt: [], anker: [], ende: [] };
      if (el.inhalt.length) fest[i] = true;   // fester Behälter (Seite ohne Hauptrahmen der Story mit eigenem Inhalt)
      if (!fest[i] && el.anker.length) {
        if (erste[i] != null) Array.prototype.push.apply(ank[erste[i]], el.anker);
        else if (letzter >= 0 && abJe[seiteVon[letzter]] === abJe[i]) { Array.prototype.push.apply(ank[letzter], el.anker); fremd.push(i + 1); }
        else eigen[i] = true;
      }
      if (erste[i] != null) { var m = erste[i]; while (m + 1 < n && seiteVon[m + 1] === i) m++; letzter = m; }
    }
    if (fremd.length) ctx.ankerFremd = fremd;
    function ersterImAbschnitt(k) { return k === 0 || abJe[seiteVon[k]] !== abJe[seiteVon[k - 1]]; }
    var opt = { umbruch: true,
      ohneUmbruch: ersterImAbschnitt,
      anker: function (k) { return ank[k]; },
      bruch: function (k) { var si = seiteVon[k]; return erste[si] === k && si > 0 && !!fest[si - 1] && !ersterImAbschnitt(k); } };
    var zuordnung = listenZuordnung(D, bl, ctx.numbering);
    if (ctx.kom) ctx.kom.plane(bl);
    var alle = [], j0 = 0;
    liste.forEach(function (a) {
      var j1 = j0;
      while (j1 < n && abJe[seiteVon[j1]] <= a.nr) j1++;
      if (j1 <= j0) return;
      var R = LW.dossier.seitenRaender(doc, a.vonSeite) || rDef, fb = formatVon(doc, a.vonSeite).b;   // K-13d: Breite des Abschnitts (hoch/quer)
      ctx.textBreiteMm = Math.max(20, fb - (+R.l || 0) - (+R.r || 0)); ctx.textBreite = twipMm(ctx.textBreiteMm);
      alle = alle.concat(bloeckeBauen(D, ctx, bl, j0, j1, zuordnung, opt));
      j0 = j1;
    });
    var offen = ctx.kom ? ctx.kom.schliesseOffene(D) : [];
    return Promise.all(alle).then(function (teile) {
      var je = {};
      teile.forEach(function (el, k) { (je[seiteVon[k]] = je[seiteVon[k]] || []).push(el); });
      var pro = {};
      Object.keys(je).forEach(function (si) { pro[si] = [].concat.apply([], je[si]); });
      if (offen.length) { var ls = seiteVon[n - 1]; pro[ls] = (pro[ls] || []).concat([winzig(D, ctx, offen)]); }
      return { pro: pro, fest: fest, eigen: eigen };
    });
  }

  function sammleMarken(doc, ix) {
    var m = {};
    ix.ueberschriften.forEach(function (u) { m[u.blockId] = true; });
    ix.abbildungen.forEach(function (a) { m[a.blockId] = true; });
    LW.dossier.jederBlock(doc, function (b) {
      LW.dossier.htmlStellen(b).forEach(function (st) {
        var re = /(?:data-lw-ref="|href="#)([^"]+)"/g, t;
        while ((t = re.exec(st.html))) if (ix.seiteVon[t[1]]) m[t[1]] = true;
      });
    });
    return m;
  }

  function bauen(doc) {
    return ladeBibliothek().then(function () {
      var D = window.docx;
      doc = LW.dossier.aufloesen(doc);   // Ziffern und Verweistexte in den spans (Kopie)
      // Ebenen (K-08): nur sichtbare, druckbare und nicht verborgene Objekte, in der Zeichenfolge der Ebenen (Kopie; ohne Ebenen und verborgene Objekte das Dokument selbst)
      var wegZahl = 0;
      if (LW.ebenen && LW.ebenen.ausgabe) {
        (doc.seiten || []).forEach(function (s) { (s.rahmen || []).forEach(function (rr) { if (rr && !LW.ebenen.ausgabe(doc, rr)) wegZahl++; }); });
        if (wegZahl) doc = LW.ebenen.ausgabe(doc);
      }
      doc = formateAufloesen(doc);   // Runde 7 (EX-NF03): Werte der Objektformate in die Rahmen (wie im Editor)
      var ix = LW.dossier.index(doc, true);
      var praes = doc.art === 'praesentation';
      var ids = vorlagenIds(doc), zeichen = zeichenIds(doc, ids);
      var seitenBreite = praes ? 210 : (+doc.format.b || 210), seitenHoehe = praes ? 297 : (+doc.format.h || 297);
      var r = praes ? { o: 20, r: 20, u: 20, l: 20 } : (doc.raender || { o: 20, r: 20, u: 20, l: 25 });
      var textMm = Math.max(20, seitenBreite - (+r.l || 0) - (+r.r || 0));
      var ctx = { ids: ids, zids: zeichen.ids, zwerte: zeichen.werte, meldungen: [], uebersprungen: {}, felder: { ankreuz: 0, linie: 0 }, numbering: { n: 0, konfig: [], liste: stilTeil(doc, 'liste'), doc: doc }, textBreite: twipMm(textMm), textBreiteMm: textMm,
        doc: doc, ix: ix, marken: sammleMarken(doc, ix), gesetzt: {}, beschriftungen: 0, verzeichnisse: {}, kf: {}, kfFelder: { seite: 0, seiten: 0, kapitel: 0 }, umfluss: { rechteck: 0, obenUnten: 0, kontur: 0 }, umflussTeils: [], umflussTextfeld: [], gruppenMarken: [], gruppenSeiten: {}, blockLaeufe: {}, ankerRueck: {}, ankerGebunden: 0, ohneAnkerObj: 0, storyAbsaetze: null, tabStile: tabellenStile(doc),
        hatZiel: function (id) { return !!ix.seiteVon[id]; } };
      // Name der Formatvorlage «Überschrift 1» in Word (für STYLEREF in der Kopfzeile)
      Object.keys(doc.vorlagen || {}).forEach(function (id) {
        if (!ctx.h1Name && (+doc.vorlagen[id].ebene || 0) === 1) ctx.h1Name = ids[id] === 'Heading1' ? 'Heading 1' : String(doc.vorlagen[id].name || id).replace(/"/g, '');
      });
      // Fussnoten: je Ziffer im Text eine echte Word-Fussnote, nummeriert in der Reihenfolge des Dokuments
      var noten = doc.fussnoten || {}, wordNoten = {}, notenZahl = 0, notenCtx = { inNote: true, hatZiel: ctx.hatZiel, zids: ctx.zids, zwerte: ctx.zwerte, doc: doc };
      ctx.fussnote = function (D_, fnId) {
        notenZahl += 1;
        var html = noten[fnId] ? (noten[fnId].html || '') : '';
        var k = laeufe(D, html, null, notenCtx);
        if (!k.length) k = [new D.TextRun({ text: 'Fussnote ohne Text' })];
        wordNoten[notenZahl] = { children: [new D.Paragraph({ style: 'FootnoteText', children: [new D.TextRun({ text: ' ' })].concat(k) })] };
        return notenZahl;
      };
      var seiten = doc.seiten || [];
      ctx.praes = praes; ctx.objekte = { bilder: 0, textfelder: 0, amEnde: 0, medien: 0 };
      // Kommentare (Etappe 6). Eine für Lernende gefilterte Kopie hat keine (der Kern nimmt sie weg; hier zur Sicherheit noch einmal).
      ctx.formular = !!(doc.schutz && doc.schutz.art === 'felder');   // dann werden Textfelder echte Formularfelder (sonst Linien wie bisher)
      ctx.kom = doc.fassungSicht === 'lern' ? null : kommentarWerk(doc);
      if (ctx.kom && !ctx.kom.da) ctx.kom = null;
      if (praes && doc.master && (doc.master.elemente || []).length) ctx.meldungen.push('Die Elemente des Folienmasters sind in Word nicht übernommen.');
      ctx.stilRegel = {};
      ctx.storyId = praes ? null : storyWahl(doc);   // X-01a: Haupttext als Story (nur mit Textfluss)
      if (ctx.storyId) {   // EX-NF02: Absätze der Hauptstory = mögliche Ziele verankerter Objekte
        ctx.storyAbsaetze = {};
        (doc.stories[ctx.storyId].bloecke || []).forEach(function (b) { if (b && b.id != null && b.typ === 'absatz') ctx.storyAbsaetze[b.id] = true; });
      }
      ketteVorbereiten(ctx, doc);   // X-01b: verkettete Textfelder (Weg A mit Schalter, sonst Fragmente mit Meldung)
      var folge = Promise.resolve([]);
      seiten.forEach(function (s, si) {
        folge = folge.then(function (acc) {
          // Ränder je Abschnitt (K-13c): Tabellen und Tabstopps dieser Seite richten sich nach der Breite ihres Abschnitts
          if (!praes) { var rs = LW.dossier.seitenRaender(doc, si) || r; ctx.textBreiteMm = Math.max(20, formatVon(doc, si).b - (+rs.l || 0) - (+rs.r || 0)); ctx.textBreite = twipMm(ctx.textBreiteMm); }
          return seiteInhalt(D, ctx, s, si).then(function (el) { acc.push(el); return acc; });
        });
      });
      return folge.then(function (proSeite) {
        var abListe = !praes && LW.abschnitte ? LW.abschnitte(doc) : [{ nr: 0, vonSeite: 0, bisSeite: Math.max(0, proSeite.length - 1), angaben: {} }];
        // X-01a: der Haupttext als Ganzes; vor «Kommentare ohne Stelle», damit deren Stellen im Haupttext schon gesetzt sind
        return storyBauen(D, ctx, doc, proSeite, abListe, r, seitenBreite).then(function (story) {
        // Kommentare ohne Stelle im Dokument («Stelle gelöscht»): am Dokumentanfang, mit dem Zitat der früheren Stelle
        if (ctx.kom) {
          var lose = [];
          ctx.kom.rest().forEach(function (k) { lose = lose.concat(ctx.kom.um(D, k.id, [], zitatVon(k))); ctx.kom.zahl.ohneStelle += 1; });
          if (lose.length) {
            if (!proSeite.length) proSeite.push({ inhalt: [], anker: [], ende: [] });
            if (praes) proSeite[0].inhalt.unshift(winzig(D, ctx, lose));
            else if (story) story.vorn = winzig(D, ctx, lose);
            else proSeite[0].anker = lose.concat(proSeite[0].anker);
          }
        }
        var schutzArt = doc.schutz && (doc.schutz.art === 'alles' || doc.schutz.art === 'felder') ? doc.schutz.art : null;
        if (schutzArt) ctx.meldungen.push('Die Word-Datei ist schreibgeschützt, aber ohne Kennwort: In Word lässt sich der Schutz aufheben.');
        if (seiten.some(function (sx) { return sx && sx.aufnahme && sx.aufnahme.medienId; })) ctx.meldungen.push('Sprachaufnahmen sind in Word nicht enthalten.');
        var mz = ctx.objekte.medien;
        if (mz) ctx.meldungen.push('Video/Audio ist in Word nur als Bild enthalten: ' + (mz === 1 ? 'Ein Video oder Ton steht' : mz + ' Videos oder Töne stehen') + ' dort als Vorschaubild.');
        var querformat = seitenBreite > seitenHoehe;
        var seitenEig = { size: { width: twipMm(querformat ? seitenHoehe : seitenBreite), height: twipMm(querformat ? seitenBreite : seitenHoehe), orientation: querformat ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT },
          margin: { top: twipMm(r.o), right: twipMm(r.r), bottom: twipMm(r.u), left: twipMm(r.l) } };
        var leer = function (umbruch) { return new D.Paragraph({ style: ids.standard, pageBreakBefore: !!umbruch, children: [] }); };
        var abschnitte = [];
        if (praes) {
          // Jede Folie ein Abschnitt (Titel als Überschrift, dann die Inhalte in Lesereihenfolge)
          proSeite.forEach(function (el) {
            abschnitte.push({ properties: { type: D.SectionType.NEXT_PAGE, page: seitenEig }, children: el.inhalt.length ? el.inhalt : [leer(false)] });
          });
        } else {
          // Ein Abschnitt des Lernwerkzeugs (K-13, LW.abschnitte) ist ein Abschnitt in Word, mit eigenen Rändern, Kopf- und Fusszeilen und eigener Seitenzählung.
          var liste = LW.abschnitte ? LW.abschnitte(doc) : [{ nr: 0, vonSeite: 0, bisSeite: Math.max(0, proSeite.length - 1), angaben: {} }];
          var dd = LW.dossier, mehrere = liste.length > 1, vorher = { kopfzeile: false, fusszeile: false }, gerade = false;
          var zeilen = liste.map(function (a) { return { kopf: dd.abschnittZeile(doc, liste, a.nr, 'kopf'), fuss: dd.abschnittZeile(doc, liste, a.nr, 'fuss') }; });
          zeilen.forEach(function (z) { if ((z.kopf && z.kopf.geradeAnders) || (z.fuss && z.fuss.geradeAnders)) gerade = true; });
          if (gerade) ctx.evenOdd = true;
          if (ctx.objekte.amEnde) ctx.meldungen.push('Freie Textrahmen mit Fussnoten oder Verzeichnis stehen in Word am Seitenende (' + ctx.objekte.amEnde + ').');
          Object.keys(ctx.ankerRueck).forEach(function (g) {
            var s = ctx.ankerRueck[g];
            ctx.meldungen.push((s.length === 1 ? 'Ein am Absatz verankertes Objekt (Seite ' + s[0] + ')' : s.length + ' am Absatz verankerte Objekte (Seiten ' + s.join(', ') + ')') + ' bleibt in Word fest auf der Seite: ' + ANKER_GRUND[g] + '.');
          });
          if (story && (ctx.ankerFremd || []).length) ctx.meldungen.push('Auf ' + (ctx.ankerFremd.length === 1 ? 'Seite ' : 'den Seiten ') + ctx.ankerFremd.join(', ') + ' beginnt kein Absatz (nur die Fortsetzung eines geteilten Absatzes oder eine Seite ohne Text): Die Objekte dieser Seiten hängen in Word am Absatz davor und stehen auf dessen Seite.');
          if (story) ctx.meldungen.push('Der Haupttext fliesst in Word durch: Word bricht die Seiten nach eigenen Regeln um, die Seitenwechsel können darum von denen im Lernwerkzeug abweichen.' + (ctx.ankerGebunden > 0 && ctx.ohneAnkerObj === 0 ? '' : ' Objekte hängen am ersten Absatz, der auf ihrer Seite beginnt.'));
          liste.forEach(function (a, k) {
            var kinder = [];
            if (story && k === 0 && story.vorn) kinder.push(story.vorn);
            for (var i = a.vonSeite; i <= a.bisSeite && i < proSeite.length; i++) {
              var el = proSeite[i];
              if (story && !story.fest[i]) {
                // Story: der Strom läuft durch; nur eine Seite ohne passenden Absatz trägt ihre Objekte an einem eigenen kaum sichtbaren Absatz
                if (story.eigen[i]) kinder.push(new D.Paragraph({ style: ids.standard, spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' }, children: el.anker }));
                Array.prototype.push.apply(kinder, story.pro[i] || []);
                Array.prototype.push.apply(kinder, el.ende);
                continue;
              }
              if (i > a.vonSeite || el.anker.length) {
                // Eine Seite des Lernwerkzeugs ist ein fester Behälter: jede Folgeseite beginnt in Word auf einer neuen Seite (am Abschnittsanfang der Abschnittsumbruch).
                // Der Umbruch steht an einem eigenen, kaum sichtbaren Absatz vor dem ersten Inhalt der Folgeseite.
                // An diesem ersten Absatz der Seite hängen die verankerten Objekte (auf der ersten Seite nur, wenn es welche gibt).
                kinder.push(new D.Paragraph({ style: ids.standard, pageBreakBefore: i > a.vonSeite, spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' }, children: el.anker }));
              }
              Array.prototype.push.apply(kinder, el.inhalt);
              Array.prototype.push.apply(kinder, el.ende);
            }
            var R = dd.seitenRaender(doc, a.vonSeite) || r, PF = formatVon(doc, a.vonSeite);   // K-13d: Format des Abschnitts (hoch/quer)
            var sEig = { size: wordGroesse(D, PF), margin: { top: twipMm(R.o), right: twipMm(R.r), bottom: twipMm(R.u), left: twipMm(R.l) } };
            if (k > 0) sEig.pageNumbers = { start: 1 };   // Seiten zählen je Abschnitt neu (wie D.index)
            ctx.textBreiteMm = Math.max(20, PF.b - (+R.l || 0) - (+R.r || 0)); ctx.textBreite = twipMm(ctx.textBreiteMm);
            // NO-05: Wasserzeichen als Bild in Seitengrösse des Abschnitts (hoch/quer), hinter dem Text, in jeder Kopfzeile
            ctx.wzAbsatz = null;
            var wzUrl = LW.seitengestalt && LW.seitengestalt.wasserzeichenPng ? LW.seitengestalt.wasserzeichenPng(doc, PF.b, PF.h, 150) : null;
            if (wzUrl) {
              var wzBytes = bytesAusDataUrl(wzUrl), wzPF = PF, wzText = (LW.seitengestalt.wasserzeichen(doc) || {}).text || '';
              ctx.wzAbsatz = function () {
                return new D.Paragraph({ children: [new D.ImageRun({ type: 'png', data: wzBytes, transformation: { width: px(wzPF.b), height: px(wzPF.h) },
                  floating: { horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.PAGE, offset: 0 }, verticalPosition: { relative: D.VerticalPositionRelativeFrom.PAGE, offset: 0 },
                    behindDocument: true, allowOverlap: true, lockAnchor: true, layoutInCell: true, zIndex: 1, wrap: { type: D.TextWrappingType.NONE } },
                  altText: { name: 'Wasserzeichen', title: 'Wasserzeichen', description: wzText } })] });
              };
              ctx.wasserzeichen = true;
            }
            var abLinks = LW.bogenLage ? LW.bogenLage(doc, a.vonSeite) === 'links' : false;   // NF-04: Abschnitt beginnt auf einer linken Seite (11b-bogen.js, M1-5)
            // NF-04: gespiegelte Ränder – Word nimmt ungerade Seiten als rechte (innen = links); beginnt der Abschnitt links, innen/aussen vertauscht eintragen
            var bgA = LW.bogenAktiv ? LW.bogenAktiv(doc) : null;
            if (bgA && bgA.gespiegelt && abLinks) { var mt = sEig.margin.left; sEig.margin.left = sEig.margin.right; sEig.margin.right = mt; ctx.spiegelTausch = true; }
            var kfw = kopfFuss(D, ctx, doc, { nr: a.nr, von: a.vonSeite, bis: a.bisSeite, mehrere: mehrere, links: abLinks }, zeilen[k].kopf, zeilen[k].fuss, vorher, gerade);
            ctx.wzAbsatz = null;
            if (kfw.hat.kopfzeile) sEig.margin.header = twipMm(dd.kopfOben(doc, R));
            if (kfw.hat.fusszeile) sEig.margin.footer = twipMm(Math.max(5, PF.h - dd.fussOben(doc, R, PF) - dd.KF_HOEHE));
            var eig = { page: sEig };
            if (k > 0) eig.type = D.SectionType.NEXT_PAGE;
            if (kfw.titlePage) eig.titlePage = true;
            var ab = { properties: eig, children: kinder.length ? kinder : [leer(false)] };
            if (kfw.headers) ab.headers = kfw.headers;
            if (kfw.footers) ab.footers = kfw.footers;
            abschnitte.push(ab);
          });
          if (mehrere) ctx.abschnittZahl = liste.length;
        }
        var normal = vorlageEigenschaften(doc.vorlagen && doc.vorlagen.standard || {});
        var kfStile = kopfFussStile(D, doc);
        // Hintergrund (K-09): Word kennt nur einen für das ganze Dokument; es gilt der der ersten Seite
        var hgs = {}, hg = LW.hintergrund ? LW.hintergrund(doc) : '#FFFFFF';
        seiten.forEach(function (sx, i) {
          var h = String((LW.hintergrund ? LW.hintergrund(doc, sx) : '#FFFFFF') || '#FFFFFF').toUpperCase();
          if (h === '#FFFFFF' && LW.seitengestalt && LW.seitengestalt.farbe(doc)) h = String(LW.seitengestalt.farbe(doc)).toUpperCase();   // NO-05: Seitenfarbe, wo kein eigener Hintergrund
          if (i === 0) hg = h;
          hgs[h] = true;
        });
        if (Object.keys(hgs).length > 1) ctx.meldungen.push('Die Seiten haben verschiedene Hintergründe (Muster oder Layout); Word kennt nur einen Hintergrund für das ganze Dokument: Es gilt der von Seite 1.');
        if (ctx.wasserzeichen) ctx.meldungen.push('Das Wasserzeichen steht in Word als Bild hinter dem Text in der Kopfzeile jedes Abschnitts (in Word über «Kopfzeile bearbeiten» änderbar).');
        if (wegZahl) ctx.meldungen.push(wegZahl === 1 ? 'Ein Objekt auf einer ausgeblendeten oder nicht druckbaren Ebene (oder einzeln ausgeblendet) ist nicht in der Datei.' : wegZahl + ' Objekte auf ausgeblendeten oder nicht druckbaren Ebenen (oder einzeln ausgeblendet) sind nicht in der Datei.');
        if (ctx.umfluss.kontur) ctx.meldungen.push('Textumbruch «Passend» (' + ctx.umfluss.kontur + (ctx.umfluss.kontur === 1 ? ' Objekt' : ' Objekte') + '): Word folgt dort dem umgebenden Rechteck, nicht dem Umriss; in Word lässt sich der Umriss über «Umbruchpunkte bearbeiten» anpassen.');
        if (ctx.umflussTextfeld.length) ctx.meldungen.push('Freie Textfelder auf ' + (ctx.umflussTextfeld.length === 1 ? 'Seite ' : 'den Seiten ') + ctx.umflussTextfeld.join(', ') + ' weichen einem Objekt mit Textumbruch in Word nicht aus (der Umbruch wirkt dort nur auf den Fliesstext): Ihr Text läuft unter dem Objekt durch.');
        if (ctx.umflussTeils.length) ctx.meldungen.push('Auf ' + (ctx.umflussTeils.length === 1 ? 'Seite ' : 'den Seiten ') + ctx.umflussTeils.join(', ') + ' weicht im Werkzeug nur ein Teil des Fliesstextes dem Objekt aus; in Word weicht aller Fliesstext aus.');
        if (LW.bogenAktiv && LW.bogenAktiv(doc)) ctx.meldungen.push('Doppelseiten: Word zeigt die Seiten einzeln.' + (LW.bogenAktiv(doc).gespiegelt ? ' Die Ränder sind gespiegelt (innen und aussen).' : '') + (ctx.bogenTausch || ctx.spiegelTausch ? ' Die Zeile oder der Rand für linke Seiten steht in Abschnitten, die links beginnen, in Word auf den ungeraden Seiten; das stimmt, solange Word die Seiten gleich umbricht.' : '') + ' Der Bundsteg (Abstand zwischen den Seiten) gilt nur in der Ansicht und im PDF «Als Doppelseiten speichern».');
        if (ctx.evenOdd) ctx.meldungen.push('«Gerade Seiten anders» gilt in Word für das ganze Dokument: Abschnitte ohne eigene Zeile für gerade Seiten zeigen dort dieselbe Zeile wie auf ungeraden Seiten.');
        function widowDefault(spacing) { var w = witwenWaisen(); return w === undefined ? { spacing: spacing } : { spacing: spacing, widowControl: w }; }
        var d = new D.Document({
          evenAndOddHeaderAndFooters: ctx.evenOdd ? true : undefined,
          background: hg && hg !== '#FFFFFF' ? { color: hexOhne(hg, 'FFFFFF') } : undefined,
          creator: 'Lernwerkzeug', lastModifiedBy: 'Lernwerkzeug', title: String(doc.titel || ''), description: '',
          styles: {
            default: { document: { run: { font: SCHRIFT, size: normal.run.size, language: { value: 'de-CH' }, color: normal.run.color }, paragraph: widowDefault(normal.paragraph.spacing) } },
            paragraphStyles: baueStile(doc, ids, D, ctx.numbering).concat([
              kfStile.Header,
              kfStile.Footer,
              { id: 'TOCHeading', name: 'TOC Heading', basedOn: 'Normal', next: 'Normal', quickFormat: true,
                run: { bold: true, size: 28, color: hexOhne(normal.run.color, '2C100E') }, paragraph: { spacing: { before: 120, after: 160 } } }]),
            characterStyles: [{ id: 'IndexLink', name: 'Index Link' }].concat(zeichenStile(doc, zeichen))
          },
          // Silbentrennung (Schalter je Dokument): Word trennt dann selbst, nach seinen eigenen Regeln
          hyphenation: doc.silbentrennung === true ? { autoHyphenation: true } : undefined,
          footnotes: notenZahl ? wordNoten : undefined,
          // Antworten und «erledigt» stehen in commentsExtended.xml; die Bibliothek schreibt es, sobald ein Eintrag parentId trägt (auch null)
          comments: ctx.kom && ctx.kom.eintraege.length ? { children: ctx.kom.eintraege } : undefined,
          // Schreibschutz von Word, ohne Kennwort: «alles» = nur lesen, «felder» = nur Formulare ausfüllen
          protection: schutzArt ? { type: schutzArt === 'felder' ? D.DocumentProtectionType.FORMS : D.DocumentProtectionType.READ_ONLY } : undefined,
          numbering: { config: ctx.numbering.konfig.length ? ctx.numbering.konfig : [{ reference: 'lw-leer', levels: listenEbenen(D, 'punkt') }] },
          sections: abschnitte
        });
        return D.Packer.toBlob(d).then(function (blob) { return gruppenDatei(ctx, blob); }).then(function (blob) { return ketteDatei(ctx, blob); }).then(function (blob) { return stilDatei(ctx, blob); }).then(function (blob) { return spiegelDatei(ctx, doc, blob); }).then(function (blob) {
          var m = [];
          ctx.meldungen.forEach(function (t) { m.push(t); });
          var u = Object.keys(ctx.uebersprungen).map(function (k) { return k + (ctx.uebersprungen[k] > 1 ? ' (' + ctx.uebersprungen[k] + ' mal)' : ''); });
          if (u.length) m.push('Nicht übernommen: ' + u.join(', ') + '.');
          LW.docxExport.meldungen = m;
          LW.docxExport.felder = ctx.felder;
          LW.docxExport.objekte = ctx.objekte;
          LW.docxExport.umfluss = ctx.umfluss;
          LW.docxExport.abschnitte = ctx.abschnittZahl || 1;
          LW.docxExport.ueberarbeiten = Object.assign({ kommentare: 0, antworten: 0, erledigt: 0, amText: 0, amObjekt: 0, ohneStelle: 0 }, ctx.kom ? ctx.kom.zahl : {},
            { schutz: schutzArt ? (schutzArt === 'felder' ? 'forms' : 'readOnly') : null });
          LW.docxExport.dossier = { fussnoten: notenZahl, marken: Object.keys(ctx.gesetzt).length, beschriftungen: ctx.beschriftungen, verzeichnisse: ctx.verzeichnisse,
            kopfzeile: !!ctx.kf.kopfzeile, fusszeile: !!ctx.kf.fusszeile, felder: ctx.kfFelder };
          return blob;
        });
        });
      });
    });
  }

  /* Reine Umrechnungen für den Test (material-bau/werkzeug/export_test.js); im Werkzeug nicht benutzt */
  LW.docxExport.intern = { zeichenLauf: zeichenLauf, baueStile: baueStile, vorlagenIds: vorlagenIds, zeichenIds: zeichenIds, zeichenStile: zeichenStile, vorlageEigenschaften: vorlageEigenschaften, nummerListe: nummerListe, listenZuordnung: listenZuordnung, defFormat: defFormat, defWert: defWert, defEbenen: defEbenen, defSchritt: defSchritt, tabStil: tabStil, listenEbenen: listenEbenen, kopfFussStile: kopfFussStile, farbHex: farbHex, gruppenNachziehen: gruppenNachziehen, ketteNachziehen: ketteNachziehen, spiegelSettings: spiegelSettings,
    formateAufloesen: formateAufloesen, ankerPlan: ankerPlan, ankerLage: ankerLage, ankerZielPruefer: ankerZielPruefer, tabWerte: tabWerte, textfeldStil: textfeldStil, zipText: zipText, zellPlan: zellPlan, tabellenStile: tabellenStile, stilNachziehen: stilNachziehen };

  /* K1: Was beim Word-Export verloren geht oder anders wird, aus dem Dokument gelesen (ohne den Export auszuführen). -> Liste von Sätzen.
     Zahlen kommen aus LW.pdf.vorabZahlen (40-export-pdf.js); fehlt es, bleibt die Liste leer. Beleg je Fall im Kommentar. */
  LW.docxExport.vorabVerlust = function (doc) {
    var out = [], z = LW.pdf && LW.pdf.vorabZahlen ? LW.pdf.vorabZahlen(doc) : null;
    if (!doc || !z) return out;
    var praes = doc.art === 'praesentation';
    function n(k, eins, viele) { return k === 1 ? eins : k + ' ' + viele; }
    if (z.felder && !(doc.schutz && doc.schutz.art === 'felder')) out.push(n(z.felder, 'Ein Ausfüllfeld wird', 'Ausfüllfelder werden') + ' in Word zu ' + (z.felder === 1 ? 'einer Linie' : 'Linien') + ' zum Schreiben von Hand.');   // 45-export-word.js:983-1004 (echte Formularfelder nur mit Schutz «felder», :2092)
    if (z.ebenenWeg) out.push(z.ebenenWeg === 1 ? 'Ein Objekt auf einer ausgeblendeten oder nicht druckbaren Ebene fehlt in der Word-Datei.' : z.ebenenWeg + ' Objekte auf ausgeblendeten oder nicht druckbaren Ebenen fehlen in der Word-Datei.');   // :2220
    if (z.spruenge) out.push(z.spruenge === 1 ? 'Ein Sprung an einem Objekt geht in Word nicht; Links auf Webadressen und E-Mail gehen.' : z.spruenge + ' Sprünge an Objekten gehen in Word nicht; Links auf Webadressen und E-Mail gehen.');   // :1198-1201
    if (z.aufnahmen) out.push('Sprachaufnahmen sind in Word nicht enthalten.');   // :2125
    if (z.medien) out.push((z.medien === 1 ? 'Ein Video oder Ton steht' : z.medien + ' Videos oder Töne stehen') + ' in Word nur als Vorschaubild.');   // :2127
    if (praes && doc.master && (doc.master.elemente || []).length) out.push('Die Elemente des Folienmasters sind in Word nicht enthalten.');   // :2092
    if (praes && (doc.seiten || []).some(function (s) { return s && ((Array.isArray(s.animationen) && s.animationen.length) || s.uebergang); })) out.push('Animationen und Übergänge gibt es in Word nicht.');   // :1265
    if (LW.bogenAktiv && LW.bogenAktiv(doc)) out.push('Word zeigt die Seiten einzeln; der Bundsteg der Doppelseiten gilt nur in der Ansicht und im PDF.');   // :2224
    if (LW.hintergrund && (doc.seiten || []).length > 1) {   // :2208-2218 (nur ein Hintergrund für das ganze Dokument)
      var hgs = {};
      (doc.seiten || []).forEach(function (sx) { hgs[String(LW.hintergrund(doc, sx) || '#FFFFFF').toUpperCase()] = true; });
      if (Object.keys(hgs).length > 1) out.push('Word kennt nur einen Hintergrund für das ganze Dokument: Es gilt der von Seite 1.');
    }
    return out;
  };
  LW.docxExport.erzeuge = function (doc) {
    doc = doc || LW.zustand.doc;
    if (!doc) return Promise.reject(new Error('Es ist kein Dokument offen.'));
    if (doc.lernpfad && LW.lpExport) doc = LW.lpExport.flach(doc);   // Lernpfad-Bausteine als Werkzeug-Blöcke (59-lp-export.js)
    return bauen(doc).catch(function (e) {
      if (!(e && e.ketteRueckfall)) throw e;
      // X-01b: die Verkettung liess sich nicht schreiben: ganze Datei noch einmal mit Fragmenten (Weg B)
      if (window.console) console.warn('LW Word Ketten', e);
      ketteStopp = true;
      return bauen(doc).then(function (blob) {
        ketteStopp = false;
        LW.docxExport.meldungen.push('Die Textfelder liessen sich nicht verketten; sie stehen in Word einzeln, jedes mit seinem Teil des Textes.');
        return blob;
      }, function (e2) { ketteStopp = false; throw e2; });
    });
  };

  LW.befehl('export.docx', {
    titel: 'Als Word-Datei speichern',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      LW.editor.syncAusDom();
      var doc = LW.fassung.fuerExport(LW.story.kopie(LW.zustand.doc));   // Story-sicher: verkettete Rahmen tragen ihre Blöcke (06b-story.js)
      var zusatz = LW.fassung.zusatzName(LW.zustand.doc);
      var praes = doc.art === 'praesentation';
      var ui = LW.ui, dname = dateiName(doc.titel, zusatz);
      function lauf() {
        var start = praes
          ? 'Word-Datei wird erstellt: Jede Folie wird ein eigener Abschnitt, mit dem Titel als Überschrift und den Inhalten darunter.'
          : 'Word-Datei wird erstellt …';
        var fort = ui.fortschritt ? ui.fortschritt(start) : null;
        if (!fort) ui.toast(start, 'hinweis');
        return LW.docxExport.erzeuge(doc).then(function (blob) {
          var rh = LW.fassung.rundreiseHinweis ? LW.fassung.rundreiseHinweis(doc) : '';   // SONST-Q02: Lösungen und Fassungen überleben das Wiedereinlesen nicht
          if (rh) (LW.docxExport.meldungen = LW.docxExport.meldungen || []).push(rh);
          if (fort) fort.text('Datei wird gespeichert …');
          return LW.herunterladen(dname, blob).then(function (ok) {
            var m = (LW.docxExport.meldungen || []).slice();
            if (ok === false) { if (fort) fort.weg(); return false; }
            var fertigText = 'Die Word-Datei ist gespeichert: ' + dname;
            if (m.length && ui.bericht) {
              if (fort) fort.weg();
              ui.toast(fertigText + '. Einiges wurde vereinfacht oder nicht übernommen.', 'ok', { dauer: 15000, knoepfe: [{ text: 'Bericht zeigen', aktion: function () {
                ui.bericht('Vereinfacht oder nicht übernommen', m.map(function (t) { return { art: 'hinweis', text: t }; }), { einleitung: dname + ' wurde gespeichert. Diese Stellen sind in Word anders als im Dokument:' });
              } }] });
            } else if (m.length) {
              if (fort) fort.weg();
              ui.toast(fertigText + ' ' + m.join(' '), 'hinweis', { dauer: 15000 });
            } else if (fort) fort.fertig(fertigText, 'ok');
            else ui.toast(fertigText, 'ok');
            return true;
          });
        }).catch(function (e) {
          console.error('LW Word-Export', e);
          var net = e && /Bibliothek konnte nicht geladen werden/.test(e.message || '');
          var was = 'Die Word-Datei konnte nicht erstellt werden';
          if (net) {
            // Die Word-Bibliothek ist nicht in der Datei eingebettet, sondern liegt daneben (lib/docx.iife.js)
            var t = was + ': Die Bibliothek dafür liess sich nicht laden. Lade die Seite neu und versuche es noch einmal. Hilft das nicht, fehlt die Datei «docx.iife.js» im Ordner «lib» neben dem Werkzeug.';
            if (fort) fort.weg();
            ui.toast(t, 'fehler');   // fertiger Satz: nicht über ui.fehler, sonst kommt der Grund «keine Verbindung» doppelt dazu
          } else if (fort) fort.fehler(was, e);
          else if (ui.fehler) ui.fehler(was, e);
          else ui.toast(was + '. Versuche es noch einmal.', 'fehler');
          return false;
        });
      }
      return LW.einmal ? LW.einmal('export.docx', 'Der Word-Export', lauf) : lauf();
    }
  });
  LW.funktionEcht('W37', 'export.docx');
})();
