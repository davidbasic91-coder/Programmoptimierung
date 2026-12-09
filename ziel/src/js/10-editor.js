/* == 10-editor.js: Seiten zeichnen, direktes Schreiben, DOM <-> Modell, Auswahl, Hinweis «Seite zu voll». Besitzer: Leitung == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el;
  var BLOCKTAGS = /^(P|DIV|H[1-6]|BLOCKQUOTE|PRE|LI)$/;

  /* ---------- Hinweise (Sammelstelle für alle Module) ---------- */
  var hinweisQuellen = {};
  LW.hinweise.melde = function (quelle, liste) { hinweisQuellen[quelle] = liste || []; LW.melde('hinweise'); };
  LW.hinweise.alle = function () {
    var out = [];
    Object.keys(hinweisQuellen).forEach(function (q) { hinweisQuellen[q].forEach(function (h) { out.push(h); }); });
    var d = LW.zustand.doc;
    return out.sort(function (a, b) {
      if (a.art !== b.art) return a.art === 'sperre' ? -1 : 1;
      return (d ? LW.seitenNr(a.seitenId) - LW.seitenNr(b.seitenId) : 0);
    });
  };
  LW.hinweise.leeren = function () { hinweisQuellen = {}; LW.melde('hinweise'); };

  /* ---------- Zeichnen ---------- */
  /* Höchste Listenebene eines Absatzes: mit Nummerierungsdefinition (data-def, 12c-nummerierung.js) so viele Ebenen wie die Definition, höchstens 9;
     sonst wie bisher 0 bis 3 (Wunsch Mitarbeiter 2, Runde 7) */
  function maxEbene(p) {
    var def = p && p.getAttribute && p.getAttribute('data-def'), d = LW.zustand && LW.zustand.doc;
    var nd = def && d && LW.nummerierung ? LW.nummerierung(d, def) : null, n = nd && nd.ebenen ? nd.ebenen.length : 0;   // bereinigte Definition wie im Export (06-modell.js)
    return n ? Math.max(0, Math.min(8, n - 1)) : 3;
  }
  /* Nummerierung mit Definition: Zeichen aus 12c-nummerierung.js (zählt über das ganze Dokument); ohne 12c oder ohne data-def bleibt es beim bisherigen Zeichen */
  function nummerierungNachziehen(wurzel, doc) {
    if (!LW.nummerierungDom || !wurzel) return;
    var hat = wurzel.matches && wurzel.matches('p[data-def]') || (wurzel.querySelector && wurzel.querySelector('p[data-def]'));
    if (!hat) return;
    try { LW.nummerierungDom(wurzel, doc || LW.zustand.doc); } catch (e) { console.error('LW Nummerierung', e); }
  }
  function setzeListenAttr(p, block, eintraege, i, kontext) {
    if (block.liste) {
      p.setAttribute('data-liste', block.liste.art === 'nummer' ? 'nummer' : 'punkt');
      p.setAttribute('data-ebene', String(block.liste.ebene || 0));
      p.setAttribute('data-nr', LW.listenZeichen(eintraege, i));
      if (block.liste.def && LW.nummerierungDom) { p.setAttribute('data-def', block.liste.def); nummerierungNachziehen(p, kontext && kontext.doc); }
    }
  }
  /* Fester Block (Bild, Feld …): nicht beschreibbar, wird beim Tippen unverändert weitergetragen */
  function zeichneFest(block, kontext) {
    var def = LW.blocktypen[block.typ], e = null;
    try { e = def ? def.zeichne(block, kontext || { doc: LW.zustand.doc, bearbeitbar: false }) : null; } catch (err) { console.error('LW Blocktyp ' + block.typ, err); }
    if (!e) e = el('div', { class: 'lw-unbekannt', text: def ? 'Dieser Inhalt lässt sich nicht zeigen.' : 'Inhalt «' + block.typ + '»: Diese Fassung des Werkzeugs kann ihn nicht zeigen. Er bleibt erhalten.' });
    e.classList.add('lw-b', 'lw-fest');
    e.setAttribute('data-block', block.id); e.setAttribute('data-typ', block.typ);
    e.setAttribute('contenteditable', 'false');
    setzeFassung(e, block);
    return e;
  }
  /* A1a (SONST-Q31, IDEE-Q11): Rollen, Namen und Sprache für Vorlesehilfen. Nur Attribute am gezeichneten DOM, nichts Sichtbares.
     Ins Modell kommen sie nicht: Gelesen wird der Inhalt (innerHTML) der Absätze, nicht ihre eigenen Attribute. */
  var SPRACHE_RE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
  E.sprache = function (doc) { var s = doc && doc.sprache; return typeof s === 'string' && SPRACHE_RE.test(s) ? s : 'de-CH'; };   // SEC-81: Wert ist ungeprüft
  function setzeAttr(e, n, w) { if (w == null) { if (e.hasAttribute(n)) e.removeAttribute(n); } else if (e.getAttribute(n) !== w) e.setAttribute(n, w); }
  /* Absatz mit Gliederungsebene (Vorlage, auch geerbt) = Überschrift der Stufe min(Ebene, 6); sonst gewöhnlicher Absatz */
  function rolleAbsatz(p, doc) {
    var v = LW.vorlageWerte && doc ? LW.vorlageWerte(doc, p.getAttribute('data-vorlage')) : null, eb = v && +v.ebene > 0 ? Math.min(6, Math.floor(+v.ebene)) : 0;
    setzeAttr(p, 'role', eb ? 'heading' : null); setzeAttr(p, 'aria-level', eb ? String(eb) : null);
  }
  /* Seite: role=group, Name «Seite 2 von 5» (Präsentation «Folie 2 von 5»), lang aus doc.sprache; beschreibbare Textrahmen: «Text, Seite 2» bzw. «Textrahmen 1, Seite 2» */
  function seiteSemantik(s, seite, doc) {
    var z = LW.seitenZaehlung ? LW.seitenZaehlung(doc, seite.id) : null, wort = doc.art === 'praesentation' ? 'Folie' : 'Seite', nr, name;
    if (z && z.muster) { nr = 'Musterseite ' + z.mnr; name = nr + ' von ' + z.mn; }
    else {
      var i = z && z.nr ? z.nr : doc.seiten.indexOf(seite) + 1;
      nr = wort + ' ' + (i > 0 ? i : 1); name = nr + ' von ' + (z && z.n ? z.n : doc.seiten.length || 1);
    }
    setzeAttr(s, 'role', 'group'); setzeAttr(s, 'aria-label', name); setzeAttr(s, 'lang', E.sprache(doc));
    var tb = s.querySelectorAll(':scope > .lw-rahmen[role="textbox"]');
    Array.prototype.forEach.call(tb, function (r, k) { setzeAttr(r, 'aria-label', (tb.length === 1 ? 'Text' : 'Textrahmen ' + (k + 1)) + ', ' + nr); });
  }
  /* Nach Änderungen: Seitennamen (Zahl und Anzahl ändern sich), Sprache und, auf den geänderten Seiten, Überschriften (Vorlage gewechselt, Enter in einer Überschrift) */
  function semantikNachziehen(b, doc, nurSeiten) {
    var nach = {}; doc.seiten.forEach(function (x) { nach[x.id] = x; });
    Array.prototype.forEach.call(b.querySelectorAll('.lw-seite[data-seite]'), function (sEl) {
      var id = sEl.getAttribute('data-seite'), seite = nach[id];
      if (!seite) return;
      seiteSemantik(sEl, seite, doc);
      if (nurSeiten && nurSeiten.indexOf(id) < 0) return;
      Array.prototype.forEach.call(sEl.querySelectorAll('.lw-rahmen:not(.lw-master) > p.lw-b[data-vorlage]'), function (p) { rolleAbsatz(p, doc); });
    });
  }
  function setzeFassung(e, block) { if (block.fassung === 'lehr' || block.fassung === 'lern') e.setAttribute('data-fassung', block.fassung); }
  function zeichneBlock(block, eintraege, i, kontext) {
    if (block.typ === 'tabelle') return zeichneTabelle(block);
    if (block.typ !== 'absatz' && block.typ) return zeichneFest(block, kontext);
    var p = el('p', { class: 'lw-b', data: { block: block.id, vorlage: block.vorlage || 'standard' } });
    p.innerHTML = LW.saeubern(block.html) || '<br>';
    setzeListenAttr(p, block, eintraege, i, kontext);
    if (block.ausrichtung) p.setAttribute('data-aus', block.ausrichtung);
    if (block.zeilenhoehe) { p.setAttribute('data-zh', String(block.zeilenhoehe)); p.style.lineHeight = String(block.zeilenhoehe); }   // direkter Zeilenabstand dieses Absatzes
    setzeFassung(p, block);
    rolleAbsatz(p, (kontext && kontext.doc) || LW.zustand.doc);   // A1a: Überschrift für Vorlesehilfen
    if (LW.verankerung) LW.verankerung.blockAnwenden(p, block, kontext);   // Runde 7 (13i-anker.js): Platz für verankerte Objekte «über dem Text» und «in der Zeile»
    return p;
  }
  function zeichneTabelle(block) {
    var t = el('table', { class: 'lw-b lw-tabelle', data: { block: block.id, kopfzeilen: String(block.kopfzeilen || 0) } });
    var cg = el('colgroup');
    var sp = block.spalten || [], summe = sp.reduce(function (a, b) { return a + b; }, 0) || 1;
    sp.forEach(function (a) { cg.appendChild(el('col', { style: { width: (a / summe * 100).toFixed(3) + '%' } })); });
    t.appendChild(cg);
    var tb = el('tbody');
    (block.zeilen || []).forEach(function (zeile, r) {
      var tr = el('tr');
      zeile.forEach(function (z) {
        if (!z || z.weg) return;
        var c = el(r < (block.kopfzeilen || 0) ? 'th' : 'td');
        c.innerHTML = LW.saeubern(z.html) || '<br>';
        if (z.cs > 1) c.colSpan = z.cs;
        if (z.rs > 1) c.rowSpan = z.rs;
        tr.appendChild(c);
      });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    setzeFassung(t, block);
    return t;
  }
  function zeichneRahmen(rahmen, bearbeitbar, doc) {
    var kontext = { doc: doc || LW.zustand.doc, bearbeitbar: !!bearbeitbar };
    var r = el('div', {
      class: 'lw-rahmen', data: { rahmen: rahmen.id, rolle: rahmen.rolle || 'frei' },
      style: { left: rahmen.x + 'mm', top: rahmen.y + 'mm', width: rahmen.b + 'mm', height: rahmen.h + 'mm' }
    });
    if (rahmen.fassung === 'lehr' || rahmen.fassung === 'lern') r.setAttribute('data-fassung', rahmen.fassung);
    if (+rahmen.drehung) r.style.transform = 'rotate(' + (+rahmen.drehung) + 'deg)';   // auch Textrahmen
    if (rahmen.link) r.setAttribute('data-link', String(rahmen.link));
    if (rahmen.typ !== 'text') {   // Objekt (Form, freies Bild …): zeichnet der Rahmentyp aus 13-objekte.js
      r.classList.add('lw-objekt'); r.setAttribute('data-typ', rahmen.typ);
      var def = LW.rahmentypen && LW.rahmentypen[rahmen.typ], innen = null;
      try { innen = def ? def.zeichne(rahmen, kontext) : null; } catch (err) { console.error('LW Rahmentyp ' + rahmen.typ, err); }
      if (!innen) innen = el('div', { class: 'lw-unbekannt', text: 'Inhalt «' + rahmen.typ + '»: Diese Fassung des Werkzeugs kann ihn nicht zeigen. Er bleibt erhalten.' });
      r.appendChild(innen);
      if (rahmen.typ === 'bild' || rahmen.stil) E.stilAnwenden(r, rahmen, kontext.doc);   // Runde 6: freie Gestaltung; ohne stil/einpassen bleibt alles wie es war
      return r;
    }
    if (bearbeitbar) { r.setAttribute('contenteditable', 'true'); r.setAttribute('spellcheck', 'false'); r.setAttribute('role', 'textbox'); r.setAttribute('aria-multiline', 'true'); }
    var bloecke = LW.rahmenBloecke(rahmen, kontext.doc);   // K1 (BUG-01): auch bei Kopien eines verketteten Rahmens ohne Feld «bloecke» kein Absturz
    var eintraege = bloecke.map(function (b) { return { liste: b.typ === 'absatz' ? b.liste : null }; });
    bloecke.forEach(function (b, i) { r.appendChild(zeichneBlock(b, eintraege, i, kontext)); });
    setzeLeer(r, rahmen);
    if (rahmen.stil) E.stilAnwenden(r, rahmen, kontext.doc);
    return r;
  }
  /* Runde 6 (VERTRAG.md): rahmen.stil und, bei Bildern, rahmen.einpassen / rahmen.bildlage als CSS am Rahmen-Element.
     E.stilCss(rahmen, doc) -> { cssName: wert } (leer = Wert zurücknehmen); E.stilAnwenden(el, rahmen, doc, voll) setzt sie.
     voll = true setzt auch alle nicht benutzten Eigenschaften zurück (Vorschau im Dialog «Rahmen gestalten»).
     Fehlt stil (und einpassen), wird nichts gesetzt: bestehende Dokumente und Exporte bleiben gleich. Masse x/y/b/h bleiben (box-sizing:border-box). */
  var STIL_KEYS = ['backgroundColor', 'border', 'borderRadius', 'opacity', 'padding', 'boxSizing', 'display', 'flexDirection', 'justifyContent', 'overflow'];
  function stilMm(w) { var n = +w; return (isFinite(n) ? Math.max(0, n) : 0) + 'mm'; }
  function stilVier(v) {
    var a = Array.isArray(v) ? v : [v, v, v, v];
    return [0, 1, 2, 3].map(function (i) { return stilMm(a[i] != null ? a[i] : a[0]); }).join(' ');
  }
  E.stilCss = function (rahmen, doc) {
    var s = rahmen && rahmen.stil, c = {};
    if (!s || typeof s !== 'object') return c;
    doc = doc || LW.zustand.doc;
    var farbe = function (w) { return w ? LW.farbe(doc, w, null) : null; };
    var f = farbe(s.fuellung); if (f) c.backgroundColor = f;
    var k = s.kontur;
    if (k && typeof k === 'object' && farbe(k.farbe) && +k.breite > 0) {
      c.border = ((+k.breite) * 25.4 / 72).toFixed(3) + 'mm ' + (k.art === 'gestrichelt' ? 'dashed' : k.art === 'gepunktet' ? 'dotted' : 'solid') + ' ' + farbe(k.farbe);
      c.boxSizing = 'border-box';
    }
    if (s.radius != null && (Array.isArray(s.radius) ? s.radius.some(function (x) { return +x > 0; }) : +s.radius > 0)) {
      c.borderRadius = stilVier(s.radius);
      if (rahmen.typ !== 'text') c.overflow = 'hidden';   // Bild und Objekt am Rand abschneiden
    }
    if (s.deckkraft != null && isFinite(+s.deckkraft) && +s.deckkraft < 1) c.opacity = String(Math.max(0, +s.deckkraft));
    if (rahmen.typ === 'text') {
      if (s.innen != null && (Array.isArray(s.innen) ? s.innen.some(function (x) { return +x > 0; }) : +s.innen > 0)) { c.padding = stilVier(s.innen); c.boxSizing = 'border-box'; }
      if (s.vertikal === 'mitte' || s.vertikal === 'unten') { c.display = 'flex'; c.flexDirection = 'column'; c.justifyContent = s.vertikal === 'mitte' ? 'center' : 'flex-end'; }
    }
    return c;
  };
  E.stilAnwenden = function (r, rahmen, doc, voll) {
    if (!r || !rahmen) return;
    var c = E.stilCss(rahmen, doc);
    if (voll) STIL_KEYS.forEach(function (k) { r.style[k] = ''; });
    Object.keys(c).forEach(function (k) { r.style[k] = c[k]; });
    if (rahmen.typ === 'bild') {   // Bildlage: 'strecken' (Standard, wie bisher: object-fit fill), 'einpassen' (contain), 'fuellen' (cover + bildlage)
      var img = r.querySelector('.lw-objekt-bild');
      if (img) {
        var m = rahmen.einpassen, bl = rahmen.bildlage || {};
        img.style.objectFit = m === 'einpassen' ? 'contain' : m === 'fuellen' ? 'cover' : '';
        var px = Math.max(0, Math.min(1, isFinite(+bl.x) ? +bl.x : 0.5)), py = Math.max(0, Math.min(1, isFinite(+bl.y) ? +bl.y : 0.5));
        img.style.objectPosition = m === 'fuellen' ? (px * 100).toFixed(1) + '% ' + (py * 100).toFixed(1) + '%' : '';
      }
    }
    if (rahmen.stil) r.setAttribute('data-stil', 'an'); else r.removeAttribute('data-stil');
  };
  function setzeLeer(rEl, rahmen) {
    var kids = Array.prototype.filter.call(rEl.children, function (k) { return !k.classList.contains('lw-umfluss'); });   // K-07: Umfluss-Platzhalter zählen nicht
    var leer = kids.length === 1 && kids[0].tagName === 'P' && kids[0].textContent === '';
    if (leer && rahmen && rahmen.rolle === 'frei' && rahmen.name) leer = false;   /* Runde 6: benannte freie Rahmen (Flächen, Register aus «Frei gestalten») zeigen keinen Schreib-Hinweis, auch nicht über den Rahmen-Ersatz in 40-seite.css */
    function setze(e, n, w) { if (e.getAttribute(n) !== w) e.setAttribute(n, w); }   // nur schreiben, wenn anders: sonst rechnet der Browser die Seite bei jedem Tastendruck neu
    function weg(e, n) { if (e.hasAttribute(n)) e.removeAttribute(n); }
    setze(rEl, 'data-leer', leer ? 'true' : 'false');
    var rolle = rahmen ? rahmen.rolle : rEl.getAttribute('data-rolle');
    var hinweis = rolle === 'titel' ? 'Titel eingeben' : rolle === 'inhalt' ? 'Text eingeben' : rolle === 'zusatz' ? 'Zusatzzeile eingeben' : 'Hier schreiben';  // zusatz: Runde 3, Vorlage je Layout
    setze(rEl, 'data-platzhalter', hinweis);
    /* Runde 4: Den Hinweis malt der leere Absatz selbst (::before am Absatz), nicht der Rahmen. So erbt er Schriftgrösse, Schrift, Farbe und Ausrichtung
       des Feldes, das er vertritt (helle wie dunkle Folien); die Deckkraft senkt ihn nur ab (40-seite.css). Nur Bildschirm, nie im Modell oder in Exporten. */
    kids.forEach(function (k, i) {
      if (k.tagName !== 'P') return;
      if (leer && i === 0) { setze(k, 'data-leer', 'true'); setze(k, 'data-platzhalter', hinweis); }
      else { weg(k, 'data-leer'); weg(k, 'data-platzhalter'); }
    });
  }
  E.rendereSeite = function (seite, opt) {
    opt = opt || {};
    var doc = opt.doc || LW.zustand.doc;
    var s = el('div', { class: 'lw-seite', data: { seite: seite.id, art: doc.art }, style: { width: doc.format.b + 'mm', height: doc.format.h + 'mm' } });
    if (seite.fassung === 'lehr' || seite.fassung === 'lern') s.setAttribute('data-fassung', seite.fassung);
    if (doc.art === 'praesentation' && seite.layout) s.setAttribute('data-layout', String(seite.layout));   // Runde 3: Titel-/Textfarbe je Layout (06-modell.js, stilCss)
    /* Hintergrund und Master-Elemente (hinter dem Inhalt), dann die Rahmen der Seite */
    var hg = LW.hintergrund(doc, seite); if (hg && hg !== '#FFFFFF') s.style.backgroundColor = hg;   // Runde 3: Hintergrund je Layout (doc.stil.folie.layouts)
    if (doc.master && !seite.ohneMaster) (doc.master.elemente || []).forEach(function (r) {
      var m = zeichneRahmen(r, false, doc); m.classList.add('lw-master'); m.removeAttribute('data-rahmen'); m.setAttribute('data-master', r.id); m.setAttribute('aria-hidden', 'true'); s.appendChild(m);
    });
    /* Runde 3: feste Elemente des Layouts (doc.stil.folie.layouts[layout].elemente), über dem Master, hinter dem Inhalt */
    LW.layoutElemente(doc, seite).forEach(function (r) {
      var m = zeichneRahmen(r, false, doc); m.classList.add('lw-master'); m.removeAttribute('data-rahmen'); m.setAttribute('data-master', r.id); m.setAttribute('data-layout-element', 'true'); m.setAttribute('aria-hidden', 'true'); s.appendChild(m);
    });
    /* K-08a: Zeichenfolge nach Ebene, dann nach Stapelfolge (ohne doc.ebenen: seite.rahmen wie bisher); ausgeblendet/gesperrt markiert 13f-ebenen.js */
    (LW.ebenen ? LW.ebenen.zeichenfolge(doc, seite) : seite.rahmen).forEach(function (r) { var rEl = zeichneRahmen(r, !!opt.bearbeitbar, doc); if (LW.ebenen) LW.ebenen.markiere(rEl, r, doc); s.appendChild(rEl); if (LW.umfluss && r.typ === 'text') LW.umfluss.setze(rEl, r, seite, doc); });   // K-07a: Umfluss-Platzhalter
    E.nummernSetzen(s, doc);
    seiteSemantik(s, seite, doc);   // A1a
    if (!opt.ohneSchmuck && LW.objekte) { try { LW.objekte.schmuecke(s, seite, { doc: doc }); } catch (e) { console.error('LW Objekte', e); } }
    /* Kopf- und Fusszeile, Fussnoten, Verweise, Verzeichnisse (07-dossier.js) */
    if (!opt.ohneSchmuck) { try { LW.dossier.schmuecke(s, seite, { doc: doc }); } catch (e) { console.error('LW Dossier', e); } }
    /* Lernpfad-Dossier (docs/LERNPFAD-SPEZ.md): Seitenklassen, Register und Fussleiste (59-lernpfad.js) */
    if (doc.lernpfad && seite.lp && LW.lernpfad) { try { LW.lernpfad.schmueckeSeite(s, seite, doc, opt); } catch (e) { console.error('LW Lernpfad', e); } }
    return s;
  };
  /* Runde 3: Überschriften-Nummern (vorlage.nummer) als data-unr an die gezeichneten Absätze; CSS zeigt sie davor (06-modell.js).
     Ohne nummer in keiner Vorlage passiert nichts. Auch nach jeder Änderung, weil Nummern über Seiten hinweg zählen. */
  /* nurSeiten (optional, nur für den ganzen Behälter): Kennungen der geänderten Seiten. Haben sich die Nummern sonst nicht geändert, werden nur diese Seiten durchgesehen. */
  var unrDa = false;        // steht (vielleicht) irgendwo ein data-unr im DOM?
  var nummernSig = null;    // Nummern, zu denen der ganze Behälter zuletzt nachgeführt wurde
  E.nummernSetzen = function (behaelter, doc, nurSeiten) {
    doc = doc || LW.zustand.doc;
    var ganz = !!behaelter && behaelter === seitenBehaelter();
    if (!behaelter || !doc || !LW.hatNummern(doc)) {
      if (ganz) nummernSig = null;
      if (ganz && !unrDa) return;   // es gab nie Nummern: nichts zu entfernen
      if (behaelter && behaelter.querySelectorAll) Array.prototype.forEach.call(behaelter.querySelectorAll('[data-unr]'), function (p) { p.removeAttribute('data-unr'); });
      if (ganz) unrDa = false;
      return;
    }
    unrDa = true;
    var nr = LW.ueberschriftNummern(doc), sig = ganz ? JSON.stringify(nr) : null, teile = [behaelter];
    if (ganz && Array.isArray(nurSeiten) && sig === nummernSig) {
      teile = [];
      nurSeiten.forEach(function (id) { var sEl = E.seiteEl(id); if (sEl) teile.push(sEl); });
    }
    if (ganz) nummernSig = sig;
    teile.forEach(function (teil) {
      Array.prototype.forEach.call(teil.querySelectorAll('p.lw-b[data-block]'), function (p) {
        if (p.closest('.lw-master')) return;
        var n = nr[p.getAttribute('data-block')];
        if (n) { if (p.getAttribute('data-unr') !== n) p.setAttribute('data-unr', n); } else if (p.hasAttribute('data-unr')) p.removeAttribute('data-unr');
      });
    });
  };
  LW.an('doc-geaendert', function (d) {
    var b = seitenBehaelter(); if (!b || !LW.zustand.doc) return;
    var nur = d && !d.kopf && Array.isArray(d.seitenIds) && gezeigt === LW.zustand.doc ? d.seitenIds : null;   // gefilterte Sicht (Lernende): immer alles
    E.nummernSetzen(b, E.gezeigtesDoc(), nur);
    semantikNachziehen(b, E.gezeigtesDoc(), nur);   // A1a
  });
  /* Im Modus «Lernende» zeigt der Editor die Lernendenfassung (nichts ist dort beschreibbar). */
  var gezeigt = null;
  function sichtDoc() {
    var d = LW.zustand.doc;
    if (d && LW.zustand.modus === 'lernende' && LW.fassung.hat(d)) return LW.fassung.filtere(d, 'lern');
    return d;
  }
  E.gezeigtesDoc = function () { return gezeigt || LW.zustand.doc; };
  function seitenBehaelter() { return document.getElementById('lw-seiten'); }
  function bearbeitbar() { return !!LW.zustand.doc && !LW.gesperrt(); }
  E.zeichneBlock = function (b, eintraege, i, kontext) { return zeichneBlock(b, eintraege, i, kontext); };   // K-02b: 10d-fluss.js misst damit
  E.zeichneSeiteNeu = function (id) { zeichneSeiteNeu(id); };
  E.seiteEl = function (id) { var b = seitenBehaelter(); return b ? b.querySelector('.lw-seite[data-seite="' + CSS.escape(String(id)) + '"]') : null; };

  function setzeVorlagenCss() {
    var st = document.getElementById('lw-vorlagen');
    if (!st) { st = el('style', { id: 'lw-vorlagen' }); document.head.appendChild(st); }
    var css = LW.zustand.doc ? LW.vorlagenCss(LW.zustand.doc) : '';
    if (st.textContent !== css) st.textContent = css;   // gleicher Text: nicht neu setzen (sonst rechnet der Browser alle Stile neu)
    var lp = document.getElementById('lw-lp-css');   // Gestaltung eines Lernpfad-Dossiers, eingegrenzt auf .lw-lp (59-lernpfad.js)
    if (!lp) { lp = el('style', { id: 'lw-lp-css' }); document.head.appendChild(lp); }
    var lpCss = ''; try { lpCss = LW.zustand.doc && LW.zustand.doc.lernpfad && LW.lernpfad ? LW.lernpfad.css(LW.zustand.doc) : ''; } catch (e) { console.error('LW Lernpfad CSS', e); }
    if (lp.textContent !== lpCss) lp.textContent = lpCss;
  }
  E.zeichne = function () {
    var b = seitenBehaelter(); if (!b) return;
    b.textContent = '';
    E.auswahlVergessen();   // P1: Blöcke neu, gemerkte Auswahl gilt nicht mehr
    nummernSig = null; schmuckSig = null; ueberlaufMerk = {};   // alles wird neu gezeichnet: Gemerktes gilt nicht mehr
    var doc = LW.zustand.doc;
    setzeVorlagenCss();
    if (!doc) return;
    gezeigt = sichtDoc();
    b.setAttribute('data-sicht', gezeigt !== doc ? 'lern' : 'alle');
    gezeigt.seiten.forEach(function (s) { b.appendChild(E.rendereSeite(s, { doc: gezeigt, bearbeitbar: bearbeitbar() })); });
    b.style.zoom = LW.zustand.zoom; b.style.setProperty('--gz', String(1 / (LW.zustand.zoom || 1)));
    if (!LW.seite(LW.zustand.seitenId)) LW.zustand.seitenId = doc.seiten.length ? doc.seiten[0].id : null;
    /* Jede Seite wurde eben samt Schmuck gezeichnet (rendereSeite): Stand merken, sonst schmückt und misst die erste Änderung danach noch einmal alle Seiten */
    schmuckSig = gezeigt === doc ? schmuckStand(doc) : null;
    pruefeUeberlauf();
  };
  function zeichneSeiteNeu(id) {
    if (gezeigt && gezeigt !== LW.zustand.doc) { E.zeichne(); return; }   // gefilterte Sicht: ganz neu
    var alt = E.seiteEl(id), s = LW.seite(id);
    E.auswahlVergessen();   // P1: Blöcke dieser Seite neu
    if (!s) { if (alt) alt.remove(); return; }
    var neu = E.rendereSeite(s, { bearbeitbar: bearbeitbar() });
    if (alt) alt.replaceWith(neu); else E.zeichne();
  }

  /* ---------- Auswahl merken und wiederherstellen (über Block-ID und Textposition) ---------- */
  function blockElVon(knoten) {
    var k = knoten && knoten.nodeType === 3 ? knoten.parentNode : knoten;
    return k && k.closest ? k.closest('.lw-rahmen > .lw-b, .lw-rahmen > p, .lw-rahmen > table, .lw-rahmen > .lw-fest') : null;
  }
  function rahmenElVon(knoten) {
    var k = knoten && knoten.nodeType === 3 ? knoten.parentNode : knoten;
    return k && k.closest ? k.closest('.lw-rahmen') : null;
  }
  function ortVon(knoten, versatz) {
    var bEl = blockElVon(knoten);
    if (!bEl) return null;
    var behaelter = bEl, zelle = null;
    if (bEl.tagName === 'TABLE') {
      var c = (knoten.nodeType === 3 ? knoten.parentNode : knoten).closest('td,th');
      if (!c) return { block: bEl.getAttribute('data-block'), zelle: null, pos: 0 };
      zelle = [c.parentNode.rowIndex, c.cellIndex]; behaelter = c;
    }
    var r = document.createRange();
    r.selectNodeContents(behaelter);
    try { r.setEnd(knoten, versatz); } catch (e) { return null; }
    return { block: bEl.getAttribute('data-block'), zelle: zelle, pos: r.toString().length };
  }
  function punktAus(ort) {
    if (!ort) return null;
    var b = seitenBehaelter().querySelector('[data-block="' + CSS.escape(String(ort.block)) + '"]');
    if (!b) return null;
    var behaelter = b;
    if (ort.zelle && b.tagName === 'TABLE') {
      var tr = b.rows[ort.zelle[0]]; behaelter = tr && tr.cells[ort.zelle[1]] ? tr.cells[ort.zelle[1]] : b;
    }
    var w = document.createTreeWalker(behaelter, NodeFilter.SHOW_TEXT, null), rest = ort.pos, n, letzter = null;
    while ((n = w.nextNode())) {
      if (rest <= n.nodeValue.length) return [n, rest];
      rest -= n.nodeValue.length; letzter = n;
    }
    if (letzter) return [letzter, letzter.nodeValue.length];
    return [behaelter, 0];
  }
  E.merkeAuswahl = function () {
    var sel = window.getSelection();
    if (!sel.rangeCount) return null;
    var r = sel.getRangeAt(0);
    if (!rahmenElVon(r.startContainer)) return null;
    var a = ortVon(r.startContainer, r.startOffset), b = r.collapsed ? a : ortVon(r.endContainer, r.endOffset);
    return a && b ? { a: a, b: b } : null;
  };
  E.setzeAuswahl = function (m) {
    if (!m) return false;
    var a = punktAus(m.a), b = punktAus(m.b);
    if (!a || !b) return false;
    var r = document.createRange();
    try { r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); } catch (e) { return false; }
    var rEl = rahmenElVon(a[0]);
    if (rEl && rEl.isContentEditable && document.activeElement !== rEl) rEl.focus({ preventScroll: true });
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    return true;
  };
  /* M-06: Setzt man die Schreibmarke in ein Feld des Bands (z. B. Schriftgrösse in Punkt), nimmt der Browser die Markierung aus dem Text.
     Darum merkt sich der Editor die letzte Markierung im Text. Liegt die echte Auswahl ausserhalb des Texts, gilt die gemerkte weiter (E.auswahl),
     und E.stelleAuswahlWieder setzt sie vor dem Ausführen eines Befehls wieder ein. Ein Mausklick ausserhalb des Bands und ein neues Dokument vergessen sie. */
  var bandMerk = null;
  document.addEventListener('selectionchange', function () {
    var m = E.merkeAuswahl();
    if (m) bandMerk = m;   // sonst bleibt sie stehen: Der Browser verschiebt die Auswahl schon beim Klick ins Feld, bevor der Fokus dort ist
  });
  document.addEventListener('mousedown', function (e) { if (!(e.target && e.target.closest && e.target.closest('#lw-band'))) bandMerk = null; }, true);
  LW.an('doc-geladen', function () { bandMerk = null; });
  E.stelleAuswahlWieder = function () {
    var s0 = window.getSelection();
    if (!bandMerk || (s0.rangeCount && rahmenElVon(s0.getRangeAt(0).startContainer))) return false;
    var m = bandMerk, ok = E.setzeAuswahl(m);
    bandMerk = m;
    return ok;
  };
  /* Auswahl für Module.
     P1 (PERF-21): Das Band fragt E.auswahl() bei jedem Auffrischen für jeden Befehl ab (gemessen: 166 Aufrufe je Tastendruck). Darum wird
     das Ergebnis je Auswahl einmal berechnet und gemerkt. Es gilt, solange dieselben Grenzpunkte gewählt sind (Knoten und Versatz von Anfang
     und Ende: Jede Auswahländerung ändert sie, darum braucht es dafür keinen eigenen selectionchange-Hörer, der beim Tippen ein zweites Mal
     rechnen liesse), der Rahmen noch im Dokument steht und der Stand (auswahlStand) gleich ist. Der Stand wechselt bei Eingabe, doc-geladen,
     doc-geaendert (ausser dem reinen Übernehmen des Getippten, das das DOM nicht ändert), Neuzeichnen einer Seite und wenn der Textfluss
     Fortsetzungen zeichnet (E.auswahlVergessen).
     Zurück kommt jedes Mal ein neues Objekt mit der echten Range der Auswahl (wie bisher), nur die abgeleiteten Werte stammen aus dem Merker.
     E.auswahlBerechnungen zählt die echten Berechnungen (für Prüfungen). Rückweg: LW.editor.auswahlMerken = false. */
  var auswahlStand = 0, auswahlMerk = null;
  E.auswahlBerechnungen = 0;
  E.auswahlMerken = true;
  E.auswahlVergessen = function () { auswahlStand++; auswahlMerk = null; };
  LW.an('doc-geladen', E.auswahlVergessen);
  LW.an('doc-geaendert', function (d) { if (!(d && d.ohneRendern && d.tippen)) E.auswahlVergessen(); });
  /* Kind des Rahmens, in dem der Grenzpunkt (knoten, versatz) liegt oder das gleich danach beginnt */
  function kindImRahmen(rEl, knoten, versatz) {
    if (knoten === rEl) return rEl.childNodes[versatz] || null;
    var k = knoten;
    while (k && k.parentNode !== rEl) k = k.parentNode;
    return k || null;
  }
  E.auswahl = function () {
    var sel = window.getSelection(), leer = { seitenId: LW.zustand.seitenId, rahmenId: null, blockIds: [], range: null, text: '', inTabelle: null };
    var r = sel.rangeCount ? sel.getRangeAt(0) : null, ausMerk = false;
    if (bandMerk && !(r && rahmenElVon(r.startContainer))) {   // M-06: Auswahl ausserhalb des Texts (Feld im Band): die gemerkte Markierung gilt weiter
      var pa = punktAus(bandMerk.a), pb = punktAus(bandMerk.b), rm = pa && pb ? document.createRange() : null;
      try { if (rm) { rm.setStart(pa[0], pa[1]); rm.setEnd(pb[0], pb[1]); r = rm; ausMerk = true; } } catch (e) { /* Markierung nicht mehr im Text */ }
    }
    if (!r) return leer;
    var m = auswahlMerk;
    if (E.auswahlMerken && m && m.stand === auswahlStand && m.band === (ausMerk ? bandMerk : null) && m.seite === LW.zustand.seitenId &&
        m.sc === r.startContainer && m.so === r.startOffset && m.ec === r.endContainer && m.eo === r.endOffset &&
        (!m.rEl || (m.rEl.isConnected && m.rEl.contains(r.startContainer)))) {
      if (!m.rEl) return leer;
      return { seitenId: m.seitenId, rahmenId: m.rahmenId, blockIds: m.blockIds.slice(), range: r, text: m.text, inTabelle: m.inTabelle, rahmenEl: m.rEl };
    }
    E.auswahlBerechnungen++;
    auswahlMerk = { stand: auswahlStand, band: ausMerk ? bandMerk : null, seite: LW.zustand.seitenId, sc: r.startContainer, so: r.startOffset, ec: r.endContainer, eo: r.endOffset, rEl: null };
    var rEl = rahmenElVon(r.startContainer);
    if (!rEl || !seitenBehaelter() || !seitenBehaelter().contains(rEl)) return leer;
    var ids = [];
    /* Nur die Kinder ab dem Anfang der Range prüfen (bisher alle Kinder des Rahmens mit intersectsNode; im 50-Seiten-Fluss der grösste Teil
       der Tippzeit). Die Kinder, die eine Range schneidet, liegen lückenlos hintereinander und beginnen beim Kind mit dem Anfangspunkt
       (schneidet es die Range nicht, ist sie leer an einer Grenze zwischen zwei Kindern und schneidet keines). Das erste Kind, das sie nicht
       schneidet, beendet die Suche. Prüfung und Regel je Kind wie bisher. */
    for (var c = kindImRahmen(rEl, r.startContainer, r.startOffset); c && r.intersectsNode(c); c = c.nextSibling) {
      if (c.nodeType !== 1 || !c.hasAttribute('data-block')) continue;
      if (!r.collapsed && ids.length) {   // Markierung endet genau am Anfang dieses Blocks (z. B. Dreifachklick): Er gehört nicht dazu
        var rc = document.createRange(); rc.selectNodeContents(c);
        if (r.compareBoundaryPoints(Range.START_TO_END, rc) <= 0) continue;
      }
      ids.push(c.getAttribute('data-block'));
    }
    if (r.collapsed) { var b0 = blockElVon(r.startContainer); ids = b0 ? [b0.getAttribute('data-block')] : ids; }
    var inTab = null, bEl = blockElVon(r.startContainer);
    if (bEl && bEl.tagName === 'TABLE') {
      var zc = (r.startContainer.nodeType === 3 ? r.startContainer.parentNode : r.startContainer).closest('td,th');
      if (zc) inTab = { blockId: bEl.getAttribute('data-block'), zeile: zc.parentNode.rowIndex, spalte: zc.cellIndex, zelle: zc };
    }
    var aus = { seitenId: rEl.parentNode.getAttribute('data-seite'), rahmenId: rEl.getAttribute('data-rahmen'), blockIds: ids, range: r, text: r.collapsed ? '' : r.toString(), inTabelle: inTab, rahmenEl: rEl };
    auswahlMerk.rEl = rEl; auswahlMerk.seitenId = aus.seitenId; auswahlMerk.rahmenId = aus.rahmenId; auswahlMerk.blockIds = ids.slice(); auswahlMerk.text = aus.text; auswahlMerk.inTabelle = inTab;
    return aus;
  };

  /* ---------- DOM -> Modell ---------- */
  var schmutzig = {};        // seitenId -> true
  var tippTimer = null, komponiert = false;
  function alsAbsatz(elm) {
    if (elm.tagName === 'P') return elm;
    var p = document.createElement('p');
    Array.prototype.forEach.call(elm.attributes, function (a) { if (/^data-/.test(a.name)) p.setAttribute(a.name, a.value); });
    while (elm.firstChild) p.appendChild(elm.firstChild);
    elm.replaceWith(p);
    return p;
  }
  function ordneRahmen(rEl) {
    // lose Textstücke und fremde Blockelemente in Absätze fassen, Listen flach machen
    var lauf = null;
    Array.prototype.slice.call(rEl.childNodes).forEach(function (k) {
      if (k.nodeType === 1 && k.classList.contains('lw-umfluss')) { lauf = null; return; }   // K-07: Platzhalter bleiben, wie sie sind
      if (k.nodeType === 1 && (BLOCKTAGS.test(k.tagName) || k.tagName === 'TABLE' || k.tagName === 'UL' || k.tagName === 'OL' || k.classList.contains('lw-fest'))) { lauf = null; return; }
      if (k.nodeType === 3 && !k.nodeValue.trim() && !lauf) { k.remove(); return; }
      if (k.nodeType !== 1 && k.nodeType !== 3) { k.remove(); return; }
      if (!lauf) { lauf = document.createElement('p'); rEl.insertBefore(lauf, k); }
      lauf.appendChild(k);
    });
    Array.prototype.slice.call(rEl.children).forEach(function (k) {
      if (k.classList.contains('lw-umfluss')) return;
      if (k.tagName === 'UL' || k.tagName === 'OL') {
        var art = k.tagName === 'OL' ? 'nummer' : 'punkt';
        Array.prototype.slice.call(k.querySelectorAll('li')).forEach(function (li) {
          var p = document.createElement('p');
          p.setAttribute('data-liste', art); p.setAttribute('data-ebene', '0');
          Array.prototype.slice.call(li.childNodes).forEach(function (c) { if (!(c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName))) p.appendChild(c); });
          rEl.insertBefore(p, k);
        });
        k.remove();
      } else if (k.tagName !== 'P' && k.tagName !== 'TABLE' && !k.classList.contains('lw-fest')) alsAbsatz(k);
    });
  }
  function leseTabelle(t, alt) {
    var zeilen = [], belegt = [], breite = 0;
    Array.prototype.forEach.call(t.rows, function (tr, r) {
      zeilen[r] = zeilen[r] || []; belegt[r] = belegt[r] || [];
      var c = 0;
      Array.prototype.forEach.call(tr.cells, function (zelle) {
        while (belegt[r][c]) { zeilen[r][c] = { weg: true }; c++; }
        var cs = zelle.colSpan || 1, rs = zelle.rowSpan || 1;
        var basis = alt && alt.zeilen && alt.zeilen[r] && alt.zeilen[r][c] && !alt.zeilen[r][c].weg ? alt.zeilen[r][c] : {};
        var z = {}; Object.keys(basis).forEach(function (k) { z[k] = basis[k]; });
        z.html = LW.saeubern(zelle.innerHTML); z.cs = cs; z.rs = rs;
        zeilen[r][c] = z;
        for (var k = 1; k < cs; k++) zeilen[r][c + k] = { weg: true };   // U2d: von links verbundene Zellen derselben Zeile (vorher Lücke, dann leere Zelle)
        for (var dr = 0; dr < rs; dr++) for (var dc = 0; dc < cs; dc++) {
          if (!dr && !dc) continue;
          belegt[r + dr] = belegt[r + dr] || []; belegt[r + dr][c + dc] = true;
        }
        c += cs;
      });
      while (belegt[r][c]) { zeilen[r][c] = { weg: true }; c++; }
      breite = Math.max(breite, c);
    });
    zeilen.forEach(function (z) { while (z.length < breite) z.push({ html: '', cs: 1, rs: 1 }); });
    var b = {}; Object.keys(alt || {}).forEach(function (k) { b[k] = alt[k]; });
    b.typ = 'tabelle';
    b.kopfzeilen = Math.min(parseInt(t.getAttribute('data-kopfzeilen'), 10) || 0, zeilen.length);
    b.zeilen = zeilen;
    var sp = (alt && alt.spalten) || [];
    if (sp.length !== breite) { sp = []; for (var i = 0; i < breite; i++) sp.push(1); }
    b.spalten = sp;
    return b;
  }
  function leseRahmen(rEl, rahmen) {
    /* K-04b: Fortsetzung eines geteilten Absatzes (10d-fluss.js) gehört dem vorigen Rahmen; zeigt der Rahmen nur sie, gibt es nichts zu lesen */
    if (rEl.querySelector(':scope > .lw-fortsetzung') && !Array.prototype.some.call(rEl.children, function (k) { return !k.classList.contains('lw-fortsetzung') && !k.classList.contains('lw-umfluss'); })) return;
    ordneRahmen(rEl);
    var alt = {}, gesehen = {}, neu = [], std = LW.rahmenVorlage(rahmen);
    rahmen.bloecke.forEach(function (b) { alt[b.id] = b; });
    Array.prototype.slice.call(rEl.children).forEach(function (k) {
      if (k.classList.contains('lw-fortsetzung') || k.classList.contains('lw-umfluss')) return;   // K-04b, K-07: steht im Modell beim vorigen Rahmen
      var id = k.getAttribute('data-block'), quelle = id ? alt[id] : null, b;
      if (k.classList.contains('lw-fest')) {   // fester Block: unverändert weitertragen; ohne Vorbild im Modell (z. B. fremd eingefügt) entfernen
        if (!quelle) { k.remove(); return; }
        if (gesehen[id]) { b = JSON.parse(JSON.stringify(quelle)); b.id = LW.neueId('b'); k.setAttribute('data-block', b.id); neu.push(b); gesehen[b.id] = true; return; }
        gesehen[id] = true; neu.push(quelle); return;
      }
      if (quelle && !LW.istTextblock(quelle)) quelle = null;
      if (!id || gesehen[id]) {            // neu getippt oder vom Browser verdoppelt (Enter)
        b = quelle ? JSON.parse(JSON.stringify(quelle)) : {};
        delete b.abschnitt;   // K-13: die Abschnittsmarke bleibt beim ersten Teil, der neue Absatz beginnt keinen Abschnitt
        if (b.umbruch && b.umbruch.seiteVorher) { b.umbruch = Object.assign({}, b.umbruch); delete b.umbruch.seiteVorher; if (!Object.keys(b.umbruch).length) delete b.umbruch; }   // «Seitenumbruch davor» bleibt ebenso beim ersten Teil (Word)
        if (b.liste) delete b.liste.neu;   // Nummerierung «Neu beginnen» bleibt ebenso beim ersten Teil (Wunsch Mitarbeiter 2)
        id = LW.neueId('b'); k.setAttribute('data-block', id);
      } else { b = {}; if (quelle) Object.keys(quelle).forEach(function (f) { b[f] = quelle[f]; }); }
      gesehen[id] = true; b.id = id;
      if (k.tagName === 'TABLE') {
        b = leseTabelle(k, b); b.id = id;
        var fat = k.getAttribute('data-fassung');
        if (fat === 'lehr' || fat === 'lern') b.fassung = fat; else delete b.fassung;
        if (!k.classList.contains('lw-tabelle')) k.className = 'lw-b lw-tabelle';
      } else {
        if (b.typ === 'tabelle') b = { id: id };
        b.typ = 'absatz';
        if (!k.getAttribute('data-vorlage')) k.setAttribute('data-vorlage', std);
        b.vorlage = k.getAttribute('data-vorlage');
        b.html = LW.saeubern(k.innerHTML);
        var art = k.getAttribute('data-liste');
        if (art === 'punkt' || art === 'nummer') {
          var l = {}; if (b.liste) Object.keys(b.liste).forEach(function (f) { l[f] = b.liste[f]; });
          l.art = art; l.ebene = Math.max(0, Math.min(maxEbene(k), parseInt(k.getAttribute('data-ebene'), 10) || 0));
          b.liste = l;
        } else b.liste = null;
        b.ausrichtung = k.getAttribute('data-aus') || null;
        var zh = parseFloat(k.getAttribute('data-zh'));
        if (zh >= 1 && zh <= 2.5) b.zeilenhoehe = Math.round(zh * 100) / 100; else delete b.zeilenhoehe;
        var fa = k.getAttribute('data-fassung');
        if (fa === 'lehr' || fa === 'lern') b.fassung = fa; else delete b.fassung;
        if (!k.classList.contains('lw-b')) k.classList.add('lw-b');
        if (!k.firstChild) k.appendChild(document.createElement('br'));
      }
      neu.push(b);
    });
    // nach einem festen Block am Schluss braucht es eine Zeile zum Weiterschreiben (nicht in freien Rahmen, die nur das Bild fassen)
    if (!neu.length || (!LW.istTextblock(neu[neu.length - 1]) && rahmen.rolle !== 'frei')) {
      var nb = LW.neuerBlock(std);
      neu.push(nb);
      rEl.appendChild(zeichneBlock(nb, [{ liste: null }], 0));
    }
    rahmen.bloecke = neu;
    nummeriereDom(rEl);
    setzeLeer(rEl, rahmen);
  }
  function nummeriereDom(rEl) {
    var kinder = Array.prototype.slice.call(rEl.children);
    var eintraege = kinder.map(function (k) {
      var a = k.tagName === 'P' ? k.getAttribute('data-liste') : null;
      return { liste: a ? { art: a, ebene: parseInt(k.getAttribute('data-ebene'), 10) || 0 } : null };
    });
    kinder.forEach(function (k, i) {
      if (eintraege[i].liste) k.setAttribute('data-nr', LW.listenZeichen(eintraege, i));
      else if (k.hasAttribute('data-nr')) k.removeAttribute('data-nr');
    });
    nummerierungNachziehen(rEl);
  }
  function unsauber(sEl) { return !!sEl.querySelector('.lw-rahmen p [style]:not([data-fmt]), .lw-rahmen td [style]:not([data-fmt]), .lw-rahmen th [style]:not([data-fmt]), .lw-rahmen font, .lw-rahmen p div, .lw-rahmen p p'); }
  /* Übernimmt, was im DOM getippt wurde, ins Modell. titel gesetzt = eigener Rückgängig-Schritt (kein Tippen).
     opt.schritt: eigener Schritt mit diesem Titel (z. B. «Absatz» bei Enter), aber ohne die Seite neu zu zeichnen wie beim Tippen. */
  /* TITEL-ANFANG (A17) Name eines Tipp-Schritts im Verlauf: «Tippen: ‹Das ist ein…›». Die ersten 3 Wörter, mit «…» höchstens 24 Zeichen. Reine Funktion. */
  E._tippTitel = function (text) {
    var w = String(text == null ? '' : text).replace(/\s+/g, ' ').replace(/^ | $/g, '').split(' ');
    if (!w[0]) return 'Tippen';
    var s = w.slice(0, 3).join(' '), mehr = w.length > 3;
    if (s.length + (mehr ? 1 : 0) > 24) { s = s.slice(0, 23).replace(/ $/, ''); mehr = true; }
    return 'Tippen: ‹' + s + (mehr ? '…' : '') + '›';
  };
  /* TITEL-ENDE */
  /* Text des Absatzes an der Schreibmarke (für den Titel des Tipp-Schritts); leer, wenn keine Schreibmarke im Text steht */
  function tippText() {
    try {
      var sel = window.getSelection(), b = sel && sel.rangeCount ? blockElVon(sel.anchorNode) : null;
      return b ? b.textContent : '';
    } catch (e) { return ''; }
  }
  E.syncAusDom = function (titel, opt) {
    var eigen = opt && opt.schritt;
    if (tippTimer) { clearTimeout(tippTimer); tippTimer = null; }
    var ids = Object.keys(schmutzig);
    if (!ids.length || !LW.zustand.doc) return false;
    if (!titel && !eigen && absatzOffen) eigen = 'Absatz';   // ein Enter wartet noch auf seinen Schritt: dieser ist es
    if (eigen === 'Absatz' || titel) { absatzNr++; absatzOffen = false; }   // ein Schritt mit eigenem Titel nimmt ein wartendes Enter mit
    schmutzig = {};
    var neuZeichnen = [];
    var ok = LW.aendern(titel || eigen || E._tippTitel(tippText()), function () {
      ids.forEach(function (id) {
        var s = LW.seite(id), sEl = E.seiteEl(id);
        if (!s || !sEl) return;
        s.rahmen.forEach(function (r) {
          if (r.typ !== 'text') return;
          var rEl = sEl.querySelector('.lw-rahmen[data-rahmen="' + CSS.escape(String(r.id)) + '"]');
          if (rEl) leseRahmen(rEl, r);
        });
        if (titel || unsauber(sEl)) neuZeichnen.push(id);
      });
    }, { seiten: ids, ausSync: true, ohneRendern: true, tippen: !titel && !eigen, auchGesperrt: true, anhaengen: !!(opt && opt.anhaengen) });
    if (neuZeichnen.length) {
      var m = E.merkeAuswahl();
      neuZeichnen.forEach(zeichneSeiteNeu);
      E.setzeAuswahl(m);
    }
    planeUeberlauf(ids);
    LW.melde('text-gelesen', { seitenIds: ids });   // K-02b: 10d-fluss.js verteilt verkettete Rahmen dieser Seiten neu
    return ok;
  };
  E.markiereSchmutzig = function (seitenId) { if (seitenId) schmutzig[seitenId] = true; };
  /* Für Werkzeuge, die direkt im DOM arbeiten (fett, Marker …): ein sauberer Rückgängig-Schritt. */
  E.domBefehl = function (titel, fn) {
    var a = E.auswahl();
    if (!a.rahmenId) { LW.ui.toast('Setze zuerst die Schreibmarke in einen Text.', 'hinweis'); return false; }
    if (!bearbeitbar()) { LW.ui.toast(LW.gesperrt() || 'Nur im Modus «Bearbeiten» möglich.', 'hinweis'); return false; }
    E.syncAusDom();
    a = E.auswahl();
    fn(a);
    schmutzig[a.seitenId] = true;
    E.syncAusDom(titel);
    return true;
  };

  /* ---------- «Seite zu voll» ---------- */
  var ueberlaufTimer = null, ueberlaufAlle = false, ueberlaufIds = {};
  var schmuckSig = null;      // Stand (Verzeichnis, Seitenzahlen, Fussnoten …), zu dem alle Seiten zuletzt geschmückt wurden
  var ueberlaufMerk = {};     // seitenId -> gemessener Überlauf in mm (0 = keiner), bis die Seite wieder dran ist
  var freiMerk = {};          // M-05: seitenId -> Zahl freier Textrahmen, deren Text unten aus dem Rahmen ragt (nur stiller Hinweis, kein Streifen)
  /* ids: Array von Seiten-Kennungen = nur diese Seiten prüfen; sonst (null, nichts) alle. Mehrere Aufrufe innerhalb der Wartezeit werden vereinigt. */
  function planeUeberlauf(ids) {
    if (Array.isArray(ids)) ids.forEach(function (id) { ueberlaufIds[id] = true; }); else ueberlaufAlle = true;
    clearTimeout(ueberlaufTimer);
    ueberlaufTimer = setTimeout(function () {
      var alle = ueberlaufAlle, liste = Object.keys(ueberlaufIds);
      ueberlaufAlle = false; ueberlaufIds = {};
      var getan = E.schmueckeAlle(alle ? null : liste);
      pruefeUeberlauf(getan);
    }, 120);
  }
  /* Alles Abgeleitete nachführen (Seitenzahlen, Ziffern, Verweise, Verzeichnisse, Fussnotenbereich).
     ids (optional): nur diese Seiten, aber nur solange sich nichts geändert hat, was andere Seiten betrifft (Verzeichnisse, Seitenzahlen, Kapitel,
     Fussnoten, Verweise, Seitenfolge): Das zeigt der Vergleich des Index mit dem Stand beim letzten Durchlauf über alle Seiten.
     Gibt zurück, was geschmückt wurde: null = alle Seiten, sonst die Liste der Kennungen. */
  function schmuckStand(d) {
    return LW.dossier.stand(d);   // ohne die Seite gewöhnlicher Absätze, siehe 07-dossier.js
  }
  E.schmueckeAlle = function (ids) {
    var d = E.gezeigtesDoc(); if (!d || !seitenBehaelter()) return null;
    var nur = null;
    if (Array.isArray(ids) && d === LW.zustand.doc) {
      var stand = schmuckStand(d);
      if (stand !== null && stand === schmuckSig) nur = ids; else schmuckSig = stand;
    } else schmuckSig = Array.isArray(ids) ? null : schmuckStand(d);
    var set = null;
    if (nur) { set = {}; nur.forEach(function (id) { set[id] = true; }); }
    d.seiten.forEach(function (s) {
      if (set && !set[s.id]) return;
      var sEl = E.seiteEl(s.id); if (sEl) { try { LW.dossier.schmuecke(sEl, s, { doc: d }); if (LW.objekte) LW.objekte.schmuecke(sEl, s, { doc: d }); } catch (e) { console.error('LW Dossier', e); } }
    });
    return nur;
  };
  /* F8: «Seite zu voll» messen. Ein voller Durchgang (ohne ids) läuft in Zeitscheiben (je etwa 8 ms) und beginnt bei der aktuellen Seite;
     die Seiten dahinter folgen, sobald der Browser Luft hat (requestIdleCallback, sonst setTimeout). Wenige Seiten (Tippen) werden wie bisher sofort gemessen.
     Je Scheibe erst alle Seiten lesen, dann alle schreiben. Gemessen wird immer im DOM; ferne Seiten (lw-fern, content-visibility:auto, 10c-ferne-seiten.js)
     werden nur für die Messung kurz «sichtbar» gestellt (lw-misst, 40-seite.css). Das Ergebnis ist nach dem Durchgang dasselbe wie am Stück.
     E.ueberlaufFertig(fn) ruft fn, sobald kein Durchgang mehr offen ist; E.pruefeUeberlauf(null, { sofort: true }) misst alles am Stück. */
  var UEBERLAUF_SOFORT = 4, UEBERLAUF_SCHEIBE_MS = 8;
  /* M-05: freie Textrahmen melden erst ab so vielen Pixeln Text unter dem Rahmen (Entscheid E20: still und mit Schwelle).
     Gemessen im unveränderten Dossier LS 1.05 (Frei gestalten): 2285 von 14297 freien Textrahmen ragen 3 bis 19 px hinaus (665 davon genau 18 px, Zeilenhöhe),
     keiner mehr als 19 px. 24 px (etwa 6 mm, über einer Zeile) ergibt dort keinen Treffer; ein Rahmen, dem mehrere Zeilen fehlen, meldet sich. */
  var FREI_SCHWELLE_PX = 24;
  var ueberlaufNr = 0, ueberlaufLauf = null;   // Laufnummer: ein neuer grosser Durchgang entwertet den alten und übernimmt dessen Rest
  function msJetzt() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function misseSeite(s, sEl, doc) {   // Überlauf der Seite in mm; null = jetzt nicht messbar (Ansicht verborgen): dann nichts merken
    if (!sEl.offsetHeight) return null;
    var fern = sEl.classList.contains('lw-fern'), maxMm = 0, freiRaus = 0;
    if (fern) sEl.classList.add('lw-misst');
    try {
      s.rahmen.forEach(function (r) {
        var rEl = sEl.querySelector('.lw-rahmen[data-rahmen="' + CSS.escape(String(r.id)) + '"]');
        if (!rEl || !rEl.clientHeight) return;
        if (r.story && LW.story && LW.story.ist(doc, r)) return;   /* K-02b: verkettete Rahmen laufen nie über; ihren Übersatz meldet 10d-fluss.js */
        if (rEl.getAttribute('data-leer') === 'true') return;   /* Runde 4: ein leeres Feld hat keinen Inhalt, der überläuft; sein Hinweis darf keinen Streifen auslösen */
        if (r.rolle === 'frei') {   /* Runde 6: freie Rahmen liegen frei auf der Seite (wie in InDesign); ihr Text darf über den Rahmen hinausragen, die Seite ist dadurch nicht «zu voll».
                                       M-05: nur ein stiller Hinweis in der Liste (kein Streifen, nicht rot), erst über der Schwelle; gesperrte Rahmen und Rahmen ohne Text zählen nicht */
          if (r.typ === 'text' && !r.gesperrt && rEl.scrollHeight - rEl.clientHeight > FREI_SCHWELLE_PX) freiRaus += 1;
          return;
        }
        var ueber = rEl.scrollHeight - rEl.clientHeight;
        /* M-05: Lernpfad-Seiten haben unten Platz für die Fussleiste als padding-bottom des Hauptrahmens; der zählt zu scrollHeight, auch wenn nichts abgeschnitten ist
           (Titelseiten: 136 px Scheinüberlauf). Abgeschnitten ist erst, was über die Rahmenhöhe hinausgeht. */
        if (s.lp && r.rolle === 'haupt') ueber -= parseFloat(getComputedStyle(rEl).paddingBottom) || 0;
        if (ueber > 2) maxMm = Math.max(maxMm, ueber / sEl.offsetHeight * doc.format.h);
      });
    } finally { if (fern) sEl.classList.remove('lw-misst'); }
    freiMerk[s.id] = freiRaus;
    return maxMm;
  }
  function zeigeUeberlauf(sEl, maxMm, wort) {   // Rahmenfarbe und Streifen «+N mm» (nur schreiben, nicht messen)
    var streifen = sEl.querySelector('.lw-ueberlauf');
    if (maxMm > 0.5) {
      var mm0 = Math.ceil(maxMm), t = '+' + mm0 + ' mm';
      sEl.classList.add('ist-voll');
      if (!streifen) {
        streifen = el('button', { type: 'button', class: 'lw-ueberlauf', contenteditable: 'false', on: { click: function () { LW.melde('zeige-hinweise'); } } });
        sEl.appendChild(streifen);
      }
      if (streifen.textContent !== t) streifen.textContent = t;
      streifen.title = wort + ' zu voll: ' + mm0 + ' mm Inhalt haben keinen Platz. Klick zeigt die Hinweise.';
    } else {
      sEl.classList.remove('ist-voll');
      if (streifen) streifen.remove();
    }
  }
  function meldeUeberlauf(doc, wort) {   // Hinweisliste aus dem Gemerkten (misst nichts); Seiten ohne Element fallen wie bisher weg
    var da = {}, liste = [], frei = [], neuMerk = {}, neuFrei = {}, b = seitenBehaelter();
    if (b) Array.prototype.forEach.call(b.querySelectorAll('.lw-seite[data-seite]'), function (k) { da[k.getAttribute('data-seite')] = true; });   // dieselbe Suche wie E.seiteEl
    doc.seiten.forEach(function (s, i) {
      if (!da[s.id] || ueberlaufMerk[s.id] === undefined) return;
      var maxMm = neuMerk[s.id] = ueberlaufMerk[s.id];
      if (maxMm > 0.5) {
        var mm = Math.ceil(maxMm);
        liste.push({ id: 'voll-' + s.id, art: 'hinweis', text: wort + ' ' + (i + 1) + ' ist zu voll (+' + mm + ' mm).', seitenId: s.id, mm: mm,
          aktion: doc.art === 'dokument' && !s.lp ? { text: 'Rest auf neue Seite', befehl: 'seite.ueberlauf', arg: s.id } : null });   // «Rest auf neue Seite» baut eine Nicht-Lernpfad-Seite: nicht für Lernpfad-Seiten
      }
      var n = neuFrei[s.id] = freiMerk[s.id] || 0;
      if (n > 0) frei.push({ id: 'frei-' + s.id, art: 'hinweis', seitenId: s.id,
        text: wort + ' ' + (i + 1) + ': Bei ' + (n === 1 ? 'einem Rahmen' : n + ' Rahmen') + ' ragt der Text unten aus dem Rahmen.' });
    });
    ueberlaufMerk = neuMerk; freiMerk = neuFrei;
    var alt = JSON.stringify(hinweisQuellen.ueberlauf || []);
    if (alt !== JSON.stringify(liste)) LW.hinweise.melde('ueberlauf', liste);
    if (JSON.stringify(hinweisQuellen['ueberlauf-frei'] || []) !== JSON.stringify(frei)) LW.hinweise.melde('ueberlauf-frei', frei);
  }
  function ueberlaufMesse(lauf, bis) {   // misst Seiten der Warteschlange bis zur Frist (mindestens eine); true = Schlange leer
    var fertig = [];
    while (lauf.pos < lauf.queue.length) {
      if (fertig.length && msJetzt() > bis) break;
      var id = lauf.queue[lauf.pos++], s = LW.seite(id), sEl = s && E.seiteEl(id);
      if (!sEl) continue;
      var mm = misseSeite(s, sEl, lauf.doc);
      if (mm !== null) fertig.push([id, sEl, mm]);
    }
    fertig.forEach(function (f) { ueberlaufMerk[f[0]] = f[2]; zeigeUeberlauf(f[1], f[2], lauf.wort); });
    meldeUeberlauf(lauf.doc, lauf.wort);
    return lauf.pos >= lauf.queue.length;
  }
  function ueberlaufEnde(lauf) {
    if (ueberlaufLauf === lauf) ueberlaufLauf = null;
    var w = lauf.warten; lauf.warten = [];
    w.forEach(function (fn) { try { fn(); } catch (e) { console.error('LW Überlauf', e); } });
  }
  function ueberlaufScheibe(lauf) {
    if (lauf.nr !== ueberlaufNr) return;   // entwertet: ein neuer Durchgang hat Rest und Warteliste übernommen
    if (lauf.doc !== LW.zustand.doc || !seitenBehaelter()) { ueberlaufEnde(lauf); return; }
    var fertig;
    try { fertig = ueberlaufMesse(lauf, msJetzt() + UEBERLAUF_SCHEIBE_MS); } catch (e) { console.error('LW Überlauf', e); fertig = true; }
    if (fertig) { ueberlaufEnde(lauf); return; }
    var los = function () { ueberlaufScheibe(lauf); };
    if (window.requestIdleCallback) window.requestIdleCallback(los, { timeout: 300 }); else setTimeout(los, 16);
  }
  /* ids (optional): nur diese Seiten neu messen; die anderen behalten ihr gemerktes Mass. opt.sofort: alles am Stück (wie vor F8). */
  function pruefeUeberlauf(ids, opt) {
    var doc = LW.zustand.doc, b = seitenBehaelter();
    if (!doc || !b) { if (ueberlaufLauf) { ueberlaufNr++; ueberlaufEnde(ueberlaufLauf); } return; }
    var nur = null;
    if (Array.isArray(ids)) { nur = {}; ids.forEach(function (id) { nur[id] = true; }); }
    var anker = Math.max(0, doc.seiten.map(function (s) { return s.id; }).indexOf(LW.zustand.seitenId)), q = [];
    doc.seiten.forEach(function (s, i) {
      if (nur && !nur[s.id] && ueberlaufMerk[s.id] !== undefined) return;
      q.push({ id: s.id, d: Math.abs(i - anker), i: i });
    });
    q.sort(function (a, c) { return a.d - c.d || a.i - c.i; });   // von der aktuellen Seite nach aussen
    var lauf = { nr: 0, doc: doc, queue: q.map(function (x) { return x.id; }), pos: 0, wort: doc.art === 'praesentation' ? 'Folie' : 'Seite', warten: [] };
    var sofort = !!(opt && opt.sofort) || (nur && lauf.queue.length <= UEBERLAUF_SOFORT);
    if (!sofort || !nur) {   // voller oder grosser Durchgang ersetzt einen laufenden
      var vorher = ueberlaufLauf;
      if (vorher) {
        lauf.warten = vorher.warten;
        /* dessen noch nicht gemessene Seiten gehören dazu, sonst behielten sie ein altes Mass (nur nötig, wenn dieser Durchgang nicht alle misst) */
        if (nur && vorher.doc === doc) {
          var drin = {}; lauf.queue.forEach(function (id) { drin[id] = true; });
          vorher.queue.slice(vorher.pos).forEach(function (id) { if (!drin[id]) { drin[id] = true; lauf.queue.push(id); } });
        }
      }
      lauf.nr = ++ueberlaufNr; ueberlaufLauf = lauf;
    }
    if (sofort) { ueberlaufMesse(lauf, Infinity); if (ueberlaufLauf === lauf) ueberlaufEnde(lauf); return; }
    ueberlaufScheibe(lauf);   // die erste Scheibe gleich (aktuelle Seite und Nachbarn), der Rest in der Leerlaufzeit
  }
  E.pruefeUeberlauf = pruefeUeberlauf;
  E.ueberlaufFertig = function (fn) { if (ueberlaufLauf) ueberlaufLauf.warten.push(fn); else fn(); };
  /* Schiebt die Absätze, die unten keinen Platz haben, auf eine neue Seite danach. Nur auf ausdrücklichen Klick. */
  LW.befehl('seite.ueberlauf', { titel: 'Rest auf neue Seite schieben', versteckt: true, ausfuehren: function (seitenId) {
    E.syncAusDom();
    var s = LW.seite(seitenId || LW.zustand.seitenId), sEl = s && E.seiteEl(s.id);
    if (!s || !sEl) return false;
    var r = s.rahmen.filter(function (x) { return x.rolle === 'haupt'; })[0];
    var rEl = r && sEl.querySelector('.lw-rahmen[data-rahmen="' + CSS.escape(String(r.id)) + '"]');
    if (!rEl) return false;
    var doc0 = LW.zustand.doc, hs = LW.story && LW.story.hauptstory ? LW.story.hauptstory(doc0) : null;
    var imFluss = !!(hs && doc0.fluss === 'an' && r.story === hs.id && LW.story.ist(doc0, r));   // K-03d: Textfluss
    if (LW.story && LW.story.ist(doc0, r) && !imFluss) { LW.ui.toast('Dieser Rahmen ist verkettet: Der Text fliesst von selbst in den nächsten Rahmen.', 'hinweis'); return false; }
    var ab = -1;
    Array.prototype.filter.call(rEl.children, function (k) { return !k.classList.contains('lw-umfluss'); }).forEach(function (k, i) { if (ab < 0 && i > 0 && k.offsetTop + k.offsetHeight > rEl.clientHeight + 1) ab = i; });
    if (ab < 0) { LW.ui.toast('Hier lässt sich nichts verschieben: Schon der erste Absatz ist zu hoch.', 'hinweis'); return false; }
    if (imFluss) {   // Textfluss: Seitenumbruch vor den ersten Absatz, der nicht mehr passt; der Fluss zeigt den Rest auf der nächsten Seite
      var blk = r.bloecke[ab], bid = blk && blk.id;
      if (!blk) return false;
      if (LW.umbruch && LW.umbruch(doc0, blk).seiteVorher) { LW.ui.toast('Vor diesem Absatz steht schon ein Seitenumbruch.', 'hinweis'); return false; }
      var okF = LW.aendern('Rest auf neue Seite', function (doc) {
        var b = doc.stories[hs.id].bloecke.filter(function (x) { return x.id === bid; })[0]; if (!b) return;
        var u = {}; Object.keys(b.umbruch || {}).forEach(function (k) { u[k] = b.umbruch[k]; });
        u.seiteVorher = true; b.umbruch = u;
      });
      if (okF !== false) { if (LW.fluss && LW.fluss.jetzt) LW.fluss.jetzt(); var fb = LW.block ? LW.block(bid) : null; if (fb && fb.seite) E.zeige(fb.seite.id, bid); }
      return okF !== false;
    }
    var neuId = null;
    LW.aendern('Rest auf neue Seite', function (doc) {
      var neu = LW.neueSeite(doc, s.layout), ziel = neu.rahmen[0];
      var nb = r.bloecke.slice(); ziel.bloecke = nb.splice(ab); r.bloecke = nb;
      doc.seiten.splice(LW.seitenNr(s.id) + 1, 0, neu); neuId = neu.id;
    });
    if (neuId) E.zeige(neuId);
    return true;
  } });

  /* ---------- Springen ---------- */
  E.springeZu = function (blockId) {
    var d = E.gezeigtesDoc(), sid = null;
    if (d) LW.dossier.jederBlock(d, function (b, o) { if (b.id === blockId) sid = o.seite.id; });
    if (!sid) { LW.ui.toast('Das Ziel gibt es nicht mehr.', 'hinweis'); return false; }
    return E.zeige(sid, blockId);
  };
  E.zeige = function (seitenId, blockId) {
    var sEl = E.seiteEl(seitenId); if (!sEl) return false;
    LW.zustand.seitenId = seitenId;
    var ziel = blockId ? sEl.querySelector('[data-block="' + CSS.escape(String(blockId)) + '"]') : null;   // SEC-62: Kennung aus fremder Datei
    (ziel || sEl).scrollIntoView({ block: ziel ? 'center' : 'start', behavior: 'auto' });
    var ring = ziel || sEl;
    ring.classList.add('lw-ring');
    setTimeout(function () { ring.classList.remove('lw-ring'); }, 1500);
    LW.melde('auswahl');
    return true;
  };
  /* ---------- Zoom (Paket Fläche) ----------
     Bereich 40 bis 200 %. Beim Öffnen passt sich das Blatt an die Breite an (höchstens 125 %) und folgt ihr,
     solange niemand selbst zoomt (ResizeObserver auf der Arbeitsfläche). Die Knöpfe der unteren Leiste lassen den
     Zoom weich zum Ziel laufen (480 ms); bei LW.glas.ruhig() sofort.
     setzeZoom(z)      sofort, gilt als eigener Zoom (wie bisher; meldet «zoom», setzt --gz)
     zoomGleiten(ziel) weich zum Ziel, gilt als eigener Zoom
     zoomEinpassen()   ganzes Blatt sichtbar (weich)
     zoomStart()       Breite, höchstens 125 %; das Blatt folgt danach wieder der Breite. einpassen() ist dasselbe. */
  var ZOOM_MIN = 0.4, ZOOM_MAX = 2, ZOOM_START_MAX = 1.25, ZOOM_DAUER = 480;
  var RAND_QUER = 40, RAND_HOCH = 76;     // Luft um das Blatt in px (siehe 33-flaeche.css: 20 px je Seite, 14 px oben, 62 px unten)
  var zoomFolgt = false, zoomAuto = null, zoomLauf = 0, zoomZiel = null, zoomMerkTimer = null;
  function zoomGrenze(z) { z = +z; return isNaN(z) ? 1 : Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z)); }
  function flaeche() { return document.getElementById('lw-arbeitsflaeche'); }
  function wendeZoomAn(z) {
    var alt = LW.zustand.zoom, b = seitenBehaelter(), fl = flaeche();
    /* Der Ausschnitt bleibt stehen: Die Mitte des Sichtbaren ist nach dem Zoomen dieselbe Stelle (ganz oben bleibt oben). */
    var ry = null, rx = null;
    if (b && fl && fl.clientHeight && alt !== z) {
      if (fl.scrollTop > 0) ry = (fl.scrollTop + fl.clientHeight / 2) / fl.scrollHeight;
      rx = fl.scrollWidth > fl.clientWidth + 1 ? (fl.scrollLeft + fl.clientWidth / 2) / fl.scrollWidth : 0.5;
    }
    LW.zustand.zoom = z;
    if (b) { b.style.zoom = z; b.style.setProperty('--gz', String(1 / z)); }
    if (rx !== null) {
      var oben = ry === null ? fl.scrollTop : ry * fl.scrollHeight - fl.clientHeight / 2;
      var links = fl.scrollWidth > fl.clientWidth + 1 ? rx * fl.scrollWidth - fl.clientWidth / 2 : 0;
      if (Math.abs(oben - fl.scrollTop) > 0.5 || Math.abs(links - fl.scrollLeft) > 0.5) fl.scrollTo({ left: Math.max(0, links), top: Math.max(0, oben), behavior: 'instant' });
    }
    LW.melde('zoom');
  }
  function stoppeZoomLauf() { if (zoomLauf) { cancelAnimationFrame(zoomLauf); zoomLauf = 0; } zoomZiel = null; }
  function merkeZoom() { clearTimeout(zoomMerkTimer); zoomMerkTimer = null; LW.ablage.merke('zoom', LW.zustand.zoom); }
  function blattBreite(doc) { return LW.bogenBreiteMm ? LW.bogenBreiteMm(doc) : doc.format.b; }   // NF-04: mit Doppelseiten beide Seiten und der Bundsteg (11b-bogen.js)
  function zoomFuerBreite() {
    var fl = flaeche(), doc = LW.zustand.doc;
    if (!fl || !doc || !fl.clientWidth) return null;
    return zoomGrenze(Math.min(ZOOM_START_MAX, (fl.clientWidth - RAND_QUER) / (blattBreite(doc) * LW.MM)));
  }
  function zoomFuerBlatt() {
    var fl = flaeche(), doc = LW.zustand.doc;
    if (!fl || !doc || !fl.clientWidth || !fl.clientHeight) return null;
    return zoomGrenze(Math.min((fl.clientWidth - RAND_QUER) / (blattBreite(doc) * LW.MM), (fl.clientHeight - RAND_HOCH) / (doc.format.h * LW.MM)));
  }
  /* Folgt der Breite, solange niemand selbst gezoomt hat. Wer LW.zustand.zoom von Hand setzt, hat auch selbst gezoomt. */
  function folgeBreite() {
    if (!zoomFolgt || zoomLauf) return;
    if (zoomAuto !== null && LW.zustand.zoom !== zoomAuto) { zoomFolgt = false; return; }
    if (LW.zustand.ansicht !== 'editor' || (window.matchMedia && window.matchMedia('print').matches)) return;
    var z = zoomFuerBreite(); if (z === null) return;
    if (zoomAuto !== null && Math.abs(z - LW.zustand.zoom) < 0.0005) return;
    zoomAuto = z;
    if (z !== LW.zustand.zoom) wendeZoomAn(z); else { var b = seitenBehaelter(); if (b) { b.style.zoom = z; b.style.setProperty('--gz', String(1 / z)); } LW.melde('zoom'); }
    clearTimeout(zoomMerkTimer); zoomMerkTimer = setTimeout(merkeZoom, 300);
  }
  E.setzeZoom = function (z) {
    stoppeZoomLauf(); zoomFolgt = false;
    wendeZoomAn(zoomGrenze(z));
    merkeZoom();
  };
  /* Wohin der Zoom gerade unterwegs ist (für «einen Schritt weiter», auch während er noch gleitet). */
  E.zoomZiel = function () { return zoomZiel !== null ? zoomZiel : LW.zustand.zoom; };
  E.zoomFolgt = function () { return zoomFolgt && (zoomAuto === null || LW.zustand.zoom === zoomAuto); };
  E.zoomGleiten = function (ziel) {
    ziel = zoomGrenze(ziel);
    var von = LW.zustand.zoom, ruhig = !LW.glas || LW.glas.ruhig();
    if (ruhig || !window.requestAnimationFrame || Math.abs(ziel - von) < 0.001) { E.setzeZoom(ziel); return ziel; }
    stoppeZoomLauf(); zoomFolgt = false; zoomZiel = ziel;
    var start = null;
    function schritt(t) {
      if (start === null) start = t;
      var k = Math.min(1, (t - start) / ZOOM_DAUER);
      if (k >= 1) { zoomLauf = 0; E.setzeZoom(ziel); return; }
      wendeZoomAn(von + (ziel - von) * (1 - Math.pow(1 - k, 3)));
      zoomLauf = requestAnimationFrame(schritt);
    }
    zoomLauf = requestAnimationFrame(schritt);
    return ziel;
  };
  E.zoomEinpassen = function () {
    var z = zoomFuerBlatt(); if (z === null) return false;
    E.zoomGleiten(z); return true;
  };
  E.zoomStart = function () {
    if (!LW.zustand.doc) return false;
    stoppeZoomLauf(); zoomFolgt = true; zoomAuto = null;   // null: gilt, sobald die Fläche eine Breite hat
    folgeBreite();
    return true;
  };
  E.einpassen = function () { E.zoomStart(); };
  E.ZOOM = { min: ZOOM_MIN, max: ZOOM_MAX, startMax: ZOOM_START_MAX };

  /* ---------- Tasten und Eingabe ---------- */
  var tastenHoerer = [];
  E.taste = function (fn) { tastenHoerer.push(fn); };       // fn(ereignis, auswahl) -> true, wenn erledigt
  var kontextHoerer = [];
  E.kontext = function (fn) { kontextHoerer.push(fn); };    // fn(auswahl) -> [Menüeinträge]
  E.kontextEintraege = function (a) { var out = []; kontextHoerer.forEach(function (fn) { try { out = out.concat(fn(a) || []); } catch (e) { console.error(e); } }); return out; };

  function caretAmAnfang(p) {
    var sel = window.getSelection();
    if (!sel.rangeCount || !sel.isCollapsed) return false;
    var r = document.createRange(); r.selectNodeContents(p);
    r.setEnd(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset);
    return r.toString().length === 0;
  }
  function listeAendern(p, art, ebene) {
    if (!art) { p.removeAttribute('data-liste'); p.removeAttribute('data-ebene'); p.removeAttribute('data-nr'); }
    else { p.setAttribute('data-liste', art); p.setAttribute('data-ebene', String(Math.max(0, Math.min(maxEbene(p), ebene)))); }
    nummeriereDom(p.parentNode);
  }
  /* Ist genau ein fester Block als Ganzes gewählt? -> sein Element */
  function festGewaehlt() {
    var sel = window.getSelection();
    if (!sel.rangeCount) return null;
    var r = sel.getRangeAt(0);
    if (r.startContainer !== r.endContainer || r.startContainer.nodeType !== 1 || r.endOffset - r.startOffset !== 1) return null;
    var k = r.startContainer.childNodes[r.startOffset];
    return k && k.nodeType === 1 && k.classList.contains('lw-fest') ? k : null;
  }
  E.festGewaehlt = function () { var k = festGewaehlt(); return k ? k.getAttribute('data-block') : null; };
  function beiTaste(e) {
    var rEl = rahmenElVon(e.target);
    if (!rEl || !rEl.isContentEditable) return;
    var a = null;
    for (var i = 0; i < tastenHoerer.length; i++) {
      a = a || E.auswahl();
      try { if (tastenHoerer[i](e, a) === true) return; } catch (err) { console.error(err); }
    }
    var seitenId = rEl.parentNode.getAttribute('data-seite');
    var sel = window.getSelection();
    var gewaehlt = festGewaehlt();
    if (gewaehlt && (e.key === 'Delete' || e.key === 'Backspace')) {   // gewählten festen Block als Ganzes löschen
      e.preventDefault(); E.syncAusDom();
      var nachbar = gewaehlt.nextElementSibling || gewaehlt.previousElementSibling;
      gewaehlt.remove();
      if (nachbar && nachbar.tagName === 'P') { var rg = document.createRange(); rg.selectNodeContents(nachbar); rg.collapse(true); sel.removeAllRanges(); sel.addRange(rg); }
      schmutzig[seitenId] = true; E.syncAusDom('Block löschen'); return;
    }
    var p = sel.rangeCount ? blockElVon(sel.getRangeAt(0).startContainer) : null;
    var mod = e.metaKey || e.ctrlKey;
    if (mod && !e.altKey && !e.shiftKey && /^[biu]$/i.test(e.key)) {
      e.preventDefault();
      LW.fuehreAus({ b: 'text.fett', i: 'text.kursiv', u: 'text.unterstrichen' }[e.key.toLowerCase()]);
      return;
    }
    if (!p || p.tagName !== 'P') return;
    var istListe = p.hasAttribute('data-liste');
    if (e.key === 'Tab' && !mod) {
      /* Tab rückt nur in Listen ein. Sonst geht der Fokus weiter, damit man mit der Tastatur aus dem Text herauskommt. */
      if (istListe) {
        e.preventDefault();
        var eb = (parseInt(p.getAttribute('data-ebene'), 10) || 0) + (e.shiftKey ? -1 : 1);
        if (eb >= 0 && eb <= maxEbene(p)) { E.syncAusDom(); listeAendern(p, p.getAttribute('data-liste'), eb); schmutzig[seitenId] = true; E.syncAusDom(e.shiftKey ? 'Liste ausrücken' : 'Liste einrücken'); }
      }
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !mod) {
      if (istListe && p.textContent.trim() === '') {
        e.preventDefault(); E.syncAusDom(); listeAendern(p, null); schmutzig[seitenId] = true; E.syncAusDom('Liste beenden'); return;
      }
      var vorlage = p.getAttribute('data-vorlage'), v = LW.zustand.doc.vorlagen[vorlage];
      var kopfartig = v && (v.ebene > 0 || vorlage === 'titel') && rEl.getAttribute('data-rolle') === 'haupt';
      setTimeout(function () {
        var s2 = window.getSelection(), neu = s2.rangeCount ? blockElVon(s2.getRangeAt(0).startContainer) : null;
        if (neu && neu !== p && neu.tagName === 'P') {
          if (kopfartig && neu.textContent === '') neu.setAttribute('data-vorlage', 'standard');
          schmutzig[seitenId] = true;
        }
      }, 0);
      return;
    }
    if (e.key === 'Backspace' && istListe && caretAmAnfang(p)) {
      e.preventDefault(); E.syncAusDom(); listeAendern(p, null); schmutzig[seitenId] = true; E.syncAusDom('Liste beenden');
    }
  }
  var absatzNr = 0, absatzOffen = false;
  function absatzJetzt() { E.syncAusDom(null, { schritt: 'Absatz' }); absatzNr++; absatzOffen = false; }
  function beiEingabe(e) {
    var rEl = rahmenElVon(e.target);
    if (!rEl) return;
    var seitenId = rEl.parentNode.getAttribute('data-seite');
    schmutzig[seitenId] = true;
    LW.zustand.seitenId = seitenId;
    E.auswahlVergessen();   // P1: Eingabe kann Blöcke anlegen oder entfernen
    nummeriereDom(rEl); setzeLeer(rEl);
    LW.melde('tippt', { seitenId: seitenId });
    if (komponiert) return;
    /* Enter: eigener Schritt «Absatz» statt «Tippen» (Auftrag Leitung, Runde 7). Erst drei Takte später, damit die Folgevorlage (12-text.js, K-05b,
       zwei Takte nach dem Tastendruck) im selben Schritt ist und nicht als eigener «Tippen»-Schritt folgt. */
    if (e.inputType === 'insertParagraph') {
      clearTimeout(tippTimer); tippTimer = null;
      var nr = ++absatzNr; absatzOffen = true;
      setTimeout(function () { setTimeout(function () { setTimeout(function () { if (nr === absatzNr) absatzJetzt(); }, 0); }, 0); }, 0);
      return;
    }
    if (absatzOffen) absatzJetzt();   // schon weitergetippt: das Enter (mit den ersten Zeichen) wird jetzt sein Schritt «Absatz», nicht Teil von «Tippen»
    clearTimeout(tippTimer);
    tippTimer = setTimeout(function () { tippTimer = null; E.syncAusDom(); }, 400);
  }
  /* U2d (SONST-Q17): HTML-Tabelle aus der Zwischenablage (Excel, Web, Word …) -> Tabellenblock wie «Tabelle einfügen» (30-tabellen.js).
     Rückgabe { block } oder { zeilen, spalten } ohne block, wenn sie kleiner als 2 × 2 oder grösser als die Grenze von 30-tabellen.js ist (dann bleibt es Text).
     Gitter wie leseTabelle. Spaltenzahl: die grösste Zeilenbreite (Ende der letzten Zelle) bis zur Grenze, mindestens bis zur letzten Spalte, in der eine Zelle
     beginnt; so macht colspan="99" keine 99 Spalten, und rechts verbundene Spalten bleiben. cs und rs reichen höchstens bis zum Rand.
     Zellinhalt immer durch LW.saeubern ohne fremde Stile (Ziel 2: Zellformate aus Excel und Word werden nicht übernommen, das Aussehen kommt aus dem
     Tabellenstil); kopfzeilen 1 nur, wenn die erste Zeile nur aus th besteht. */
  function tabelleAusHtml(t) {
    var rows = t.rows, R = rows.length, grenze = LW.tabellen || {}, belegt = [], start = [], W = 0, ende = 0, r, c;
    if (R > grenze.maxZeilen) {   // zu viele Zeilen: kein Gitter bauen, für die Meldung reicht die grösste Zellenzahl einer Zeile
      for (r = 0; r < R; r++) W = Math.max(W, rows[r].cells.length);
      return { zeilen: R, spalten: W };
    }
    for (r = 0; r < R; r++) belegt[r] = [];
    for (r = 0; r < R; r++) {
      c = 0; start[r] = [];
      Array.prototype.forEach.call(rows[r].cells, function (z) {
        while (belegt[r][c]) c++;
        var cs = Math.min(Math.max(1, z.colSpan || 1), 1000), rs = Math.min(z.rowSpan > 0 ? z.rowSpan : R - r, R - r);
        for (var k = 1; k < cs; k++) if (belegt[r][c + k]) { cs = k; break; }   // fehlerhaftes HTML: nie über eine Zelle aus einer oberen Zeile
        start[r].push({ c: c, cs: cs, rs: rs, z: z });
        for (var dr = 0; dr < rs; dr++) for (var dc = 0; dc < cs; dc++) belegt[r + dr][c + dc] = true;
        W = Math.max(W, c + 1);
        c += cs;
      });
      if (c <= grenze.maxSpalten) ende = Math.max(ende, c);
    }
    W = Math.max(W, ende);
    if (R < 2 || W < 2 || !(W <= grenze.maxSpalten)) return { zeilen: R, spalten: W };
    var zeilen = [], sp = [];
    for (c = 0; c < W; c++) sp.push(1);
    for (r = 0; r < R; r++) { zeilen[r] = []; for (c = 0; c < W; c++) zeilen[r][c] = null; }
    for (r = 0; r < R; r++) start[r].forEach(function (s) {
      var cs = Math.min(s.cs, W - s.c), dr, dc;
      zeilen[r][s.c] = { html: LW.saeubern(s.z.innerHTML, { stile: 'eigene' }), cs: cs, rs: s.rs };
      for (dr = 0; dr < s.rs; dr++) for (dc = 0; dc < cs; dc++) if (dr || dc) zeilen[r + dr][s.c + dc] = { weg: true };
    });
    for (r = 0; r < R; r++) for (c = 0; c < W; c++) if (!zeilen[r][c]) zeilen[r][c] = { html: '', cs: 1, rs: 1 };
    var erste = rows[0].cells, kopf = erste.length > 0 && Array.prototype.every.call(erste, function (z) { return z.tagName === 'TH'; });
    return { block: { id: LW.neueId('b'), typ: 'tabelle', kopfzeilen: kopf ? 1 : 0, spalten: sp, zeilen: zeilen } };
  }
  /* tabellen: true = eine äusserste Tabelle, die tabelleAusHtml annimmt, kommt als Tabellenblock in die Liste (U2d); sonst Text wie bisher.
     teile.zuGross: { zeilen, spalten } der ersten Tabelle, die nur wegen der Grenze Text blieb (für die Meldung). */
  function absaetzeAusHtml(html, stile, tabellen) {
    var t = document.createElement('template'); t.innerHTML = html;
    var inert = t.content.ownerDocument;   // totes Dokument: dort lädt und läuft nichts (kein onerror, kein Bild)
    var teile = [], lauf = inert.createElement('div');
    var INNEN = 'p,div,li,h1,h2,h3,h4,h5,h6,tr,ul,ol,table,blockquote,pre,section,article';
    function schliesse() { var h = LW.saeubern(lauf.innerHTML, { stile: stile }); if (LW.textAus(h).trim() || /<br>/.test(h)) teile.push(h); lauf = inert.createElement('div'); }
    /* SONST-Q06: Google Docs legt alles in <b style="font-weight:normal" id="docs-internal-guid-…">. Diese Hülle ist nicht fett und fällt weg. */
    function docsHuelle(c) { return /^(B|STRONG)$/.test(c.tagName) && (/^docs-internal-guid/.test(c.id || '') || /^(normal|[1-5]00)$/.test((c.style && c.style.fontWeight) || '')); }
    /* SONST-Q17: Zeile einer Tabelle (Excel, Web) = ein Absatz; die Zellen bekommen einen Geviert-Abstand (U+2003) statt zusammenzukleben («NameNote»). */
    function zeile(tr) {
      var erste = true;
      Array.prototype.forEach.call(tr.children, function (z) {
        if (!/^(TD|TH)$/.test(z.tagName)) return;
        if (!erste) lauf.appendChild(inert.createTextNode('\u2003'));
        erste = false;
        Array.prototype.forEach.call(z.childNodes, function (k) { lauf.appendChild(k.cloneNode(true)); });
      });
    }
    (function geh(k) {
      Array.prototype.forEach.call(k.childNodes, function (c) {
        if (c.nodeType === 1 && /^(STYLE|SCRIPT|META|LINK|TITLE|HEAD)$/.test(c.tagName)) return;
        if (tabellen && c.nodeType === 1 && c.tagName === 'TABLE' && !(c.parentElement && c.parentElement.closest('table'))) {
          var tb = tabelleAusHtml(c);
          if (tb.block) { schliesse(); teile.push(tb.block); return; }
          if (!teile.zuGross && tb.zeilen >= 2 && tb.spalten >= 2) teile.zuGross = tb;
        }
        if (c.nodeType === 1 && c.tagName === 'TR' && !c.querySelector('table')) { schliesse(); zeile(c); schliesse(); }
        else if (c.nodeType === 1 && (BLOCKTAGS.test(c.tagName) || /^(TR|TABLE|TBODY|THEAD|TFOOT|UL|OL|SECTION|ARTICLE|BODY|HTML)$/.test(c.tagName))) {
          schliesse();
          if (c.querySelector && c.querySelector(INNEN)) geh(c);
          else { lauf.appendChild(c.cloneNode(true)); schliesse(); }
        } else if (c.nodeType === 1 && docsHuelle(c)) geh(c);   // Hülle weg, Inhalt bleibt
        else if (c.nodeType === 1 && c.querySelector && c.querySelector(INNEN)) geh(c);   // SONST-Q06: Absätze in einem Inline-Tag (<span><p>…</p></span>) bleiben getrennt
        else lauf.appendChild(c.cloneNode(true));
      });
    })(t.content);
    schliesse();
    return teile;
  }
  /* TEIL-ANFANG (A13) Riesige Absätze beim Einfügen teilen. Ein Absatz mit 400 000 Zeichen liess die Seite über 5 Minuten hängen.
     Gewählt: Teilen im HTML-Text, nur an Stellen ausserhalb von Tags und Entities; offene Inline-Tags (fett, kursiv, Spanne mit Stil …) werden am
     Schnitt geschlossen und im nächsten Stück wieder geöffnet. So bleibt die Formatierung erhalten und jedes Stück ist für sich gültiges HTML.
     Schnitt bevorzugt nach Satzende (». « «! « «? »), sonst nach einem Leerzeichen, nur ohne beides hart (Wort ohne Lücke). Reine Funktion, kein DOM. */
  E._teileLangenAbsatz = function (html, grenze, ziel) {
    grenze = grenze || 20000; ziel = ziel || 5000;
    var n = html.length;
    if (n <= grenze) return [html];
    var satz = [], leer = [], letztes = '', i = 0, c, j;
    while (i < n) {
      c = html.charAt(i);
      if (c === '<') { j = html.indexOf('>', i); i = j < 0 ? n : j + 1; continue; }
      if (c === '&') { j = html.indexOf(';', i); if (j > 0 && j - i <= 10) { letztes = 'x'; i = j + 1; continue; } }
      if ((c === ' ' || c === '\n' || c === '\t') && letztes !== '' && letztes !== ' ') { leer.push(i + 1); if (/[.!?]/.test(letztes)) satz.push(i + 1); }
      letztes = (c === ' ' || c === '\n' || c === '\t') ? ' ' : c;
      i++;
    }
    function bis(feld, lim) {   // grösster Eintrag <= lim (binäre Suche), sonst -1
      var a = 0, b = feld.length - 1, r = -1, m;
      while (a <= b) { m = (a + b) >> 1; if (feld[m] <= lim) { r = feld[m]; a = m + 1; } else b = m - 1; }
      return r;
    }
    var stuecke = [], start = 0, stapel = [];
    while (n - start > ziel) {
      var lim = start + ziel, ende = bis(satz, lim);
      if (ende <= start + ziel / 2) { ende = bis(leer, lim); if (ende <= start) ende = -1; }
      if (ende < 0) {   // kein Satzende, kein Leerzeichen: hart schneiden, aber nie mitten in einem Tag oder einer Entity
        ende = lim;
        var lt = html.lastIndexOf('<', ende - 1), gt = html.lastIndexOf('>', ende - 1);
        if (lt > start && lt > gt) ende = lt;
        else { var am = html.lastIndexOf('&', ende - 1); if (am > start && ende - am <= 10 && html.slice(am, ende).indexOf(';') < 0) ende = am; }
      }
      var stueck = html.slice(start, ende), vorn = stapel.map(function (t) { return t.s; }).join('');
      var re = /<(\/?)([a-zA-Z0-9]+)([^>]*)>/g, m;
      while ((m = re.exec(stueck))) {
        if (/^(br|img|hr|wbr)$/i.test(m[2]) || /\/$/.test(m[3])) continue;
        if (m[1]) { if (stapel.length) stapel.pop(); } else stapel.push({ n: m[2], s: m[0] });
      }
      stuecke.push(vorn + stueck + stapel.slice().reverse().map(function (t) { return '</' + t.n + '>'; }).join(''));
      start = ende;
    }
    stuecke.push(stapel.map(function (t) { return t.s; }).join('') + html.slice(start));
    return stuecke;
  };
  /* TEIL-ENDE */
  /* SONST-Q05, UX-08: Bilddateien aus Zwischenablage oder Drag-and-Drop. Eingefügt wird wie mit «Bild aus Datei» (LW.medien.fuegeEin, 08-medien.js):
     als Bildblock hinter dem Absatz mit der Schreibmarke. */
  function bildDateien(dt) {
    var out = [];
    if (!dt) return out;
    Array.prototype.forEach.call(dt.files || [], function (f) { if (/^image\//.test(f.type)) out.push(f); });
    if (!out.length) Array.prototype.forEach.call(dt.items || [], function (it) { if (it.kind === 'file' && /^image\//.test(it.type)) { var f = it.getAsFile(); if (f) out.push(f); } });
    return out;
  }
  function fuegeBilderEin(dateien) {
    if (!bearbeitbar() || LW.zustand.modus !== 'bearbeiten') { LW.ui.toast(LW.gesperrt() || 'Bilder einfügen geht nur im Modus «Bearbeiten».', 'hinweis'); return Promise.resolve(0); }
    var n = 0;
    return dateien.reduce(function (kette, f) {
      return kette.then(function () { return LW.medien.fuegeEin(f, f.name || 'Bild.png'); }).then(function (id) { if (id) n++; });
    }, Promise.resolve()).then(function () {
      if (n) LW.ui.toast((n === 1 ? 'Bild eingefügt.' : n + ' Bilder eingefügt.') + ' Doppelklick auf das Bild: Alternativtext schreiben.', 'ok');
      return n;
    }, function (err) { if (LW.ui.fehler) LW.ui.fehler('Das Bild liess sich nicht einfügen', err); else LW.ui.toast('Das Bild liess sich nicht einfügen.', 'fehler'); return n; });
  }
  function beiAblegen(e) {
    e.preventDefault();   // nie die Datei im Browser öffnen
    var bilder = bildDateien(e.dataTransfer);
    if (!bilder.length) return;
    /* Schreibmarke an die Stelle setzen, an der losgelassen wurde: das Bild kommt hinter diesen Absatz. */
    var r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
    var rEl = r && rahmenElVon(r.startContainer);
    if (rEl && rEl.isContentEditable) {
      var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(r);
      LW.zustand.seitenId = rEl.parentNode.getAttribute('data-seite');
    }
    fuegeBilderEin(bilder);
  }
  function beiEinfuegen(e) {
    var rEl = rahmenElVon(e.target);
    if (!rEl || !rEl.isContentEditable) return;
    e.preventDefault();
    var cd = e.clipboardData, html = cd.getData('text/html'), text = cd.getData('text/plain');
    /* SONST-Q05: Bild in der Zwischenablage (Bildschirmfoto, «Bild kopieren»). Nur wenn kein Text mitkommt: Word legt zum Text auch ein Vorschaubild bei. */
    var bilder = bildDateien(cd);
    if (bilder.length && !text.trim() && !(html && LW.textAus(LW.saeubern(html)).trim())) { fuegeBilderEin(bilder); return; }
    var wordHtml = /urn:schemas-microsoft-com:office:word|class=["']?Mso|mso-[a-z-]+:/i.test(html || '');   // Word (und Office) schreibt Stil nur an Stellen mit eigener Formatierung; bei anderen Quellen zählt nur, was dieses Werkzeug selbst kopiert hat (data-fmt)
    /* U2d: Tabellen werden echte Tabellen, ausser die Schreibmarke steht in einer Tabellenzelle (Entscheid 1: dann Text in diese Zelle, wie bisher) */
    var tabellen = !!html && /<table/i.test(html) && bearbeitbar() && !E.auswahl().inTabelle;
    var teile = html ? absaetzeAusHtml(html, wordHtml ? 'word' : 'eigene', tabellen) : text.split(/\r?\n/).filter(function (z, i, a) { return z !== '' || a.length === 1; }).map(LW.esc);
    if (!teile.length) return;
    var zuGross = teile.zuGross;
    var seitenId = rEl.parentNode.getAttribute('data-seite');
    E.syncAusDom();
    var a = E.auswahl(), inZelle = !!a.inTabelle, geteilt = false;
    if (!inZelle) {   // A13: Absätze über 20 000 Zeichen an Satzgrenzen in Stücke von höchstens ~5 000 teilen (in Zellen bleibt es ein Absatz)
      var neu = [];
      teile.forEach(function (h) { var s = typeof h === 'string' ? E._teileLangenAbsatz(h) : [h]; if (s.length > 1) geteilt = true; neu = neu.concat(s); });
      if (geteilt) teile = neu;
    }
    var p0 = blockElVon(window.getSelection().getRangeAt(0).startContainer);
    var vorl = (p0 && p0.getAttribute('data-vorlage')) || LW.rahmenVorlage({ rolle: rEl.getAttribute('data-rolle'), id: rEl.getAttribute('data-rahmen') });
    /* SONST-Q16 (Entscheid Auftraggeber): Nur der erste Absatz übernimmt die Vorlage der Stelle. Die übrigen bekommen deren Folgevorlage
       (Überschriften → «standard», wie nach Enter, K-05b); ohne Folgevorlage (Liste, Zitat …) bleibt es die gleiche Vorlage. */
    var folge = (LW.folgeVorlage && LW.folgeVorlage(LW.zustand.doc, vorl)) || vorl;
    /* U2d: Text vor der ersten Tabelle kommt wie bisher an die Schreibmarke; die Tabelle und alles danach stehen hinter dem Absatz mit der Schreibmarke */
    var ti = -1, anzahl = teile.filter(function (h) { return typeof h === 'string'; }).length;
    teile.forEach(function (h, i) { if (ti < 0 && typeof h !== 'string') ti = i; });
    var hinten = ti < 0 ? [] : teile.slice(ti);
    if (ti >= 0) teile = teile.slice(0, ti);
    if (teile.length === 1 || (inZelle && teile.length)) document.execCommand('insertHTML', false, teile.join('<br>'));
    else if (teile.length) document.execCommand('insertHTML', false, teile.map(function (h, i) { return '<p class="lw-b" data-vorlage="' + LW.esc(i ? folge : vorl) + '">' + (h || '<br>') + '</p>'; }).join(''));
    else if (hinten.length && !window.getSelection().getRangeAt(0).collapsed) document.execCommand('delete');   // Markierung wird ersetzt wie beim Text
    if (hinten.length) {
      var hier = blockElVon(window.getSelection().getRangeAt(0).startContainer), letzter = null, anfang = false;
      if (hier && hier.parentNode !== rEl) hier = null;
      hinten.forEach(function (h) {
        var k = typeof h === 'string' ? el('p', { class: 'lw-b', data: { vorlage: folge } }) : zeichneTabelle(h);
        if (typeof h === 'string') k.innerHTML = h || '<br>';
        if (hier) hier.after(k); else rEl.appendChild(k);
        hier = letzter = k;
      });
      if (letzter.tagName === 'TABLE') {   // Platz zum Weiterschreiben hinter der Tabelle, wie «Tabelle einfügen» (30-tabellen.js)
        var weiter = letzter.nextElementSibling;
        if (!weiter || weiter.tagName !== 'P') { weiter = el('p', { class: 'lw-b', data: { vorlage: LW.rahmenVorlage({ rolle: rEl.getAttribute('data-rolle'), id: rEl.getAttribute('data-rahmen') }) } }); weiter.innerHTML = '<br>'; letzter.after(weiter); }
        letzter = weiter; anfang = true;
      }
      var rg = document.createRange(), sl = window.getSelection();
      rg.selectNodeContents(letzter); rg.collapse(anfang);   // Schreibmarke im Absatz hinter der Tabelle, sonst am Ende des zuletzt eingefügten Absatzes
      sl.removeAllRanges(); sl.addRange(rg);
    }
    schmutzig[seitenId] = true;
    E.syncAusDom('Einfügen');   // ein einziger Rückgängig-Schritt, auch mit geteilten Absätzen und Tabellen
    if (geteilt) LW.ui.toast('Der eingefügte Text war sehr lang. Er steht jetzt in ' + anzahl + ' Absätzen, damit das Tippen flüssig bleibt. ⌘Z macht es rückgängig.', 'hinweis');
    if (zuGross) LW.ui.toast('Die Tabelle hat ' + zuGross.zeilen + ' Zeilen und ' + zuGross.spalten + ' Spalten. Als Tabelle eingefügt werden höchstens ' + LW.tabellen.maxZeilen + ' Zeilen und ' + LW.tabellen.maxSpalten + ' Spalten. Sie steht jetzt als Text da, je Zeile ein Absatz.', 'hinweis');
  }

  /* ---------- Anschluss an den Kern ---------- */
  var auswahlTimer = null;
  function start() {
    var b = seitenBehaelter();
    if (!b) return;
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false); } catch (e) { /* egal */ }
    b.addEventListener('keydown', beiTaste);
    b.addEventListener('beforeinput', function (e) { if (e.inputType === 'insertParagraph' && !komponiert && Object.keys(schmutzig).length) { if (absatzOffen) absatzJetzt(); else E.syncAusDom(); } });   // Getipptes vor dem Enter bleibt ein eigener Schritt «Tippen»
    b.addEventListener('input', beiEingabe);
    b.addEventListener('paste', beiEinfuegen);
    b.addEventListener('compositionstart', function () { komponiert = true; });
    b.addEventListener('compositionend', function (e) { komponiert = false; beiEingabe(e); });
    b.addEventListener('dblclick', function (e) {
      var fest = e.target.closest && e.target.closest('.lw-fest');
      if (fest) { e.preventDefault(); LW.melde('block-doppelklick', { blockId: fest.getAttribute('data-block'), typ: fest.getAttribute('data-typ') }); return; }
      var t = e.target.closest ? e.target : e.target.parentNode;
      if (!t || !t.closest) return;
      var kf = t.closest('.lw-kopfzeile, .lw-fusszeile'), fn = t.closest('.lw-fn-eintrag, span[data-lw-fn]'), rf = t.closest('span[data-lw-ref]'), ix = t.closest('span[data-lw-ix]');
      if (kf) { e.preventDefault(); LW.melde('kopffuss-doppelklick', { teil: kf.classList.contains('lw-kopfzeile') ? 'kopf' : 'fuss' }); }
      else if (fn) { e.preventDefault(); LW.melde('fussnote-doppelklick', { id: fn.getAttribute('data-fn') || fn.getAttribute('data-lw-fn') }); }
      else if (rf) { e.preventDefault(); LW.melde('verweis-doppelklick', { element: rf, ziel: rf.getAttribute('data-lw-ref') }); }
      else if (ix) { LW.melde('stichwort-doppelklick', { element: ix, begriff: ix.getAttribute('data-lw-ix') }); }
    });
    /* Sprünge: Verzeichniseintrag, Verweis, Sprung im Text. Im Modus «Bearbeiten» mit ⌘ oder Ctrl, sonst mit einfachem Klick. Links gehen nie von selbst auf. */
    b.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : e.target.parentNode;
      if (!t || !t.closest) return;
      var a = t.closest('a[href]');
      if (a) e.preventDefault();
      var mit = e.metaKey || e.ctrlKey || !bearbeitbar();
      if (!mit) return;
      var vz = t.closest('.lw-vz-eintrag[data-ziel]'), rf = t.closest('span[data-lw-ref]');
      var ziel = vz ? vz.getAttribute('data-ziel') : rf ? rf.getAttribute('data-lw-ref') : a && a.getAttribute('href').charAt(0) === '#' ? a.getAttribute('href').slice(1) : null;
      if (ziel) { e.preventDefault(); E.springeZu(ziel); return; }
      if (a) LW.melde('link-klick', { href: a.getAttribute('href'), element: a });
    });
    b.addEventListener('drop', beiAblegen);
    b.addEventListener('dragover', function (e) { e.preventDefault(); });
    b.addEventListener('focusin', function (e) {
      var rEl = rahmenElVon(e.target);
      if (rEl) { LW.zustand.seitenId = rEl.parentNode.getAttribute('data-seite'); LW.melde('auswahl'); }
    });
    b.addEventListener('mousedown', function (e) {
      var fest = e.target.closest && e.target.closest('.lw-fest');
      if (fest && fest.closest('.lw-rahmen[contenteditable]')) {   // festen Block als Ganzes auswählen
        var rEl = fest.closest('.lw-rahmen'); rEl.focus({ preventScroll: true });
        var rg = document.createRange(); rg.selectNode(fest);
        var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(rg);
        e.preventDefault();
      }
      var sEl = e.target.closest && e.target.closest('.lw-seite');
      if (sEl && LW.zustand.seitenId !== sEl.getAttribute('data-seite')) { LW.zustand.seitenId = sEl.getAttribute('data-seite'); LW.melde('auswahl'); }
    });
    document.addEventListener('selectionchange', function () {
      clearTimeout(auswahlTimer);
      var alt = b.querySelector('.lw-fest.ist-gewaehlt'), neu = festGewaehlt();
      if (alt && alt !== neu) alt.classList.remove('ist-gewaehlt');
      if (neu) neu.classList.add('ist-gewaehlt');
      auswahlTimer = setTimeout(function () { if (LW.zustand.ansicht === 'editor') LW.melde('auswahl'); }, 80);
    });
    LW.zustand.zoom = zoomGrenze(LW.ablage.gemerkt('zoom', 1));
    var fl = flaeche();
    if (fl && window.ResizeObserver) new ResizeObserver(folgeBreite).observe(fl);
    window.addEventListener('beforeprint', stoppeZoomLauf);
  }
  LW.an('start', start);
  LW.an('doc-geladen', function () { schmutzig = {}; LW.hinweise.leeren(); E.zeichne(); });
  LW.an('modus', function () { E.syncAusDom(); E.zeichne(); });
  LW.an('ansicht', function (a) { if (a !== 'editor') E.syncAusDom(); else setTimeout(function () { pruefeUeberlauf(); }, 50); });
  LW.an('doc-geaendert', function (d) {
    var nurSeiten = !d.kopf && Array.isArray(d.seitenIds) ? d.seitenIds : null;   // sonst alles
    if (d.ohneRendern) { planeUeberlauf(nurSeiten); return; }
    var m = E.merkeAuswahl(), fl = document.getElementById('lw-arbeitsflaeche'), oben = fl ? fl.scrollTop : 0;
    /* P1 (BUG-25): Steht der Fokus auf einem Knopf der Statusleiste, holt das Wiederherstellen der Auswahl ihn sonst in den Text.
       Nur dort: Ein Klick im Band oder in einer Leiste soll den Fokus wie bisher in den Text zurückgeben (Band mit Tastatur: 14-band.js mitFokus). */
    var fokus = document.activeElement, fokusHalten = fokus && fokus.closest && fokus.closest('#lw-status') ? fokus : null;
    if (d.kopf || !d.seitenIds) { E.zeichne(); if (fl) fl.scrollTop = oben; }
    else d.seitenIds.forEach(zeichneSeiteNeu);
    setzeVorlagenCss();
    if (!(d.marke && E.setzeAuswahl(d.marke))) E.setzeAuswahl(m);
    if (fokusHalten && fokusHalten.isConnected && document.activeElement !== fokusHalten) fokusHalten.focus({ preventScroll: true });
    planeUeberlauf(nurSeiten);
    if (d.kopf || !d.seitenIds) folgeBreite();   // neues Format: Das Blatt passt sich wieder an die Breite an
  });
  LW.an('ansicht', function (a) { if (a === 'editor') folgeBreite(); });
  window.addEventListener('beforeunload', function () { E.syncAusDom(); });
})();
