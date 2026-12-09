/* == 11-seiten.js: Seitenbereich links (Umschalter Seiten / Gliederung / Ziele, Seitenkarten, Lernziele, Fuss), Seiten anlegen, kopieren,
   löschen, sortieren (P6). Besitzer: Paket Seiten ==
   LW.seitenReiter.aktuell() -> 'seiten' | 'gliederung' | 'ziele'; LW.seitenReiter.zeige(name, { ohneMerken }); Ereignis 'sl-reiter' ({ name }).
   Die Gliederung selbst (#lw-nav) füllt 54-navigation.js. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  /* Seitenzahlen fuer Anzeigen (K-09; steht hier statt in 00-kern.js, das die Leitung für K-01 behält): ohne die Musterseiten der offenen Musteransicht.
     -> { n: Anzahl echter Seiten, nr: Nummer der Seite id unter den echten (1-basiert, 0 = fehlt oder Musterseite), muster: id ist eine Musterseite, mn: Anzahl Musterseiten, mnr: Nummer unter ihnen } */
  LW.seitenZaehlung = function (d, id) {
    var z = { n: 0, nr: 0, muster: false, mn: 0, mnr: 0 }; if (!d) return z;
    for (var i = 0; i < d.seiten.length; i++) {
      var s = d.seiten[i];
      if (s.musterSeite) { z.mn++; if (s.id === id) { z.muster = true; z.mnr = z.mn; } } else { z.n++; if (s.id === id) z.nr = z.n; }
    }
    return z;
  };
  function wort() { return LW.zustand.doc && LW.zustand.doc.art === 'praesentation' ? 'Folie' : 'Seite'; }
  function nurBearbeiten() { return LW.zustand.modus === 'bearbeiten' ? true : 'Nur im Modus «Bearbeiten» möglich.'; }

  /* ---------- kleine Vorschau ---------- */
  function miniHuelle(seite, breitePx) {   // leerer Platzhalter in der Grösse des Vorschaubilds
    var doc = LW.zustand.doc;
    var huelle = el('div', { class: 'lw-sl-mini', 'aria-hidden': 'true' });
    var f = breitePx / (doc.format.b * LW.MM);
    huelle.style.width = breitePx + 'px';
    huelle.style.height = Math.round(doc.format.h * LW.MM * f) + 'px';
    return huelle;
  }
  function miniFuelle(huelle, seite, breitePx) {
    var doc = LW.zustand.doc, f = breitePx / (doc.format.b * LW.MM);
    var s = E.rendereSeite(seite, { doc: E.gezeigtesDoc(), bearbeitbar: false });
    s.style.transform = 'scale(' + f + ')'; s.style.transformOrigin = '0 0'; s.style.pointerEvents = 'none';
    s.style.position = 'absolute'; s.style.left = '0'; s.style.top = '0'; s.style.boxShadow = 'none'; s.style.margin = '0';
    s.removeAttribute('data-seite'); s.setAttribute('data-mini', seite.id);
    Array.prototype.forEach.call(s.querySelectorAll('[data-block],[data-rahmen]'), function (k) { k.removeAttribute('data-block'); k.removeAttribute('data-rahmen'); });
    huelle.textContent = '';
    huelle.appendChild(s);
    return huelle;
  }
  function mini(seite, breitePx) { return miniFuelle(miniHuelle(seite, breitePx), seite, breitePx); }
  LW.seitenMini = mini;

  /* ---------- K-03d: Seiten im Textfluss ----------
     Im Dokument mit Textfluss (doc.fluss 'an', Hauptstory) folgt jede Seite dem Text: Der Anteil einer Seite ist, was ihr Hauptrahmen zeigt
     (rahmen.bloecke des verketteten Rahmens). Seiten ziehen ist dort gesperrt, Duplizieren und Löschen arbeiten am Anteil in der Story. */
  var FLUSS_SPERRE = 'Im Textfluss folgt die Seite dem Text. Verschiebe Absätze in der Gliederung.';   /* vorläufig, Entscheid David offen */
  function flussStory(doc) {
    var st = doc && doc.art === 'dokument' && doc.fluss === 'an' && LW.story && LW.story.hauptstory ? LW.story.hauptstory(doc) : null;
    return st || null;
  }
  function imFluss() { return !!flussStory(LW.zustand.doc); }
  function flussGrund() { return imFluss() ? FLUSS_SPERRE : null; }   /* vorläufig, Entscheid David offen */
  /* Hauptrahmen der Seite in der Hauptstory: { st, r } oder null (Seite ohne verketteten Haupttext) */
  function flussRahmen(doc, seite) {
    var st = flussStory(doc);
    if (!st || !seite) return null;
    var r = (seite.rahmen || []).filter(function (x) { return x.story === st.id && LW.story.ist(doc, x); })[0];
    return r ? { st: st, r: r } : null;
  }
  LW.seitenFluss = { sperre: FLUSS_SPERRE, imFluss: imFluss, rahmen: flussRahmen };

  /* ---------- Sortieren per Ziehen (für Liste und Sortier-Dialog) ---------- */
  function ziehbar(behaelter, selektor, beiAblage) {
    var gezogen = null;
    behaelter.addEventListener('dragstart', function (e) {
      var k = e.target.closest(selektor); if (!k) return;
      if (nurBearbeiten() !== true) { e.preventDefault(); ui.toast('Nur im Modus «Bearbeiten» möglich.', 'hinweis'); return; }
      if (imFluss()) { e.preventDefault(); ui.toast(FLUSS_SPERRE, 'hinweis'); return; }   /* vorläufig, Entscheid David offen */
      gezogen = k.getAttribute('data-seite');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', gezogen); } catch (err) { /* egal */ }
    });
    behaelter.addEventListener('dragover', function (e) {
      if (!gezogen) return;
      var k = e.target.closest(selektor); if (!k) return;
      e.preventDefault();
      Array.prototype.forEach.call(behaelter.querySelectorAll('.ist-ziel'), function (x) { x.classList.remove('ist-ziel'); });
      k.classList.add('ist-ziel');
    });
    behaelter.addEventListener('drop', function (e) {
      var k = e.target.closest(selektor);
      Array.prototype.forEach.call(behaelter.querySelectorAll('.ist-ziel'), function (x) { x.classList.remove('ist-ziel'); });
      if (!gezogen || !k) { gezogen = null; return; }
      e.preventDefault();
      var ziel = k.getAttribute('data-seite'), quelle = gezogen; gezogen = null;
      if (ziel !== quelle) beiAblage(quelle, ziel);
    });
    behaelter.addEventListener('dragend', function () {
      gezogen = null;
      Array.prototype.forEach.call(behaelter.querySelectorAll('.ist-ziel'), function (x) { x.classList.remove('ist-ziel'); });
    });
  }
  /* verschiebt Seite quelle an die Stelle von ziel */
  LW.seiteVerschieben = function (quelleId, zielIndex) {
    if (imFluss()) { ui.toast(FLUSS_SPERRE, 'hinweis'); return false; }   /* vorläufig, Entscheid David offen */
    return LW.aendern(wort() + ' verschieben', function (doc) {
      var von = LW.seitenNr(quelleId); if (von < 0) return;
      var s = doc.seiten.splice(von, 1)[0];
      doc.seiten.splice(Math.max(0, Math.min(doc.seiten.length, zielIndex)), 0, s);
    }, { seiten: [] });
  };
  function ablegen(quelle, ziel) { LW.seiteVerschieben(quelle, LW.seitenNr(ziel)); }

  /* ---------- Mehrere Seiten wählen (Nachbau Etappe 4) ----------
     Klick wählt eine; ⌘/Strg+Klick nimmt dazu oder weg; Umschalt+Klick oder Umschalt+Pfeil wählt den Bereich; ⌘/Strg+A alle.
     LW.seitenWahl() -> [ids] in Dokumentreihenfolge, die aktuelle Seite ist immer dabei. Ereignis 'seiten-wahl'. */
  var mehr = {}, anker = null;
  function alleIds() { var d = E.gezeigtesDoc(); return d ? d.seiten.map(function (s) { return s.id; }) : []; }
  LW.seitenWahl = function () {
    var akt = LW.zustand.seitenId, ids = alleIds().filter(function (id) { return id === akt || mehr[id]; });
    return ids.length ? ids : (akt ? [akt] : []);
  };
  LW.seitenWaehlen = function (ids) {
    var da = alleIds(); mehr = {};
    (ids || []).forEach(function (id) { if (da.indexOf(id) >= 0) mehr[id] = 1; });
    markiereAktuell(); LW.melde('seiten-wahl', { ids: LW.seitenWahl() });
  };
  function waehleBereich(vonId, bisId) {
    var da = alleIds(), a = da.indexOf(vonId), b = da.indexOf(bisId); if (a < 0 || b < 0) return;
    mehr = {}; da.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(function (id) { mehr[id] = 1; });
  }

  /* ---------- Liste links ---------- */
  var listeEl = null;
  function rolle() { var r = listeEl && listeEl.parentNode; return r && r.classList.contains('lw-sb-rolle') ? r : listeEl; }   // die Liste scrollt in #lw-sl-rolle
  /* Titel einer Seite: ihre erste Überschrift (bei Folien der Folientitel), sonst der Anfang ihres ersten Textes. */
  function seitenTitel(s, ersteUeberschrift) {
    if (ersteUeberschrift[s.id]) return ersteUeberschrift[s.id];
    var t = '';
    if (s.lp) {   /* Lernpfad-Seite: erste Überschrift des Studios, sonst ihr Name im Studio */
      var r0 = (s.rahmen || [])[0], h = r0 && (r0.bloecke || []).filter(function (b) { return b.art === 'heading'; })[0];
      try { t = h && LW.lpZeichner ? String(LW.lpZeichner.klartext(h) || '').replace(/\s+/g, ' ').trim() : ''; } catch (e) { t = ''; }
      if (!t) t = s.lp.label || '';
      return t.length > 80 ? t.slice(0, 79) + '…' : t;
    }
    (s.rahmen || []).some(function (r) {
      return (r.bloecke || []).some(function (b) {
        if (typeof b.html !== 'string') return false;
        t = LW.textAus(b.html).replace(/\s+/g, ' ').trim();
        return !!t;
      });
    });
    return t.length > 80 ? t.slice(0, 79) + '…' : t;
  }
  /* Seitenart: der Name des Layouts («Textseite», «Titel und Inhalt», …). */
  function seitenArt(s, doc) { if (s.lp && s.lp.label) return s.lp.label; var l = LW.layout(doc, s.layout); return l ? l.name : wort(); }
  function hinweiseJeSeite() { var m = {}; (LW.hinweise.alle() || []).forEach(function (h) { m[h.seitenId] = 1; }); return m; }
  function eintrag(s, i, doc, ersteUeberschrift, hinweisSeiten, wahl) {
    wahl = wahl || LW.seitenWahl(); var viele = !!mehr[s.id] && wahl.length > 1;
    var voll = !!(hinweisSeiten || hinweiseJeSeite())[s.id];
    var titel = seitenTitel(s, ersteUeberschrift), art = seitenArt(s, doc), folie = doc.art === 'praesentation';
    /* K-09: Musterseiten der offenen Musteransicht zählen nicht mit: Nummer unter den echten Seiten, Musterseiten heissen «Muster» */
    var z = LW.seitenZaehlung ? LW.seitenZaehlung(doc, s.id) : { nr: i + 1 };
    var nrText = z.muster ? 'M' : String(z.nr || i + 1), nrWort = z.muster ? 'Muster «' + (LW.muster ? LW.muster.name(doc, s.musterSeite) : s.musterSeite) + '»' : wort() + ' ' + (z.nr || i + 1);
    if (z.muster) art = 'Musterseite';
    var e = el('button', {
      type: 'button', class: 'lw-sl-eintrag', draggable: 'true', data: { seite: s.id },
      'aria-current': LW.zustand.seitenId === s.id ? 'true' : null,
      'data-gewaehlt': viele ? 'true' : null,
      'aria-label': nrWort + (titel ? ': ' + titel : '') + ', ' + art + (voll ? ', mit Hinweis' : '') + (viele ? ', gewählt' : '')
    }, [el('span', { class: 'lw-sl-nr', text: nrText }), listenMini(s, folie ? 128 : 42),
      el('span', { class: 'lw-sl-text' }, [
        el('strong', { class: 'lw-sl-titel' + (titel ? '' : ' lw-sl-titel--leer'), text: titel || 'Ohne Titel' }),
        el('small', { class: 'lw-sl-name', text: art })]),
      voll ? el('span', { class: 'lw-sl-warn', title: 'Hinweis auf dieser ' + wort() }, ui.sym('warnung')) : null]);
    /* A4: sichtbarer Knopf «⋯» neben der Karte (bei Hover, Fokus und auf der aktiven Karte), öffnet dasselbe Menü wie der Rechtsklick.
       Karte und Knopf liegen nebeneinander in .lw-sl-karte (ein Knopf darf nicht in einem Knopf stehen); data-seite steht an beiden. */
    var mehrK = el('button', { type: 'button', class: 'lw-sl-mehr lw-w', 'aria-label': 'Aktionen für ' + wort() + ' ' + (i + 1), 'aria-haspopup': 'menu', 'data-tipp': 'Aktionen', 'data-tipp-lage': 'oben' }, ui.sym('mehr'));
    return el('div', { class: 'lw-sl-karte', data: { seite: s.id } }, [e, mehrK]);
  }
  function karteVon(w) { return w ? w.querySelector('.lw-sl-eintrag') : null; }   // Karte (Knopf) in der Hülle .lw-sl-karte
  function nachbar(k, d) { var w = k.parentNode, n = w && (d > 0 ? w.nextElementSibling : w.previousElementSibling); return karteVon(n); }
  /* Vorschaubilder: nur für sichtbare Einträge (IntersectionObserver auf der scrollenden Liste, mit Vorlauf), gemerkt je Seiten-id. */
  var miniCache = {}, miniBeob = null, miniAlt = [], miniTimer = null;
  function miniLeeren() { miniCache = {}; miniAlt = []; if (miniBeob) { miniBeob.disconnect(); } }
  function miniBeobachter() {
    var r = rolle();
    if (miniBeob && miniBeob.__wurzel === r) return miniBeob;
    if (miniBeob) miniBeob.disconnect();
    if (typeof IntersectionObserver !== 'function') return null;
    miniBeob = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.getAttribute('data-mini-id'), c = miniCache[id];
        miniBeob.unobserve(en.target);
        if (!c || c.gueltig) return;
        var d = E.gezeigtesDoc(), s = d && d.seiten.filter(function (x) { return x.id === id; })[0];
        if (!s) return;
        try { miniFuelle(c.huelle, s, c.b); c.gueltig = true; } catch (e) { console.error('LW Seitenvorschau', e); }
      });
    }, { root: r, rootMargin: '400px 0px' });
    miniBeob.__wurzel = r;
    return miniBeob;
  }
  function listenMini(s, b) {
    var c = miniCache[s.id];
    if (!c || c.b !== b) {
      c = miniCache[s.id] = { huelle: miniHuelle(s, b), b: b, gueltig: false };
      c.huelle.setAttribute('data-mini-id', s.id);
    }
    if (!c.gueltig) { var o = miniBeobachter(); if (o) o.observe(c.huelle); else { miniFuelle(c.huelle, s, b); c.gueltig = true; } }
    return c.huelle;
  }
  function miniUngueltig(ids) {   // geänderte Seiten: altes Bild bleibt stehen, wird nach kurzer Pause (falls sichtbar) neu gezeichnet
    ids.forEach(function (id) { var c = miniCache[id]; if (c) { c.gueltig = false; if (miniAlt.indexOf(id) < 0) miniAlt.push(id); } });
    clearTimeout(miniTimer);
    miniTimer = setTimeout(function () {
      var o = miniBeobachter(), l = miniAlt; miniAlt = [];
      l.forEach(function (id) { var c = miniCache[id]; if (c && !c.gueltig && c.huelle.isConnected) { if (o) { o.unobserve(c.huelle); o.observe(c.huelle); } } });
    }, 250);
  }
  function zeichneListe() {
    if (!listeEl) return;
    var doc = LW.zustand.doc, r = rolle(), oben = r.scrollTop;
    offen = null; clearTimeout(listenTimer); hwStand = Object.keys(hinweiseJeSeite()).sort().join('|');
    if (miniBeob) miniBeob.disconnect();
    listeEl.textContent = '';
    if (!doc) { listeEl.classList.remove('lw-sl--praes'); miniCache = {}; return; }
    listeEl.classList.toggle('lw-sl--praes', doc.art === 'praesentation');
    var gezeigt = E.gezeigtesDoc(), erste = ersteUeberschriften(gezeigt);   // im Modus «Lernende»: die Lernendenfassung
    var ids = {}; gezeigt.seiten.forEach(function (s) { ids[s.id] = 1; });
    Object.keys(miniCache).forEach(function (id) { if (!ids[id]) delete miniCache[id]; });
    var frag = document.createDocumentFragment(), hw = hinweiseJeSeite(), wahl = LW.seitenWahl();
    gezeigt.seiten.forEach(function (s, i) { frag.appendChild(eintrag(s, i, gezeigt, erste, hw, wahl)); });
    listeEl.appendChild(frag);
    r.scrollTop = oben;
  }
  function ersteUeberschriften(gezeigt) {
    var erste = {};
    ((LW.dossier.index(gezeigt) || {}).ueberschriften || []).forEach(function (u) { if (!erste[u.seitenId]) erste[u.seitenId] = u.text; });
    return erste;
  }
  /* nur die Einträge der geänderten Seiten erneuern; false, wenn sich Anzahl oder Reihenfolge geändert hat */
  function aktualisiereEintraege(ids) {
    var gezeigt = E.gezeigtesDoc(), k = listeEl.children;
    if (!gezeigt || k.length !== gezeigt.seiten.length) return false;
    for (var i = 0; i < k.length; i++) if (k[i].getAttribute('data-seite') !== gezeigt.seiten[i].id) return false;
    var erste = ersteUeberschriften(gezeigt), hw = hinweiseJeSeite(), wahl = LW.seitenWahl();
    ids.forEach(function (id) {
      var j = -1; for (var q = 0; q < gezeigt.seiten.length; q++) if (gezeigt.seiten[q].id === id) j = q;
      if (j < 0) return;
      var alt = k[j], neu = eintrag(gezeigt.seiten[j], j, gezeigt, erste, hw, wahl);
      var fa = document.activeElement, ziel = null;
      if (fa && alt.contains(fa)) ziel = fa.classList.contains('lw-sl-mehr') ? neu.querySelector('.lw-sl-mehr') : karteVon(neu);
      listeEl.replaceChild(neu, alt);
      if (ziel) { try { ziel.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
    });
    return true;
  }
  var offen = null;   // ausstehende Änderung: { alles: bool, ids: { id: 1 } }
  function arbeiteListe() {
    var o = offen; offen = null; clearTimeout(listenTimer);
    if (!listeEl || !o) return;
    var ids = Object.keys(o.ids);
    if (ids.length) miniUngueltig(ids);   // geänderte Seiten: Bild neu, auch wenn die ganze Liste neu gebaut wird
    if (o.alles || !ids.length || !LW.zustand.doc || !aktualisiereEintraege(ids)) zeichneListe();
  }
  /* ids: geänderte Seiten (Array) oder null = alles neu (Vorschaubilder verwerfen); sofort: ohne Pause */
  function meldeListe(ids, sofort, bilderBehalten) {
    if (!offen) offen = { alles: false, ids: {} };
    if (ids === null || ids === undefined) { offen.alles = true; if (!bilderBehalten) miniLeeren(); }
    else ids.forEach(function (id) { offen.ids[id] = 1; });
    clearTimeout(listenTimer);
    if (sofort) arbeiteListe(); else listenTimer = setTimeout(arbeiteListe, 250);
  }
  function markiereAktuell() {
    if (!listeEl) return;
    var wahl = LW.seitenWahl(), viele = wahl.length > 1;
    Array.prototype.forEach.call(listeEl.children, function (w, i) {
      var k = karteVon(w); if (!k) return;
      var id = w.getAttribute('data-seite'), gew = viele && wahl.indexOf(id) >= 0;
      if (id === LW.zustand.seitenId) k.setAttribute('aria-current', 'true'); else k.removeAttribute('aria-current');
      if (gew) k.setAttribute('data-gewaehlt', 'true'); else k.removeAttribute('data-gewaehlt');
      var alt = k.getAttribute('aria-label') || '', neu = alt.replace(/, gewählt$/, '') + (gew ? ', gewählt' : ''); if (neu !== alt) k.setAttribute('aria-label', neu);   // nur schreiben, wenn anders
    });
  }
  var listenTimer = null;
  var hwStand = null;
  function planeListe() {
    var s = Object.keys(hinweiseJeSeite()).sort().join('|');
    if (s === hwStand && listeEl && listeEl.children.length) return;   // gleiche Hinweis-Symbole: nichts zu tun
    meldeListe(null, false, true);
  }

  function seitenMenu(x, y, id) {
    var i = LW.seitenNr(id), n = LW.zustand.doc.seiten.length, g = nurBearbeiten();
    var wahl = LW.seitenWahl();
    if (wahl.length > 1 && wahl.indexOf(id) >= 0) {   // mehrere gewählt: Befehle für alle
      var ein = [];
      if (LW.zustand.doc.art === 'praesentation' && LW.befehle['folien.layout']) ein.push({ text: 'Layout für ' + wahl.length + ' Folien …', aktion: function () { LW.fuehreAus('folien.layout'); }, gesperrt: g === true ? null : g });
      ein.push({ text: wahl.length + ' ' + wort() + 'n löschen', aktion: function () { LW.fuehreAus('seite.loeschen'); }, gesperrt: g !== true ? g : wahl.length >= n ? 'Mindestens eine ' + wort() + ' muss bleiben.' : null });
      ein.push('trenner'); ein.push({ text: 'Auswahl aufheben', aktion: function () { LW.seitenWaehlen([]); } });
      ui.menu(x, y, ein); return;
    }
    ui.menu(x, y, [
      { text: 'Neue ' + wort() + ' danach', aktion: function () { LW.zustand.seitenId = id; LW.fuehreAus('seite.neu'); }, gesperrt: g === true ? null : g },
      { text: 'Duplizieren', aktion: function () { LW.zustand.seitenId = id; LW.fuehreAus('seite.duplizieren'); }, gesperrt: g === true ? null : g },
      'trenner',
      { text: 'Nach oben', kuerzel: '⌥↑', aktion: function () { LW.seiteVerschieben(id, i - 1); }, gesperrt: g !== true ? g : flussGrund() || (i === 0 ? 'Ist schon die erste.' : null) },
      { text: 'Nach unten', kuerzel: '⌥↓', aktion: function () { LW.seiteVerschieben(id, i + 1); }, gesperrt: g !== true ? g : flussGrund() || (i === n - 1 ? 'Ist schon die letzte.' : null) },
      'trenner',
      { text: 'Löschen', aktion: function () { LW.zustand.seitenId = id; LW.fuehreAus('seite.loeschen'); }, gesperrt: g !== true ? g : n === 1 ? 'Die letzte ' + wort() + ' kann nicht gelöscht werden.' : null }
    ]);
  }

  /* ---------- Befehle ---------- */
  /* doc: das Dokument, in das die Kopie kommt (Fussnoten der Kopie bekommen dort einen eigenen Text). Nur in LW.aendern aufrufen. */
  function kopieMitNeuenIds(seite, doc) {
    var s = JSON.parse(JSON.stringify(seite)), alle = [];
    s.id = LW.neueId('s');
    var rk = {};
    s.rahmen.forEach(function (r) { var n = LW.neueId('r'); rk[r.id] = n; r.id = n; (r.bloecke || []).forEach(function (b) { alle.push(b); }); });
    var bk = LW.dossier.neueIds(alle, doc);
    LW.animationenNachfuehren(s, rk, bk);
    Object.defineProperty(s, 'blockKarte', { value: bk, enumerable: false, writable: true });   // Runde 7: Anker der Kopie auf die kopierten Absätze (13i-anker.js), siehe seite.duplizieren
    return s;
  }
  /* K-03d: Seite im Textfluss duplizieren. Die Kopie s (kopieMitNeuenIds) bekommt einen Hauptrahmen in der Kette direkt hinter dem
     der Quelle; der Anteil der Quelle wird als neue Blöcke (neue Ids) direkt hinter ihrem Anteil in die Story eingefügt, der erste mit
     Seitenumbruch davor. Nur in LW.aendern aufrufen. */
  function flussAnteilKopieren(doc, quelle, s, fl) {
    var st = fl.st, an = fl.r.bloecke.slice(), pos = quelle.rahmen.indexOf(fl.r), h = s.rahmen[pos];
    var t = LW.fluss && LW.fluss.teil ? LW.fluss.teil(st.id, fl.r.id, st) : null;
    var von = an.length ? st.bloecke.indexOf(an[0]) : -1;
    if (von < 0) von = t ? t[0] : st.bloecke.length;
    var kopie = an.map(function (b) { return JSON.parse(JSON.stringify(b)); });
    if (LW.dossier) { var kk = LW.dossier.neueIds(kopie, doc); if (s.blockKarte) Object.keys(kk).forEach(function (k) { s.blockKarte[k] = kk[k]; }); }   // Runde 7: Karte für die Anker der Kopie
    if (kopie.length && !LW.umbruch(doc, kopie[0]).seiteVorher) {
      var u = {}; Object.keys(kopie[0].umbruch || {}).forEach(function (k) { u[k] = kopie[0].umbruch[k]; });
      u.seiteVorher = true; u.ausFluss = true; kopie[0].umbruch = u;
    }
    Array.prototype.splice.apply(st.bloecke, [von + an.length, 0].concat(kopie));
    delete h.bloecke; h.story = st.id;
    st.rahmen.splice(st.rahmen.indexOf(fl.r.id) + 1, 0, h.id);
    if (LW.fluss && LW.fluss.ungueltig) LW.fluss.ungueltig(st.id, h.id, kopie.length);   // die Kopie zeigt diese Blöcke; neu verteilen
  }
  /* K-03d: Seiten im Textfluss löschen = ihren Anteil aus der Story nehmen (nach Rückfrage); andere Objekte gehen mit der Seite wie bisher.
     ids: gewählte Seiten. Gibt true zurück, wenn gefragt wird. */
  function flussLoeschen(ids) {
    var doc = LW.zustand.doc, st = flussStory(doc), rahmenIds = [];
    ids.forEach(function (sid) { var f = flussRahmen(doc, doc.seiten[LW.seitenNr(sid)]); if (f) rahmenIds.push(f.r.id); });
    if (!st.rahmen.some(function (rid) { return rahmenIds.indexOf(rid) < 0; })) { ui.toast('Mindestens eine ' + wort() + ' mit Text muss bleiben.', 'hinweis'); return false; }
    var erste = Math.min.apply(null, ids.map(function (x) { return LW.seitenNr(x); }));
    var text = (ids.length > 1 ? ids.length + ' ' + wort() + 'n werden' : 'Diese ' + wort() + ' wird') + ' mit ihrem Text gelöscht. Der Text der folgenden ' + wort() + 'n rückt nach. Mit ⌘Z holst du alles zurück.';
    ui.frage(ids.length > 1 ? ids.length + ' ' + wort() + 'n löschen?' : wort() + ' löschen?', text, 'Löschen', 'sperre').then(function (ja) {
      if (!ja || LW.zustand.doc !== doc) return;
      var ok = LW.aendern(ids.length > 1 ? ids.length + ' ' + wort() + 'n löschen' : wort() + ' löschen', function (d) {
        var weg = {}, fl = [];
        ids.forEach(function (sid) {
          var f = flussRahmen(d, d.seiten[LW.seitenNr(sid)]); if (!f) return;
          fl.push(f.r.id); f.r.bloecke.slice().forEach(function (b) { weg[b.id] = 1; });
        });
        var hs = flussStory(d);
        hs.bloecke = hs.bloecke.filter(function (b) { return !weg[b.id]; });
        fl.forEach(function (rid) { LW.story.rahmenEntfernt(d, rid); });   // raus aus der Kette (die Blöcke sind schon aus der Story)
        d.seiten = d.seiten.filter(function (s) { return ids.indexOf(s.id) < 0; });
        if (LW.dossier) LW.dossier.raeumeFussnoten(d);
      }, { seiten: ids });
      var dd = LW.zustand.doc; LW.zustand.seitenId = dd.seiten[Math.min(erste, dd.seiten.length - 1)].id;
      LW.seitenWaehlen([]); E.zeige(LW.zustand.seitenId);
      if (ok) geloescht(ids.length > 1 ? ids.length + ' ' + wort() + 'n gelöscht.' : wort() + ' gelöscht.');
    });
    return true;
  }
  /* Textfluss: «Neue Seite» = leerer Absatz mit «Seitenumbruch davor» nach dem Absatz mit der Schreibmarke (blockId) oder, ohne Schreibmarke
     in einem Fluss-Rahmen der Seite seiteId, am Ende ihres Anteils. Nur innerhalb von LW.aendern. -> Id des neuen Absatzes oder null. */
  LW.flussNeueSeite = function (doc, blockId, seiteId) {
    var st = flussStory(doc), rahmen = null, index = 0, si, ri, bi;
    if (!st) return null;
    function imFlussRahmen(r) { return r.story === st.id && LW.story.ist(doc, r); }
    for (si = 0; blockId && !rahmen && si < doc.seiten.length; si++) {
      var rl = doc.seiten[si].rahmen || [];
      for (ri = 0; ri < rl.length; ri++) {
        if (!imFlussRahmen(rl[ri])) continue;
        var ab = LW.rahmenBloecke(rl[ri], doc);
        for (bi = 0; bi < ab.length; bi++) if (ab[bi].id === blockId) { rahmen = rl[ri]; index = bi + 1; break; }
        if (rahmen) break;
      }
    }
    if (!rahmen) {
      var sn = LW.seitenNr(seiteId), f = flussRahmen(doc, doc.seiten[sn < 0 ? doc.seiten.length - 1 : sn]);
      if (!f) return null;
      rahmen = f.r; index = LW.rahmenBloecke(rahmen, doc).length;
    }
    var b = LW.neuerBlock('standard'); b.umbruch = { seiteVorher: true };
    var nb = LW.rahmenBloecke(rahmen, doc).slice(); nb.splice(index, 0, b); rahmen.bloecke = nb;   // Story-sicher: verkettete Rahmen liefern eine eingefrorene Ansicht
    return b.id;
  };
  LW.befehl('seite.neu', { titel: 'Neue Seite oder Folie', aktiv: nurBearbeiten, ausfuehren: function (layout) {
    var neuId = null;
    if (imFluss()) {   // Textfluss: ein Seitenumbruch an der Schreibmarke, die Seite entsteht beim Verteilen
      var au = E.auswahl && E.auswahl(), bid = au && au.blockIds && au.blockIds.length ? au.blockIds[au.blockIds.length - 1] : null, sid = (au && au.seitenId) || LW.zustand.seitenId;
      if (E.syncAusDom) E.syncAusDom();
      var ok = LW.aendern('Neue Seite', function (doc) { neuId = LW.flussNeueSeite(doc, bid, sid); if (!neuId) throw new Error('Keine Textstelle für die neue Seite gefunden.'); });
      var f = ok !== false && neuId ? LW.block(neuId) : null, von = f ? f.seite.id : null, versuch = 0;
      /* Die Seite entsteht erst beim Verteilen (kurz nach dem Ändern): warten, bis der Absatz auf seiner eigenen Seite steht, dann dorthin und Schreibmarke setzen */
      (function hin() {
        if (!neuId) return;
        var g = LW.block(neuId), se = g && E.seiteEl(g.seite.id), be = se && se.querySelector('[data-block="' + neuId + '"]');
        if (g && be && (g.seite.id !== von || versuch >= 12)) { E.zeige(g.seite.id, neuId); var ce = be.closest('[contenteditable]') || be; if (ce.focus) ce.focus(); try { var rg = document.createRange(); rg.selectNodeContents(be); rg.collapse(true); var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(rg); } catch (e) {} return; }
        if (versuch++ < 12) setTimeout(hin, 80);
      })();
      return neuId;
    }
    LW.aendern('Neue ' + wort(), function (doc) {
      var s = LW.neueSeite(doc, typeof layout === 'string' ? layout : null), i = LW.seitenNr(LW.zustand.seitenId);
      doc.seiten.splice(i < 0 ? doc.seiten.length : i + 1, 0, s); neuId = s.id;
    });
    if (neuId) { E.zeige(neuId); var r = E.seiteEl(neuId).querySelector('.lw-rahmen[contenteditable]'); if (r) r.focus(); }
    return neuId;
  } });
  LW.befehl('seite.duplizieren', { titel: 'Seite oder Folie duplizieren', aktiv: nurBearbeiten, ausfuehren: function () {
    var id = LW.zustand.seitenId, neuId = null;
    LW.aendern(wort() + ' duplizieren', function (doc) {
      var i = LW.seitenNr(id); if (i < 0) return;
      var s = kopieMitNeuenIds(doc.seiten[i], doc), fl = flussRahmen(doc, doc.seiten[i]);
      if (fl) flussAnteilKopieren(doc, doc.seiten[i], s, fl);   // K-03d: Textfluss: der Text der Seite wird mit kopiert und folgt ihr
      if (LW.verankerung) LW.verankerung.kopieNachfuehren(s, s.blockKarte);   // Runde 7: verankerte Objekte der Kopie hängen an den kopierten Absätzen
      doc.seiten.splice(i + 1, 0, s); neuId = s.id;
    }, { seiten: [id] });
    if (neuId) E.zeige(neuId);
    return neuId;
  } });
  /* B3: Meldung mit Knopf «Rückgängig» (Baustein ui.geloescht aus dem Kern); ohne ihn wie bisher mit Hinweis auf das Tastenkürzel. */
  function geloescht(text) { if (ui.geloescht) ui.geloescht(text); else ui.toast(text + ' Mit ⌘Z holst du sie zurück.', 'ok'); }
  LW.befehl('seite.loeschen', { titel: 'Seite oder Folie löschen', aktiv: function () {
    var g = nurBearbeiten(); if (g !== true) return g;
    return LW.zustand.doc && LW.zustand.doc.seiten.length > 1 ? true : 'Die letzte ' + wort() + ' kann nicht gelöscht werden.';
  }, ausfuehren: function () {
    var id = LW.zustand.seitenId, i = LW.seitenNr(id);
    if (i < 0) return false;
    var viele = LW.seitenWahl();
    if (imFluss() && viele.some(function (x) { return flussRahmen(LW.zustand.doc, LW.zustand.doc.seiten[LW.seitenNr(x)]); })) {
      if (viele.length >= LW.zustand.doc.seiten.length) { ui.toast('Mindestens eine ' + wort() + ' muss bleiben. Hebe die Auswahl für eine auf.', 'hinweis'); return false; }
      return flussLoeschen(viele);   // K-03d
    }
    if (viele.length > 1) {   // mehrere gewählt: alle in einem Schritt
      if (viele.length >= LW.zustand.doc.seiten.length) { ui.toast('Mindestens eine ' + wort() + ' muss bleiben. Hebe die Auswahl für eine auf.', 'hinweis'); return false; }
      var erste = Math.min.apply(null, viele.map(function (x) { return LW.seitenNr(x); }));
      var okV = LW.aendern(viele.length + ' ' + wort() + 'n löschen', function (doc) { doc.seiten = doc.seiten.filter(function (s) { return viele.indexOf(s.id) < 0; }); if (LW.dossier) LW.dossier.raeumeFussnoten(doc); }, { seiten: viele });
      var dd = LW.zustand.doc; LW.zustand.seitenId = dd.seiten[Math.min(erste, dd.seiten.length - 1)].id;
      LW.seitenWaehlen([]); E.zeige(LW.zustand.seitenId);
      if (okV) geloescht(viele.length + ' ' + wort() + 'n gelöscht.');   // «Rückgängig» nur, wenn der Schritt wirklich entstand (sonst nähme er einen fremden zurück)
      return true;
    }
    var okE = LW.aendern(wort() + ' löschen', function (doc) { doc.seiten.splice(i, 1); if (LW.dossier) LW.dossier.raeumeFussnoten(doc); }, { seiten: [id] });
    var d = LW.zustand.doc; LW.zustand.seitenId = d.seiten[Math.min(i, d.seiten.length - 1)].id;
    E.zeige(LW.zustand.seitenId);
    if (okE) geloescht(wort() + ' gelöscht.');
    return true;
  } });
  LW.befehl('seite.hoch', { titel: 'Seite nach oben', kuerzel: '⌥↑', aktiv: function () { var g = nurBearbeiten(); return g !== true ? g : flussGrund() || true; }, ausfuehren: function () { var i = LW.seitenNr(LW.zustand.seitenId); if (i > 0) LW.seiteVerschieben(LW.zustand.seitenId, i - 1); } });
  LW.befehl('seite.runter', { titel: 'Seite nach unten', kuerzel: '⌥↓', aktiv: function () { var g = nurBearbeiten(); return g !== true ? g : flussGrund() || true; }, ausfuehren: function () { var i = LW.seitenNr(LW.zustand.seitenId); if (i >= 0 && i < LW.zustand.doc.seiten.length - 1) LW.seiteVerschieben(LW.zustand.seitenId, i + 1); } });

  /* P6: Sortier-Übersicht */
  LW.befehl('seiten.sortieren', { titel: 'Seiten sortieren', funktion: 'P6', aktiv: function () { if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.'; var g = nurBearbeiten(); return g !== true ? g : flussGrund() || true; }, ausfuehren: function () {
    var raster = el('div', { class: 'lw-sortier-raster' });
    function fuelle() {
      raster.textContent = '';
      LW.zustand.doc.seiten.forEach(function (s, i) {
        var n = LW.zustand.doc.seiten.length;
        raster.appendChild(el('div', { class: 'lw-sortier-karte', draggable: 'true', data: { seite: s.id } }, [
          mini(s, 180),
          el('div', { class: 'lw-sortier-fuss' }, [
            el('span', { class: 'lw-sl-nr', text: String(i + 1) }),
            (function () { var b = ui.symbolknopf('pfeil-links', 'Nach vorn', function () { LW.seiteVerschieben(s.id, i - 1); fuelle(); }); if (i === 0) b.setAttribute('aria-disabled', 'true'); return b; })(),
            (function () { var b = ui.symbolknopf('pfeil-rechts', 'Nach hinten', function () { LW.seiteVerschieben(s.id, i + 1); fuelle(); }); if (i === n - 1) b.setAttribute('aria-disabled', 'true'); return b; })()
          ])
        ]));
      });
    }
    fuelle();
    ziehbar(raster, '.lw-sortier-karte', function (q, z) { ablegen(q, z); fuelle(); });
    ui.dialog({ titel: wort() + 'n sortieren', breite: 900, klasse: 'lw-dialog--sortieren',
      inhalt: el('div', {}, [el('p', { text: 'Zieh eine ' + wort() + ' an die neue Stelle oder nimm die Pfeile. Jede Änderung kannst du rückgängig machen.' }), raster]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
  } });
  LW.funktionEcht('P6', 'seiten.sortieren');

  /* ---------- Umschalter Seiten / Gliederung / Suchen / Ziele (O-09) ---------- */
  var REITER = [
    { id: 'seiten', text: 'Seiten', symbol: 'seite', feld: 'lw-seitenliste' },
    { id: 'gliederung', text: 'Gliederung', symbol: 'gliederung', feld: 'lw-nav' },
    { id: 'suchen', text: 'Suchen', symbol: 'suche', feld: 'lw-suchen' },
    { id: 'ziele', text: 'Ziele', symbol: 'ziel', feld: 'lw-ziele' }
  ];
  var reiterEl = null, aktReiter = 'seiten', tippEl = null, neuKnopf = null, vorlageKnopf = null, zieleEl = null, zieleSig = null;
  function reiterKnopf(id) { return reiterEl ? reiterEl.querySelector('[data-reiter="' + id + '"]') : null; }
  function baueReiter() {
    reiterEl = document.getElementById('lw-sl-reiter');
    zieleEl = document.getElementById('lw-ziele');
    if (!reiterEl) return;
    /* O-09: Behälter #lw-suchen per JS in #lw-sl-rolle anlegen (Gerüst 20-geruest.html bleibt unberührt) */
    var rolleEl = document.getElementById('lw-sl-rolle');
    if (rolleEl && !document.getElementById('lw-suchen')) {
      rolleEl.appendChild(el('div', { id: 'lw-suchen', hidden: '' }));
    }
    reiterEl.setAttribute('aria-label', 'Seiten, Gliederung, Suchen, Ziele');
    REITER.forEach(function (r) {
      var k = el('button', { type: 'button', role: 'tab', id: 'lw-sl-reiter-' + r.id, 'aria-selected': 'false', 'aria-controls': r.feld, tabindex: '-1',
        'data-tipp': r.text, 'aria-label': r.text,
        data: { reiter: r.id }, on: { click: function () { zeigeReiter(r.id); } } }, [ui.sym(r.symbol), el('span', { class: 'lw-sl-reiter-wort', text: r.text })]);
      if (r.id === 'gliederung') k.setAttribute('data-knopf', 'nav-auf');   // der frühere Schalter «Navigation»
      reiterEl.appendChild(k);
    });
    verbindeFelder();
    reiterEl.addEventListener('keydown', function (e) {
      var k = e.target.closest('[data-reiter]'); if (!k) return;
      var ids = REITER.map(function (r) { return r.id; }), i = ids.indexOf(k.getAttribute('data-reiter')), j = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % ids.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i + ids.length - 1) % ids.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = ids.length - 1;
      if (j < 0 || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault(); zeigeReiter(ids[j]); reiterKnopf(ids[j]).focus();
    });
  }
  /* C9: Alle drei Inhalte sind Reiterinhalte (tabpanel), benannt durch ihren Reiter. #lw-nav bekommt von 54-navigation.js die Rolle
     «navigation»; sie wird hier zu «tabpanel», damit Reiter und Inhalt zusammengehören (die Benennung «Gliederung» kommt vom Reiter). */
  function verbindeFelder() {
    REITER.forEach(function (r) {
      var feld = document.getElementById(r.feld); if (!feld) return;
      if (feld.getAttribute('role') !== 'tabpanel') feld.setAttribute('role', 'tabpanel');
      if (feld.getAttribute('aria-labelledby') !== 'lw-sl-reiter-' + r.id) feld.setAttribute('aria-labelledby', 'lw-sl-reiter-' + r.id);
    });
  }
  function zeigeReiter(name, opt) {
    opt = opt || {};
    if (!REITER.some(function (r) { return r.id === name; })) name = 'seiten';
    var wechsel = name !== aktReiter;
    aktReiter = name;
    REITER.forEach(function (r) {
      var feld = document.getElementById(r.feld), k = reiterKnopf(r.id), an = r.id === name;
      if (k) { k.setAttribute('aria-selected', an ? 'true' : 'false'); k.setAttribute('tabindex', an ? '0' : '-1'); }
      if (!feld) return;
      feld.hidden = !an; feld.classList.remove('lw-herein');
      if (an && wechsel && !opt.still && !(LW.glas && LW.glas.ruhig && LW.glas.ruhig())) { void feld.offsetWidth; feld.classList.add('lw-herein'); }   // D1: neuer Inhalt blendet ein und schwebt 8 px hoch (nicht im ruhigen Modus)
    });
    verbindeFelder();
    if (tippEl) tippEl.hidden = name !== 'seiten';
    if (!opt.ohneMerken) LW.ablage.merke('sl-reiter', name);
    if (name === 'ziele') { zieleSig = null; zeichneZiele(); }
    LW.melde('sl-reiter', { name: name });
    return name;
  }
  LW.seitenReiter = { aktuell: function () { return aktReiter; }, zeige: zeigeReiter };
  /* «Seite» oder «Folie» in Reiter, Hinweis und Knopf; «Aus Vorlage» gibt es nur bei Dokumenten. */
  function beschrifte() {
    var w = wort(), k = reiterKnopf('seiten');
    if (k) {
      k.lastChild.textContent = w + 'n';
      k.setAttribute('data-tipp', w + 'n');
      k.setAttribute('aria-label', w + 'n');
    }
    if (tippEl) tippEl.textContent = w + ' verschieben: ziehen, Wahltaste + Pfeil oder Knopf «⋯».';
    if (neuKnopf) neuKnopf.lastChild.nodeValue = 'Neue ' + w;
    if (vorlageKnopf) vorlageKnopf.hidden = !!(LW.zustand.doc && LW.zustand.doc.art !== 'dokument');
  }

  /* ---------- Ziele: die Lernziele des Dokuments (doc.lernziele, gepflegt im Dialog von 80-pruefregeln.js) ---------- */
  function zeichneZiele() {
    if (!zieleEl || aktReiter !== 'ziele') return;
    var doc = LW.zustand.doc, ziele = (doc && Array.isArray(doc.lernziele)) ? doc.lernziele : [];
    var bearbeiten = LW.zustand.modus === 'bearbeiten' && !!LW.befehle['pruefregeln.lernziele'];
    var sig = JSON.stringify([ziele, bearbeiten, !!doc]);
    if (sig === zieleSig) return;
    zieleSig = sig;
    zieleEl.textContent = '';
    if (!doc) return;
    if (!ziele.length) {
      zieleEl.appendChild(el('div', { class: 'lw-sl-leer' }, [
        el('p', { text: 'Für dieses Dokument sind noch keine Lernziele festgelegt.' }),
        bearbeiten ? ui.knopf('Lernziele festlegen', 'ghost', function () { LW.fuehreAus('pruefregeln.lernziele'); }, 'ziel') : null]));
      return;
    }
    var liste = el('ul', { class: 'lw-sl-ziele', 'aria-label': 'Lernziele' });
    ziele.forEach(function (z) {
      liste.appendChild(el('li', { class: 'lw-kachel lw-sl-ziel' }, [
        z.id ? el('b', { class: 'lw-sl-ziel-nr', text: 'Lernziel ' + z.id }) : null,
        z.k ? el('span', { class: 'lw-sl-ziel-k', text: String(z.k) }) : null,
        el('span', { class: 'lw-sl-ziel-text', text: String(z.text || '') })]));
    });
    zieleEl.appendChild(liste);
  }

  /* ---------- Start ---------- */
  LW.an('start', function () {
    listeEl = document.getElementById('lw-seitenliste');
    if (!listeEl) return;
    listeEl.addEventListener('click', function (e) {
      var m = e.target.closest('.lw-sl-mehr');
      if (m) {   // A4: Menü am Knopf «⋯»
        var mr = m.getBoundingClientRect();
        seitenMenu(mr.left, mr.bottom + 4, m.parentNode.getAttribute('data-seite'));
        return;
      }
      var k = e.target.closest('.lw-sl-eintrag'); if (!k) return;
      var id = k.getAttribute('data-seite'), akt = LW.zustand.seitenId;
      if (e.shiftKey && akt) { waehleBereich(anker || akt, id); E.zeige(id); LW.seitenWaehlen(Object.keys(mehr)); return; }
      if (e.metaKey || e.ctrlKey) {
        var w = LW.seitenWahl(), neu = w.indexOf(id) >= 0 ? w.filter(function (x) { return x !== id; }) : w.concat([id]);
        if (!neu.length) neu = [id];
        anker = id; mehr = {}; neu.forEach(function (x) { mehr[x] = 1; });
        if (neu.indexOf(akt) < 0 || w.indexOf(id) < 0) E.zeige(neu.indexOf(id) >= 0 ? id : neu[0]);
        LW.seitenWaehlen(neu); return;
      }
      anker = id; mehr = {}; E.zeige(id); LW.seitenWaehlen([]);
    });
    listeEl.addEventListener('contextmenu', function (e) {
      var k = e.target.closest('.lw-sl-karte'); if (!k) return;
      e.preventDefault(); seitenMenu(e.clientX, e.clientY, k.getAttribute('data-seite'));
    });
    listeEl.addEventListener('keydown', function (e) {
      var k = e.target.closest('.lw-sl-eintrag'); if (!k) return;
      var id = k.getAttribute('data-seite'), i = LW.seitenNr(id);
      function fokus(j) { setTimeout(function () { var x = karteVon(listeEl.children[j]); if (x) x.focus(); }, 300); }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) e.stopPropagation();   // sonst verschiebt der allgemeine Tastengriff (16-rahmen) ein zweites Mal
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && imFluss()) { e.preventDefault(); ui.toast(FLUSS_SPERRE, 'hinweis'); return; }   /* vorläufig, Entscheid David offen */
      if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); if (i > 0) { LW.seiteVerschieben(id, i - 1); fokus(i - 1); } }
      else if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); if (i < LW.zustand.doc.seiten.length - 1) { LW.seiteVerschieben(id, i + 1); fokus(i + 1); } }
      else if (e.shiftKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {   // Bereich erweitern
        var nach = nachbar(k, e.key === 'ArrowDown' ? 1 : -1); e.preventDefault(); if (!nach) return;
        if (!anker || !mehr[anker]) anker = LW.zustand.seitenId || id;
        var zid = nach.getAttribute('data-seite'); waehleBereich(anker, zid); var merk = Object.keys(mehr);
        E.zeige(zid); LW.seitenWaehlen(merk); nach.focus();
      }
      else if ((e.metaKey || e.ctrlKey) && (e.key === 'a' || e.key === 'A')) { e.preventDefault(); e.stopPropagation(); LW.seitenWaehlen(alleIds()); }
      else if (e.key === 'Escape' && LW.seitenWahl().length > 1) { e.preventDefault(); e.stopPropagation(); LW.seitenWaehlen([]); }
      else if (e.key === 'ArrowDown' && nachbar(k, 1)) { e.preventDefault(); nachbar(k, 1).focus(); }
      else if (e.key === 'ArrowUp' && nachbar(k, -1)) { e.preventDefault(); nachbar(k, -1).focus(); }
    });
    ziehbar(listeEl, '.lw-sl-eintrag', ablegen);
    var fuss = document.getElementById('lw-seitenleiste-fuss');
    if (fuss) {
      tippEl = el('p', { class: 'lw-sl-tipp', id: 'lw-sl-tipp' });
      neuKnopf = ui.knopf('Neue Seite', 'ghost', function () { LW.fuehreAus('seite.neu'); }, 'plus');
      fuss.appendChild(tippEl);
      fuss.appendChild(neuKnopf);
      if (LW.befehle['seitenvorlage.zeigen']) {
        vorlageKnopf = ui.knopf('Aus Vorlage', 'ghost', function () { LW.fuehreAus('seitenvorlage.zeigen'); }, 'vorlagen');
        fuss.appendChild(vorlageKnopf);
      }
      fuss.appendChild(ui.knopf('Sortieren', 'ghost', function () { LW.fuehreAus('seiten.sortieren'); }));
    }
    baueReiter();
    var gemerkt = LW.ablage.gemerkt('sl-reiter', null);
    if (!gemerkt && LW.ablage.gemerkt('nav', false) === true) gemerkt = 'gliederung';   // früherer Schalter «Navigation»
    zeigeReiter(gemerkt || 'seiten', { ohneMerken: true, still: true });
    beschrifte();
    setTimeout(verbindeFelder, 0);   // nach 54-navigation.js, das #lw-nav beim Start einrichtet
  });
  LW.an('doc-geladen', function () { beschrifte(); zeichneZiele(); });
  LW.an('doc-geaendert', zeichneZiele);
  LW.an('modus', zeichneZiele);
  /* Stand dessen, was die Vorschau von ANDEREN Seiten abhängig macht (Verzeichnisse, Kapitelname in Kopf/Fuss, Verweise, Fussnotenziffern):
     wie schmuckStand im Editor (10-editor.js), aber eigener gemerkter Stand. null = nicht bestimmbar (LW.dossier fehlt oder wirft). */
  var vorschauSig = null;
  function vorschauStand() {
    try {
      var doc = LW.zustand && LW.zustand.doc;
      if (!doc || !LW.dossier || !LW.dossier.stand) return null;
      return LW.dossier.stand(doc);   // derselbe Stand wie im Editor (07-dossier.js): ohne die Seite gewöhnlicher Absätze
    } catch (e) { return null; }
  }
  LW.an('doc-geladen', function () { miniLeeren(); zeichneListe(); vorschauSig = vorschauStand(); });
  LW.an('doc-geaendert', function (d) {
    var ids = !d.kopf && Array.isArray(d.seitenIds) ? d.seitenIds : null;   // sonst (Kopf, Design, Vorlage, alles): Vorschaubilder verwerfen
    if (!ids) vorschauSig = vorschauStand();
    else {
      var stand = vorschauStand();   // höchstens einmal je Ereignis, nur bei Einzelseiten-Änderung
      if (stand !== null && stand !== vorschauSig) ids = null;   // Verzeichnis/Seitenfolge/Kapitel/Verweise/Fussnoten anders: alle Vorschaubilder verwerfen
      if (stand !== null) vorschauSig = stand;
    }
    meldeListe(ids, !d.ohneRendern);
  });
  /* K-03d: Im Textfluss ändert das Neuverteilen (nach Löschen, Duplizieren, Rückgängig) den Text der Seiten erst nach dem Ereignis «doc-geaendert»: Karten der betroffenen Seiten neu */
  LW.an('fluss-fertig', function (d) { if (d && Array.isArray(d.seitenIds) && d.seitenIds.length) meldeListe(d.seitenIds, false); });
  LW.an('hinweise', planeListe);
  LW.an('auswahl', function () {   // wandert die aktuelle Seite aus der Mehrfachauswahl hinaus (Klick in eine andere Seite), gilt wieder nur sie
    if (Object.keys(mehr).length && !mehr[LW.zustand.seitenId]) { mehr = {}; LW.melde('seiten-wahl', { ids: LW.seitenWahl() }); }
    markiereAktuell();
  });
  LW.an('doc-geladen', function () { mehr = {}; anker = null; });
  LW.an('modus', function () { miniLeeren(); zeichneListe(); });
})();
