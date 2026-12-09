/* == 59-lernpfad.js: Lernpfad-Dossier bearbeitbar im Werkzeug (LW.lernpfad). Paket C (Einbau). Besitzer: Paket C ==
   Verbindet Import (48-lp-import.js, LW.lpImport) und Zeichner (59-lp-zeichner.js, LW.lpZeichner) mit dem Kern (docs/LERNPFAD-SPEZ.md):
     LW.lernpfad.ausStudio(studioDoc, assets, titel, opt?) -> Promise<doc>   Studio-Modell -> LW-Dokument (Bilder und Symbole in LW.medien)
     LW.lernpfad.zuStudio(doc) -> studioDoc                                   zurück, ohne Verlust (Rundreise gleich)
     LW.lernpfad.istLernpfadDoc(doc)   LW.lernpfad.uebernimm(htmlText, dateiname) -> Promise<{ docId, bericht, doc }>
     LW.lernpfad.schmueckeSeite / css  (vom Editor aufgerufen, 10-editor.js)
   Fester Blocktyp «lp»: zeichnet LW.lpZeichner.block; im Modus «Bearbeiten» sind die Texte (bs-t[data-text]) direkt beschreibbar, die Änderung
   geht über den Zeiger (relativ zu props) mit LW.aendern ins Modell (Rückgängig, Speichern). Bilder liegen in LW.medien, nie im Dokument. == */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el;
  var L = LW.lernpfad = {};
  var Z = function () { return LW.lpZeichner; };

  /* ---------- Hilfen ---------- */
  function klon(w) { return w === undefined ? undefined : JSON.parse(JSON.stringify(w)); }
  function sortiert(w) {
    if (Array.isArray(w)) return w.map(sortiert);
    if (w && typeof w === 'object') { var o = {}; Object.keys(w).sort().forEach(function (k) { o[k] = sortiert(w[k]); }); return o; }
    return w;
  }
  function gleich(a, b) { return JSON.stringify(sortiert(a)) === JSON.stringify(sortiert(b)); }
  function istText(w) { return !!w && typeof w === 'object' && Array.isArray(w.absaetze); }
  function textLauf(l) { return !!l && typeof l === 'object' && typeof l.text === 'string' && !('symbol' in l) && !('verweis' in l) && !('feld' in l) && !('nummer' in l); }
  function zeigerTeile(z) { return String(z || '').split('/').slice(1).map(function (t) { return t.replace(/~1/g, '/').replace(/~0/g, '~'); }); }
  function holeAm(props, z) { var o = props; zeigerTeile(z).forEach(function (t) { o = o == null ? o : o[t]; }); return o; }
  function setzeAm(props, z, wert) {
    var t = zeigerTeile(z), o = props;
    for (var i = 0; i < t.length - 1; i++) { if (o == null) return false; o = o[t[i]]; }
    if (o == null || !t.length) return false;
    o[t[t.length - 1]] = wert; return true;
  }
  function b64Text(b64) {
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }

  L.istLernpfadDoc = function (doc) { return !!(doc && doc.lernpfad && doc.lernpfad.studio); };

  /* ---------- Modell: Studio <-> LW ---------- */
  var OHNE_STUDIO = { typ: 1, fassung: 1 };   // Felder, die LW an einen Block hängt und das Studio nicht kennt
  function blockZuStudio(b, tief) {
    var o = {};
    Object.keys(b).forEach(function (k) { if (!OHNE_STUDIO[k]) o[k] = tief ? klon(b[k]) : b[k]; });
    return o;
  }
  function seiteZuStudio(s, tief) {
    var p = {};
    var lp = s.lp || {};
    Object.keys(lp).forEach(function (k) { p[k] = tief ? klon(lp[k]) : lp[k]; });
    if (p.id === undefined) p.id = s.id;
    var bl = [];
    (s.rahmen || []).forEach(function (r) {
      if (r.typ !== 'text') return;
      (r.bloecke || []).forEach(function (b) { if (b && b.typ === 'lp') bl.push(blockZuStudio(b, tief)); });
    });
    p.bausteine = bl;
    return p;
  }
  /* Studio-Dokument mit seiten. tief = Kopie (Rundreise, Prüfregeln); sonst flach (nur Zeichnen, teilt die Objekte). */
  function studioVon(doc, tief) {
    var s = {};
    var st = doc.lernpfad.studio;
    Object.keys(st).forEach(function (k) { s[k] = tief ? klon(st[k]) : st[k]; });
    s.seiten = (doc.seiten || []).map(function (x) { return seiteZuStudio(x, tief); });
    return s;
  }
  L.zuStudio = function (doc) {
    if (!L.istLernpfadDoc(doc)) throw new Error('Kein Lernpfad-Dossier.');
    return studioVon(doc, true);
  };

  function seiteAusStudio(p) {
    var lp = {};
    Object.keys(p).forEach(function (k) { if (k !== 'bausteine') lp[k] = klon(p[k]); });
    var bloecke = (p.bausteine || []).map(function (b) {
      var o = {};
      Object.keys(b).forEach(function (k) { o[k] = klon(b[k]); });
      o.typ = 'lp';
      return o;
    });
    return {
      id: p.id, layout: 'text', lp: lp, notizen: '',
      rahmen: [{ id: 'r_' + p.id, typ: 'text', platzhalter: null, rolle: 'haupt', x: 0, y: 0, b: 210, h: 297, bloecke: bloecke }]
    };
  }
  /* css: aus opt.css, sonst aus assets['design.css'] (die Datei gehört nicht zu den Medien). */
  L.ausStudio = function (studioDoc, assets, titel, opt) {
    opt = opt || {}; assets = assets || {};
    var d = LW.neuesDokument(titel || (studioDoc.meta && studioDoc.meta.titel) || 'Lernpfad-Dossier', 'dokument');
    d.format = { b: 210, h: 297 }; d.raender = { o: 0, r: 0, u: 0, l: 0 };
    var studio = klon(studioDoc); delete studio.seiten;
    var css = typeof opt.css === 'string' ? opt.css : '';
    if (typeof studio.designCss === 'string') { if (!css) css = studio.designCss; delete studio.designCss; }   // Probedateien tragen das CSS im Studio-Dokument
    if (!css && assets['design.css']) { var a = assets['design.css']; css = typeof a.text === 'string' ? a.text : (a.b64 ? b64Text(a.b64) : ''); }
    d.seiten = (studioDoc.seiten || []).map(seiteAusStudio);
    if (!d.seiten.length) d.seiten.push(LW.neueSeite(d, 'text'));
    var medien = {}, map = {};
    var namen = Object.keys(assets).filter(function (n) { return n !== 'design.css' && assets[n] && assets[n].b64 != null; });
    d.lernpfad = { studio: studio, css: css, medien: medien };
    return Promise.all(namen.map(function (n) {
      var a = assets[n];
      return LW.medien.speichere({ typ: a.mime || a.typ || 'application/octet-stream', b64: a.b64, name: n, bpx: 0, hpx: 0 }, d.id).then(function (m) {
        medien[n] = m.id; map[n] = 'data:' + (a.mime || a.typ || 'application/octet-stream') + ';base64,' + a.b64;
      });
    })).then(function () {
      karten[d.id] = { map: map, fehler: {}, laedt: false, stand: 1 };
      return d;
    });
  };
  /* HTML-Text eines Lernpfad-Dossiers -> bearbeitbares Dokument, gespeichert und geöffnet (opt.oeffnen === false: nur speichern). */
  L.uebernimm = function (text, dateiname, opt) {
    opt = opt || {};
    if (!LW.lpImport) return Promise.reject(new Error('Der Import für Lernpfad-Dossiers ist nicht eingebaut.'));
    var titelAusName = String(dateiname || '').replace(/\.[^.]*$/, '');
    return LW.lpImport.lies(text, dateiname).then(function (r) {
      var titel = (r.doc && r.doc.meta && r.doc.meta.titel) || titelAusName || 'Lernpfad-Dossier';
      return L.ausStudio(r.doc, r.assets, titel, { css: r.css }).then(function (d) {
        return LW.ablage.speichern(d).then(function () {
          if (opt.oeffnen === false) return null;
          return LW.oeffne(d.id);
        }).then(function () { return { docId: d.id, bericht: r.bericht, doc: d }; }, function (e) {
          return LW.ablage.loeschen(d.id).catch(function () {}).then(function () { throw e; });
        });
      });
    });
  };

  /* ---------- Bilder und Symbole: vorladen ---------- */
  var karten = {};   // docId -> { map: { name: dataUrl }, fehler, laedt, stand }
  function karte(doc) {
    var m = (doc.lernpfad && doc.lernpfad.medien) || {};
    var k = karten[doc.id] || (karten[doc.id] = { map: {}, fehler: {}, laedt: false, stand: 0 });
    if (k.laedt) return k;
    var fehlt = Object.keys(m).filter(function (n) { return !k.map[n] && !k.fehler[n]; });
    if (!fehlt.length) return k;
    k.laedt = true;
    Promise.all(fehlt.map(function (n) {
      return LW.medien.hole(m[n]).then(function (med) { k.map[n] = med.dataUrl || ('data:' + med.typ + ';base64,' + med.b64); }, function () { k.fehler[n] = 1; });
    })).then(function () {
      k.laedt = false; k.stand += 1;
      if (LW.zustand.doc && LW.zustand.doc.id === doc.id && LW.editor && LW.editor.zeichne && LW.zustand.ansicht === 'editor') LW.editor.zeichne();
    });
    return k;
  }
  L.bereit = function (doc) { var k = doc && L.istLernpfadDoc(doc) ? karte(doc) : null; return !k || !k.laedt; };
  L.bilder = function (doc) { return karte(doc).map; };
  var cssMerke = { id: null, roh: null, stand: -1, n: -1, wert: '' };
  L.css = function (doc) {
    if (!L.istLernpfadDoc(doc) || !Z()) return '';
    var k = karte(doc), n = (doc.seiten || []).length;
    if (cssMerke.id === doc.id && cssMerke.roh === doc.lernpfad.css && cssMerke.stand === k.stand && cssMerke.n === n) return cssMerke.wert;
    var w = Z().css(doc, k.map) || '';
    cssMerke = { id: doc.id, roh: doc.lernpfad.css, stand: k.stand, n: n, wert: w };
    return w;
  };

  /* ---------- Zeichnen: ein Zwischenspeicher je Arbeitsgang (bis die laufende Aufgabe zu Ende ist) ---------- */
  var tick = null;
  function arbeit(doc) {
    if (tick && tick.doc === doc) return tick;
    var t = tick = { doc: doc, studio: studioVon(doc, false), ab: null, seiteVon: {} };
    t.studio.seiten.forEach(function (p) { p.bausteine.forEach(function (b) { t.seiteVon[b.id] = p; }); });
    t.abgeleitet = function () { if (!t.ab) t.ab = Z().ableite(t.studio); return t.ab; };
    t.ctx = function (ansicht, k) { return { doc: t.studio, ansicht: ansicht, assets: k.map, abgeleitet: t.abgeleitet() }; };
    Promise.resolve().then(function () { if (tick === t) tick = null; });
    return t;
  }

  /* ---------- Seite: Klassen, Rahmen, Register und Fussleiste ---------- */
  L.schmueckeSeite = function (seiteEl, seite, doc, opt) {
    if (!Z() || !seite.lp) return;
    opt = opt || {};
    seiteEl.classList.add('lw-lp');
    seiteEl.setAttribute('data-ansicht', opt.bearbeitbar ? 'bearbeiten' : 'lernende');
    seiteEl.setAttribute('data-lp-vorlage', seite.lp.vorlage || '');
    var haupt = seiteEl.querySelector('.lw-rahmen[data-rolle="haupt"]');
    if (haupt) {
      var sv = Z().SEITENVORLAGEN[seite.lp.vorlage] || { klasse: 'page' };
      sv.klasse.split(' ').forEach(function (c) { haupt.classList.add(c); });
      var hid = seite.lp.id || seite.id;
      if (LW.idGueltig(hid)) haupt.id = hid; else haupt.removeAttribute('id');   // SEC-06 (Review A, PR #30): Studio-Kennung wie «lw-dialoge» nie ins DOM
      haupt.setAttribute('data-lp-seite', seite.lp.id || seite.id);
      haupt.style.left = '0'; haupt.style.top = '0'; haupt.style.width = doc.format.b + 'mm'; haupt.style.height = doc.format.h + 'mm';
    }
    var alt = seiteEl.querySelector(':scope > .lw-lp-geruest'); if (alt) alt.remove();
    var g = el('div', { class: 'page lw-lp-geruest', contenteditable: 'false', 'aria-hidden': 'true' });
    try {
      var t = arbeit(doc), k = karte(doc), i = doc.seiten.indexOf(seite);
      var r = i >= 0 ? Z().rahmen(t.studio, i, t.ctx(opt.bearbeitbar ? 'bearbeiten' : 'lernende', k)) : {};
      g.appendChild(r.label || el('span', { class: 'page-label', text: seite.lp.label || '' }));
      if (r.thumbs) g.appendChild(r.thumbs);
      if (r.fuss) g.appendChild(r.fuss);
    } catch (e) { console.error('LW Lernpfad Gerüst', e); }
    seiteEl.appendChild(g);
  };

  /* ---------- Fester Blocktyp «lp» ---------- */
  var infos = new WeakMap(), snaps = new WeakMap();   // bs-t -> { blockId, zeiger }, bs-t -> gezeichneter Textwert (Bezug der Läufe)
  LW.blocktyp('lp', {
    name: 'Lernpfad-Baustein',
    zeichne: function (block, k) {
      var doc = k.doc;
      var t = arbeit(doc), kk = karte(doc);
      var sb = blockZuStudio(block, false), seite = t.seiteVon[block.id] || null;
      var ctx = t.ctx(k.bearbeitbar ? 'bearbeiten' : 'lernende', kk); ctx.seite = seite;
      var e = Z().block(sb, ctx);
      if (k.bearbeitbar) macheBearbeitbar(e, block);
      return e;
    },
    text: function (block) { return Z() ? Z().klartext(blockZuStudio(block, false)) : ''; }
  });

  /* ---------- Texte direkt bearbeiten ---------- */
  var ENTER_ARTEN = { paragraph: 1, story: 1, textbox: 1 };   // dort darf Enter einen neuen Absatz machen (sonst nur, wo der Text schon mehrere hat)
  var wartend = [], timer = null, komponiert = false;
  function macheBearbeitbar(e, block) {
    var ziele = Array.prototype.slice.call(e.querySelectorAll('bs-t[data-text]')).filter(function (t) {
      return !t.hasAttribute('data-wurzel') && !t.closest('[contenteditable="false"]') && !t.closest('[data-art="html_legacy"]');
    });
    if (!ziele.length) return;
    ziele.forEach(function (t) {
      var z = t.getAttribute('data-text'), w = holeAm(block.props, z);
      if (!istText(w)) return;
      t.setAttribute('contenteditable', 'true'); t.setAttribute('data-lp-edit', ''); t.setAttribute('spellcheck', 'true');
      infos.set(t, { blockId: block.id, zeiger: z }); snaps.set(t, klon(w));
    });
    function imText(ev) { return ev.target && ev.target.closest ? ev.target.closest('[data-lp-edit]') : null; }
    /* Der Kern wählt sonst bei Klick und Doppelklick den ganzen Block; im Text soll die Schreibmarke gesetzt werden. */
    e.addEventListener('mousedown', function (ev) { if (imText(ev)) ev.stopPropagation(); });
    e.addEventListener('dblclick', function (ev) { if (imText(ev)) ev.stopPropagation(); });
    e.addEventListener('input', function (ev) {
      var t = imText(ev); if (!t) return;
      ev.stopPropagation();
      if (wartend.indexOf(t) < 0) wartend.push(t);
      var sid = seiteIdVon(t); if (sid) LW.melde('tippt', { seitenId: sid });
      plane();
    });
    e.addEventListener('beforeinput', function (ev) {
      var t = imText(ev); if (!t) return;
      if (ev.inputType === 'insertParagraph') { ev.preventDefault(); neuerAbsatz(t); }
    });
    e.addEventListener('paste', function (ev) {
      var t = imText(ev); if (!t) return;
      ev.stopPropagation(); ev.preventDefault();
      var s = (ev.clipboardData && ev.clipboardData.getData('text/plain')) || '';
      s = s.replace(/\s*\r?\n\s*/g, ' ');
      if (s) document.execCommand('insertText', false, s);
    });
    e.addEventListener('compositionstart', function (ev) { if (imText(ev)) komponiert = true; });
    e.addEventListener('compositionend', function (ev) { if (imText(ev)) { komponiert = false; if (wartend.indexOf(imText(ev)) < 0) wartend.push(imText(ev)); plane(); } });
    e.addEventListener('focusout', function (ev) { if (imText(ev)) spuelen(); });
  }
  function seiteIdVon(t) { var s = t.closest('.lw-seite'); return s ? s.getAttribute('data-seite') : null; }
  function plane() { clearTimeout(timer); if (komponiert) return; timer = setTimeout(function () { timer = null; spuelen(); }, 400); }
  function spuelen() {
    clearTimeout(timer); timer = null;
    var liste = wartend; wartend = [];
    var ok = false;
    liste.forEach(function (t) { if (sync(t, null)) ok = true; });
    return ok;
  }

  /* DOM -> Textwert. snap = der gezeichnete Wert (Bezug der Läufe über data-lauf), alt = der Wert im Modell. */
  function rgbHex(c) {   // wie rgbZuHex in 47-direktformat.js
    var m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(c || '');
    if (m) return '#' + [m[1], m[2], m[3]].map(function (z) { return ('0' + (+z).toString(16)).slice(-2); }).join('').toUpperCase();
    return /^#[0-9a-f]{6}$/i.test(c || '') ? c.toUpperCase() : null;
  }
  function aussehenSchluessel(l) { var o = {}; Object.keys(l).forEach(function (k) { if (k !== 'text') o[k] = l[k]; }); return JSON.stringify(sortiert(o)); }
  function zusammenlegen(laeufe) {
    var aus = [];
    laeufe.forEach(function (l) {
      var v = aus[aus.length - 1];
      if (v && textLauf(v) && textLauf(l) && aussehenSchluessel(v) === aussehenSchluessel(l)) aus[aus.length - 1] = Object.assign({}, v, { text: v.text + l.text });
      else aus.push(l);
    });
    return aus;
  }
  function leseAbsatz(quelle, snapAbsatz, nbspOk) {
    var blaetter = [], zuletzt = null;
    function geh(n, flags, basis) {
      if (n.nodeType === 3) { blaetter.push({ t: n.nodeValue, basis: basis || zuletzt, f: flags }); if (basis) zuletzt = basis; return; }
      if (n.nodeType !== 1) return;
      if (n.hasAttribute('data-insel')) { try { blaetter.push({ insel: JSON.parse(n.getAttribute('data-insel')) }); } catch (e) { /* kaputt: weglassen */ } return; }
      var tag = n.localName;
      if (tag === 'br') { if (!n.hasAttribute('data-platzhalter')) blaetter.push({ t: '\n', basis: basis || zuletzt, f: flags, br: true }); return; }
      if (n.hasAttribute('data-lauf') && snapAbsatz && snapAbsatz.laeufe) { var l = snapAbsatz.laeufe[+n.getAttribute('data-lauf')]; if (textLauf(l)) { basis = l; zuletzt = l; } }
      var f = flags;
      if (tag === 'b' || tag === 'strong') f = Object.assign({}, f, { fett: true });
      else if (tag === 'i' || tag === 'em') f = Object.assign({}, f, { kursiv: true });
      else if (tag === 'u') f = Object.assign({}, f, { unterstrichen: true });
      else if (tag === 'mark') f = Object.assign({}, f, { marker: LW.MARKERFARBEN.indexOf(n.getAttribute('data-farbe')) >= 0 ? n.getAttribute('data-farbe') : 'gelb' });   // M-04: Textmarker ins Modell
      else if (tag === 'span' && n.hasAttribute('data-fmt')) {   // M-06: Schriftart, -grösse, -farbe aus «Direkt formatieren» (47-direktformat.js)
        var st = n.style, fm = String(st.fontFamily || '').split(',')[0].replace(/^\s*["']|["']\s*$/g, '').trim();
        var gp = parseFloat(st.fontSize), fc = rgbHex(st.color);
        f = Object.assign({}, f);
        String(n.getAttribute('data-fmt-weg') || '').split(' ').forEach(function (x) {   // ausdrücklich entfernte Werte (47-direktformat.js)
          var feld = { f: 'schrift', g: 'groesse', c: 'farbe' }[x]; if (!feld) return;
          delete f[feld]; f.weg = Object.assign({}, f.weg); f.weg[feld] = true;
        });
        if (fm) f.schrift = fm; if (gp > 0) f.groesse = Math.round(gp * 2) / 2; if (fc) f.farbe = fc;
      }
      Array.prototype.forEach.call(n.childNodes, function (c) { geh(c, f, basis); });
    }
    quelle.forEach(function (n) { geh(n, {}, null); });
    var letzter = blaetter[blaetter.length - 1];
    if (letzter && letzter.br) blaetter.pop();   // letzter Zeilenumbruch ohne Platzhalter: Hilfsumbruch des Browsers
    var laeufe = [];
    blaetter.forEach(function (b) {
      if (b.insel) { laeufe.push(b.insel); return; }
      var s = nbspOk ? b.t : b.t.replace(/ /g, ' ');
      if (s === '') return;
      var o = { text: s }, basis = b.basis || {};
      Object.keys(basis).forEach(function (k) { if (k !== 'text' && k !== 'marken') o[k] = klon(basis[k]); });
      var m = {};
      Object.keys(basis.marken || {}).forEach(function (k) { if (k !== 'fett' && k !== 'kursiv' && k !== 'unterstrichen' && k !== 'marker') m[k] = basis.marken[k]; });
      if (b.f.fett) m.fett = true; if (b.f.kursiv) m.kursiv = true; if (b.f.unterstrichen) m.unterstrichen = true;
      if (b.f.marker) m.marker = b.f.marker;
      Object.keys(b.f.weg || {}).forEach(function (k) { delete m[k]; });
      if (b.f.schrift) m.schrift = b.f.schrift; if (b.f.groesse) m.groesse = b.f.groesse; if (b.f.farbe) m.farbe = b.f.farbe;   // M-06: Span gewinnt über die Basis
      if (Object.keys(m).length) o.marken = m;
      laeufe.push(o);
    });
    return zusammenlegen(laeufe);
  }
  /* -> { text, quellen: [bs-a oder null je Absatz] } */
  function leseText(tEl, snap, alt) {
    var quellen = [], gruppen = [], lose = null;
    function schliesse() { if (lose) { gruppen.push({ el: null, knoten: lose }); lose = null; } }
    Array.prototype.forEach.call(tEl.childNodes, function (k) {
      if (k.nodeType === 1 && k.localName === 'bs-a') { schliesse(); gruppen.push({ el: k, knoten: Array.prototype.slice.call(k.childNodes) }); }
      else if (k.nodeType === 1 && /^(div|p)$/i.test(k.localName)) { schliesse(); gruppen.push({ el: null, knoten: Array.prototype.slice.call(k.childNodes) }); }
      else (lose = lose || []).push(k);
    });
    schliesse();
    var nbspOk = JSON.stringify(snap || {}).indexOf(' ') >= 0 || JSON.stringify(alt || {}).indexOf('\\u00a0') >= 0;
    var absaetze = gruppen.map(function (g) {
      quellen.push(g.el);
      var idx = g.el && g.el.hasAttribute('data-absatz') ? +g.el.getAttribute('data-absatz') : -1;
      var sa = (snap && snap.absaetze && snap.absaetze[idx]) || null;
      var laeufe = leseAbsatz(g.knoten, sa, nbspOk);
      var pa = {};
      if (sa) Object.keys(sa).forEach(function (k) { if (k !== 'laeufe') pa[k] = klon(sa[k]); });
      pa.laeufe = laeufe;
      return pa;
    });
    if (!absaetze.length) { absaetze.push({ laeufe: [] }); quellen.push(null); }
    /* Absätze, die sich nicht geändert haben, bleiben genau wie im Modell (keine unnötige Neuordnung der Läufe) */
    var out = Object.assign({}, alt || snap || {}, { absaetze: absaetze });
    if (alt && alt.absaetze && alt.absaetze.length === absaetze.length) {
      out.absaetze = absaetze.map(function (a, i) {
        var o = alt.absaetze[i];
        return gleich(zusammenlegen(a.laeufe), zusammenlegen(o.laeufe || [])) && gleich(Object.assign({}, a, { laeufe: 0 }), Object.assign({}, o, { laeufe: 0 })) ? o : a;
      });
    }
    return { text: out, quellen: quellen };
  }
  /* B5: Der Rückgängig-Schritt «Tippen» nennt die ersten Wörter des geänderten Absatzes (höchstens 3), damit man im Verlauf erkennt, wo getippt wurde. */
  function tippTitel(neu, alt) {
    var na = (neu && neu.absaetze) || [], aa = (alt && alt.absaetze) || [], i = 0;
    for (; i < na.length; i++) if (!aa[i] || !gleich(na[i], aa[i])) break;
    if (i >= na.length) i = 0;
    var text = ((na[i] && na[i].laeufe) || []).map(function (l) { return textLauf(l) ? l.text : ''; }).join('');
    var w = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).slice(0, 3).join(' ');
    if (w.length > 30) w = w.slice(0, 29) + '…';
    return w ? 'Tippen: «' + w + '»' : 'Tippen';
  }
  function sync(t, titel) {
    var info = infos.get(t); if (!info) return false;
    var f = LW.block(info.blockId); if (!f) return false;
    var alt = holeAm(f.block.props, info.zeiger); if (!istText(alt)) return false;
    var neu = leseText(t, snaps.get(t), alt).text;
    if (gleich(neu, alt)) return false;
    return LW.aendern(titel || tippTitel(neu, alt), function () {
      var f2 = LW.block(info.blockId); if (f2) setzeAm(f2.block.props, info.zeiger, neu);
    }, { seiten: [f.seite.id], ausSync: true, ohneRendern: !titel, tippen: !titel });
  }

  /* M-06: Steht die Schreibmarke (oder Markierung) in einem bearbeitbaren Lernpfad-Text? */
  function textAnMarke() {
    var s = window.getSelection(), n = s && s.rangeCount ? s.getRangeAt(0).startContainer : null, e = n && (n.nodeType === 1 ? n : n.parentNode);
    return e && e.closest ? e.closest('[data-lp-edit]') : null;
  }
  L.imText = function () { return !!textAnMarke(); };
  /* M-06: Absatzformat (format.ausrichtung, format.liste) der Absätze in der Markierung ändern, ein Rückgängig-Schritt.
     fn(format, alleFormateVorher) ändert format; null = Schreibmarke nicht im Lernpfad-Text, false = nichts geändert. */
  L.absatzAendern = function (titel, fn) {
    var t = textAnMarke(); if (!t) return null;
    if (LW.gesperrt && LW.gesperrt()) { LW.ui.toast(LW.gesperrt(), 'hinweis'); return false; }
    var r = window.getSelection().getRangeAt(0);
    spuelen();
    var info = infos.get(t), f = info && LW.block(info.blockId); if (!f) return false;
    var alt = holeAm(f.block.props, info.zeiger); if (!istText(alt)) return false;
    var lese = leseText(t, snaps.get(t), alt), neu = klon(lese.text), welche = [];
    lese.quellen.forEach(function (q, i) { if (!q || r.intersectsNode(q)) welche.push(i); });
    if (!welche.length) return false;
    var vorher = welche.map(function (i) { return klon(neu.absaetze[i].format || {}); });
    welche.forEach(function (i) {
      var a = neu.absaetze[i], fm = a.format ? klon(a.format) : {};
      fn(fm, vorher);
      if (Object.keys(fm).length) a.format = fm; else delete a.format;
    });
    if (gleich(neu, alt)) return false;
    var sid = f.seite.id, bid = info.blockId, zg = info.zeiger;
    var ok = LW.aendern(titel, function () { var f2 = LW.block(bid); if (f2) setzeAm(f2.block.props, zg, neu); }, { seiten: [sid], ausSync: true });
    if (ok) setzeMarke(bid, zg, welche[0], 0);
    return ok;
  };

  /* Schreibmarke: Stelle im Absatz <-> DOM (Zeichen: Text, Zeilenumbruch und Insel zählen je 1) */
  function laenge(k) {
    if (k.nodeType === 3) return k.nodeValue.length;
    if (k.nodeType !== 1) return 0;
    if (k.hasAttribute('data-insel')) return 1;
    if (k.localName === 'br') return k.hasAttribute('data-platzhalter') ? 0 : 1;
    var n = 0; Array.prototype.forEach.call(k.childNodes, function (c) { n += laenge(c); }); return n;
  }
  function versatzIn(wurzel, ziel, zoff) {
    var n = 0, fertig = false;
    (function geh(k) {
      if (fertig) return;
      if (k === ziel) {
        if (k.nodeType === 3) n += zoff; else for (var i = 0; i < zoff && i < k.childNodes.length; i++) n += laenge(k.childNodes[i]);
        fertig = true; return;
      }
      if (k.nodeType === 1 && k.hasAttribute('data-insel')) { if (k.contains(ziel)) fertig = true; else n += 1; return; }
      if (k.nodeType === 3 || (k.nodeType === 1 && k.localName === 'br')) { n += laenge(k); return; }
      Array.prototype.forEach.call(k.childNodes, geh);
    })(wurzel);
    return n;
  }
  function stelleZuDom(wurzel, v) {
    var rest = v, res = null;
    (function geh(k) {
      if (res) return;
      if (k.nodeType === 3) { if (rest <= k.nodeValue.length) res = [k, rest]; else rest -= k.nodeValue.length; return; }
      if (k.nodeType !== 1) return;
      var idx = function () { return Array.prototype.indexOf.call(k.parentNode.childNodes, k); };
      if (k.hasAttribute('data-insel') || (k.localName === 'br' && !k.hasAttribute('data-platzhalter'))) { if (rest === 0) res = [k.parentNode, idx()]; else rest -= 1; return; }
      if (k.localName === 'br') return;
      Array.prototype.forEach.call(k.childNodes, geh);
    })(wurzel);
    return res || [wurzel, 0];
  }
  function teileLaeufe(laeufe, v) {
    var links = [], rechts = [], n = 0;
    laeufe.forEach(function (l) {
      var len = textLauf(l) ? l.text.length : 1;
      if (n + len <= v) links.push(l);
      else if (n >= v) rechts.push(l);
      else { links.push(Object.assign({}, l, { text: l.text.slice(0, v - n) })); rechts.push(Object.assign({}, l, { text: l.text.slice(v - n) })); }
      n += len;
    });
    return [links, rechts];
  }
  function neuerAbsatz(t) {
    var info = infos.get(t); if (!info) return false;
    var f = LW.block(info.blockId); if (!f) return false;
    var alt = holeAm(f.block.props, info.zeiger); if (!istText(alt)) return false;
    if (!ENTER_ARTEN[f.block.art] && alt.absaetze.length < 2) return false;
    var sel = window.getSelection(); if (!sel.rangeCount) return false;
    if (!sel.isCollapsed) { document.execCommand('delete'); if (!sel.rangeCount) return false; }
    var r = sel.getRangeAt(0);
    var aEl = r.startContainer.nodeType === 1 ? r.startContainer.closest('bs-a') : (r.startContainer.parentNode && r.startContainer.parentNode.closest('bs-a'));
    if (aEl && !t.contains(aEl)) aEl = null;
    var lese = leseText(t, snaps.get(t), alt);
    var ai = aEl ? lese.quellen.indexOf(aEl) : (lese.quellen.length === 1 ? 0 : -1);
    if (ai < 0) return false;
    var v = versatzIn(aEl || t, r.startContainer, r.startOffset);
    var a = lese.text.absaetze[ai], hh = teileLaeufe(a.laeufe || [], v);
    var neu = Object.assign({}, lese.text);
    neu.absaetze = lese.text.absaetze.slice(0, ai).concat([Object.assign({}, a, { laeufe: hh[0] }), Object.assign({}, a, { laeufe: hh[1] })], lese.text.absaetze.slice(ai + 1));
    wartend = wartend.filter(function (x) { return x !== t; });
    var sid = f.seite.id, bid = info.blockId, zg = info.zeiger;
    var ok = LW.aendern('Absatz teilen', function () { var f2 = LW.block(bid); if (f2) setzeAm(f2.block.props, zg, neu); }, { seiten: [sid], ausSync: true });
    if (ok) setzeMarke(bid, zg, ai + 1, 0);
    return ok;
  }
  function setzeMarke(blockId, zeiger, absatz, versatz) {
    var sEl = document.getElementById('lw-seiten'); if (!sEl) return;
    var t = null;
    Array.prototype.forEach.call(sEl.querySelectorAll('[data-block="' + blockId + '"] [data-lp-edit]'), function (x) { if (x.getAttribute('data-text') === zeiger) t = x; });
    if (!t) return;
    var as = t.querySelectorAll(':scope > bs-a'), a = as[absatz] || t;
    t.focus({ preventScroll: true });
    var p = stelleZuDom(a, versatz), rg = document.createRange();
    rg.setStart(p[0], p[1]); rg.collapse(true);
    var s = window.getSelection(); s.removeAllRanges(); s.addRange(rg);
  }

  /* ---------- Anschluss an den Editor ---------- */
  (function anschluss() {
    var E = LW.editor;
    if (!E) return;
    var syncKern = E.syncAusDom;
    E.syncAusDom = function () { spuelen(); return syncKern.apply(this, arguments); };   // vor jeder Änderung und jedem Speichern erst unsere Texte übernehmen
    var domKern = E.domBefehl;
    E.domBefehl = function (titel, fn) {   // fett, kursiv, Farbe … im Lernpfad-Text: als ein Rückgängig-Schritt, Seite danach neu gezeichnet
      var sel = window.getSelection(), n = sel.rangeCount ? sel.getRangeAt(0).startContainer : null;
      var t = n && (n.nodeType === 1 ? n : n.parentNode) ? (n.nodeType === 1 ? n : n.parentNode).closest('[data-lp-edit]') : null;
      if (!t) return domKern.apply(this, arguments);
      if (LW.gesperrt && LW.gesperrt()) { LW.ui.toast(LW.gesperrt() || 'Nur im Modus «Bearbeiten» möglich.', 'hinweis'); return false; }
      spuelen();
      fn(E.auswahl());
      var info = infos.get(t), ok = sync(t, titel);
      if (info && !ok) setzeMarke(info.blockId, info.zeiger, 0, 0);
      return true;
    };
    E.taste(function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-lp-edit]') : null;
      if (!t) return false;
      var mod = e.metaKey || e.ctrlKey;
      if (mod && !e.altKey && !e.shiftKey && /^[biu]$/i.test(e.key)) { e.preventDefault(); LW.fuehreAus({ b: 'text.fett', i: 'text.kursiv', u: 'text.unterstrichen' }[e.key.toLowerCase()]); return true; }
      if (e.key === 'Enter' && !mod && !e.altKey) {
        e.preventDefault();
        if (e.shiftKey) { document.execCommand('insertLineBreak'); }
        else neuerAbsatz(t);
        return true;
      }
      return true;   // alles andere: der Browser schreibt, der Kern lässt die Finger davon
    });
  })();
  /* gleich beim Öffnen die Bilder holen, damit die erste Zeichnung sie schon hat, wenn es schnell geht */
  LW.an('doc-geladen', function (doc) { if (doc && L.istLernpfadDoc(doc)) karte(doc); });
})();
