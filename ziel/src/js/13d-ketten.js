/* == 13d-ketten.js: Textrahmen verketten mit der Maus (K-02c) und Schreiben über die Rahmengrenze (K-02d). Besitzer: Leitung ==
   Ports wie in InDesign: am Textrahmen, in dem die Schreibmarke steht oder der gewählt ist, ein Eingang oben links und ein Ausgang
   unten rechts. Klick auf den Ausgang (oder auf das rote Plus bei Übersatz, 10d-fluss.js) → Zeiger «Kette»; der nächste Klick auf einen
   Textrahmen hängt dessen Text hinten an die Kette (LW.story.verketten, 06b-story.js). Esc oder ein Klick daneben bricht ab.
   Befehle (Wortlaut wie Word): kette.verknuepfen «Verknüpfung erstellen», kette.trennen «Verknüpfung aufheben», kette.zeigen «Verkettungen zeigen».
   Linien zwischen den Rahmen einer Kette auf derselben Seite: nur Bildschirm (lw-beigabe), nie im Modell oder Export.
   Tasten (K-02d, Stufe 1): Pfeil ab/rechts am Ende eines Kettenrahmens → Anfang des Folgerahmens; Pfeil auf/links am Anfang → Ende des
   Vorgängers; Rückschritt am Anfang eines Folgerahmens und Entfernen am Ende führen die beiden Absätze zusammen (Änderung in der Story);
   ⌘A markiert nur den aktuellen Rahmen (Markieren über zwei Rahmen ist Stufe 2). Während einer Eingabe mit Zusammensetzen (IME,
   z. B. «ˆ e») greift nichts davon ein. == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el;
  var alleZeigen = false, ketteVon = null;   // ketteVon: Rahmen-Id, an den gerade angehängt wird (Zeiger «Kette»)

  function doc() { return LW.zustand.doc; }
  function bearbeitbar() { return !!doc() && LW.zustand.modus === 'bearbeiten' && !LW.gesperrt(); }
  function finde(id) { return LW.objekte && LW.objekte.finde ? LW.objekte.finde(id) : null; }
  function storyVon(r) { var d = doc(); return LW.story.ist(d, r) ? d.stories[r.story] : null; }
  /* Gründe, warum ein Rahmen nicht verkettet werden kann (wie pruefeRahmen in 06b-story.js); true = geht */
  function kettbar(f) {
    if (!f) return 'Wähle zuerst einen Textrahmen.';
    var r = f.rahmen, st = storyVon(r);
    if (r.typ !== 'text') return 'Verketten geht nur zwischen Textrahmen.';
    if (r.vonMuster) return 'Rahmen aus dem Muster lassen sich nicht verketten.';
    if (f.seite.lp) return 'Auf Lernpfad-Seiten lassen sich Rahmen nicht verketten.';
    if (doc().art === 'praesentation' && r.rolle === 'haupt') return 'Der Haupttext einer Folie lässt sich nicht verketten.';
    if (st && st.art === 'haupt') return 'Der Haupttext des Dokuments lässt sich nicht von Hand verketten.';
    return true;
  }
  /* Der Rahmen, um den es geht: gewähltes Objekt, sonst der Rahmen mit der Schreibmarke */
  function aktuellerRahmen() {
    var w = LW.objekte && LW.objekte.gewaehlt ? LW.objekte.gewaehlt() : [];
    if (w.length === 1) return finde(w[0]);
    if (w.length > 1) return null;
    var a = E.auswahl ? E.auswahl() : null;
    return a && a.rahmenId ? finde(a.rahmenId) : null;
  }

  /* ---------- Verknüpfen und Trennen ---------- */
  function verknuepfe(aId, bId) {
    var d = doc();
    try { LW.story.verketten(LW.story.kopie(d), aId, bId); }   // erst auf einer Kopie prüfen: Grund als Hinweis, keine Änderung
    catch (e) { LW.ui.toast(e.message || 'Verknüpfen geht hier nicht.', 'hinweis'); return false; }
    var ok = LW.aendern('Textrahmen verknüpfen', function (dd) { LW.story.verketten(dd, aId, bId); });
    if (ok !== false) LW.ui.toast('Verknüpft: Der Text läuft jetzt in diesem Rahmen weiter.', 'hinweis');
    return ok !== false;
  }
  function trenne(f) {
    var st = f && storyVon(f.rahmen);
    if (!st) { LW.ui.toast('Dieser Rahmen ist mit keinem anderen verknüpft.', 'hinweis'); return false; }
    var i = st.rahmen.indexOf(f.rahmen.id), nach = i < st.rahmen.length - 1 ? f.rahmen.id : st.rahmen[i - 1];
    return LW.aendern('Verknüpfung aufheben', function (dd) { LW.story.entkettenNach(dd, nach); }) !== false;
  }
  function starteKette(id) {
    var f = finde(id), g = kettbar(f);
    if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    var st = storyVon(f.rahmen);
    if (st && st.rahmen[st.rahmen.length - 1] !== id) id = st.rahmen[st.rahmen.length - 1];   // angehängt wird immer am Ende der Kette
    ketteVon = id;
    document.body.classList.add('lw-kette-aktiv');
    LW.ui.toast('Klicke auf den Textrahmen, in dem der Text weiterlaufen soll. Esc bricht ab.', 'hinweis');
    zeichne();
    return true;
  }
  function beendeKette() {
    if (!ketteVon) return;
    ketteVon = null;
    document.body.classList.remove('lw-kette-aktiv');
    zeichne();
  }
  /* Im Zeiger «Kette» gehört der nächste Mausklick dem Verknüpfen (Erfassen vor Editor und Objekten) */
  document.addEventListener('mousedown', function (e) {
    if (!ketteVon) return;
    var t = e.target && e.target.closest ? e.target : null;
    if (t && t.closest('.lw-kette-port, .lw-fluss-plus')) { e.preventDefault(); e.stopPropagation(); return; }
    var kasten = t && t.closest('#lw-seiten .lw-griff-kasten[data-objekt]'), rEl = t && t.closest('#lw-seiten .lw-rahmen[data-rahmen]:not(.lw-master)');
    var ziel = kasten ? kasten.getAttribute('data-objekt') : rEl ? rEl.getAttribute('data-rahmen') : null;
    var von = ketteVon;
    e.preventDefault(); e.stopPropagation();
    beendeKette();
    if (!ziel) { LW.ui.toast('Verknüpfen abgebrochen.', 'hinweis'); return; }
    verknuepfe(von, ziel);
  }, true);
  document.addEventListener('click', function (e) {   // Klick auf das rote Plus: Kette vom letzten Rahmen aus weiterführen (wie InDesign)
    var p = e.target && e.target.closest ? e.target.closest('.lw-fluss-plus') : null;
    if (p && ketteVon) { e.preventDefault(); e.stopPropagation(); return; }
    if (!p || !bearbeitbar()) return;
    var st = doc().stories && doc().stories[p.getAttribute('data-story')];
    if (!st) return;
    e.preventDefault(); e.stopPropagation();
    starteKette(st.rahmen[st.rahmen.length - 1]);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (ketteVon && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); beendeKette(); LW.ui.toast('Verknüpfen abgebrochen.', 'hinweis'); }
  }, true);

  /* ---------- Ports und Linien (nur Bildschirm) ---------- */
  function raeume() { Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-kette-lage'), function (x) { x.remove(); }); }
  function lageAuf(sEl) {
    var l = sEl.querySelector(':scope > .lw-kette-lage');
    if (!l) { l = el('div', { class: 'lw-kette-lage lw-beigabe', contenteditable: 'false' }); sEl.appendChild(l); }
    return l;
  }
  function port(sEl, r, art, voll, titel, beiKlick) {
    var x = art === 'ein' ? +r.x : +r.x + +r.b, y = art === 'ein' ? +r.y : +r.y + +r.h;
    var b = el(beiKlick ? 'button' : 'span', { class: 'lw-kette-port lw-kette-' + art + (voll ? ' ist-verbunden' : ''), title: titel, 'aria-label': titel,
      style: { left: x + 'mm', top: y + 'mm' } });
    if (beiKlick) { b.type = 'button'; b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // Schreibmarke und Fokus bleiben im Text
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); beiKlick(); }); }
    else b.setAttribute('aria-hidden', 'true');
    lageAuf(sEl).appendChild(b);
  }
  function linien(d, st) {
    var liste = LW.story.rahmenListe(d, st.id);
    for (var i = 0; i < liste.length - 1; i++) {
      var a = liste[i], b = liste[i + 1];
      if (a.seite.id !== b.seite.id) continue;   // über Seiten: keine Linie (Ports zeigen die Verbindung)
      var sEl = E.seiteEl(a.seite.id); if (!sEl) continue;
      var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), ln = document.createElementNS(ns, 'line');
      svg.setAttribute('class', 'lw-kette-linie'); svg.setAttribute('viewBox', '0 0 ' + d.format.b + ' ' + d.format.h);
      svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
      ln.setAttribute('x1', +a.rahmen.x + +a.rahmen.b); ln.setAttribute('y1', +a.rahmen.y + +a.rahmen.h);
      ln.setAttribute('x2', +b.rahmen.x); ln.setAttribute('y2', +b.rahmen.y);
      svg.appendChild(ln); lageAuf(sEl).appendChild(svg);
    }
  }
  var letzteSig = null;
  function zeichne() {
    var d = doc(), f0 = d ? (ketteVon ? finde(ketteVon) : aktuellerRahmen()) : null, r0 = f0 && f0.rahmen, st0 = r0 && d && LW.story.ist(d, r0) ? d.stories[r0.story] : null;
    var sig = [d && d.id, LW.zustand.modus, LW.zustand.ansicht, alleZeigen, ketteVon, r0 && [r0.id, r0.x, r0.y, r0.b, r0.h].join(','), st0 && st0.rahmen.join(','),
      st0 && LW.fluss.uebersatz(st0.id), alleZeigen && d && JSON.stringify(LW.story.alle(d).map(function (s) { return s.rahmen; }))].join('|');
    if (sig === letzteSig && document.querySelector('#lw-seiten .lw-kette-lage')) return;   // nichts geändert: Ports stehen lassen (sonst ginge ein Klick ins Leere)
    letzteSig = sig;
    raeume();
    if (!d || !bearbeitbar() || LW.zustand.ansicht !== 'editor' || E.gezeigtesDoc() !== d) return;
    if (alleZeigen) LW.story.alle(d).forEach(function (st) { linien(d, st); });
    var f = ketteVon ? finde(ketteVon) : aktuellerRahmen();
    if (!f || kettbar(f) !== true) return;
    var sEl = E.seiteEl(f.seite.id); if (!sEl) return;
    var r = f.rahmen, st = storyVon(r), i = st ? st.rahmen.indexOf(r.id) : 0, n = st ? st.rahmen.length : 1;
    var hatVor = st && i > 0, hatNach = st && i < n - 1, ueber = st && !hatNach && LW.fluss && LW.fluss.uebersatz(st.id) > 0;
    if (st && !alleZeigen) linien(d, st);
    port(sEl, r, 'ein', hatVor, hatVor ? 'Eingang: Der Text kommt aus dem vorherigen Rahmen der Kette.' : 'Eingang: Anfang des Textes.');
    if (ueber) return;   // das rote Plus (10d-fluss.js) ist dann der Ausgang
    port(sEl, r, 'aus', hatNach, hatNach ? 'Ausgang: Der Text läuft im nächsten Rahmen weiter. Klick: Verknüpfung am Ende der Kette fortsetzen.'
      : 'Ausgang: Klick und dann auf einen anderen Textrahmen klicken, um den Text dort weiterlaufen zu lassen.', function () { starteKette(r.id); });
  }
  var raf = 0;
  function plane() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; try { zeichne(); } catch (e) { console.error('LW Ketten', e); } }); }
  ['auswahl', 'objekt-auswahl', 'fluss-fertig', 'modus', 'ansicht', 'doc-geladen'].forEach(function (ev) { LW.an(ev, plane); });
  LW.an('doc-geaendert', function () { setTimeout(plane, 0); });   // nach dem Neuzeichnen der Seite
  document.addEventListener('selectionchange', plane);

  /* ---------- Befehle und Menüs ---------- */
  function grundVerknuepfen() { if (!bearbeitbar()) return 'Nur im Modus «Bearbeiten» möglich.'; return kettbar(aktuellerRahmen()); }
  function grundTrennen() {
    var g = grundVerknuepfen(); if (g !== true) return g;
    return storyVon(aktuellerRahmen().rahmen) ? true : 'Dieser Rahmen ist mit keinem anderen verknüpft.';
  }
  LW.befehl('kette.verknuepfen', { titel: 'Verknüpfung erstellen', aktiv: grundVerknuepfen, ausfuehren: function () {
    var f = aktuellerRahmen(), g = kettbar(f);
    if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    return starteKette(f.rahmen.id);
  } });
  LW.befehl('kette.trennen', { titel: 'Verknüpfung aufheben', aktiv: grundTrennen, ausfuehren: function () { return trenne(aktuellerRahmen()); } });
  LW.befehl('kette.zeigen', { titel: 'Verkettungen zeigen', aktiv: function () { return doc() ? true : 'Öffne zuerst ein Dokument.'; }, ausfuehren: function () {
    alleZeigen = !alleZeigen; plane();
    LW.ui.toast(alleZeigen ? 'Verkettungen werden gezeigt.' : 'Verkettungen ausgeblendet.', 'hinweis');
    return true;
  } });
  function eintrag(text, id) {
    var a = LW.befehlAktiv(id);
    return { text: text, gesperrt: a === true ? false : (a || 'Das geht gerade nicht.'), aktion: function () { LW.fuehreAus(id); } };
  }
  function eintraege() { return [eintrag('Verknüpfung erstellen', 'kette.verknuepfen'), eintrag('Verknüpfung aufheben', 'kette.trennen')]; }
  if (LW.objekte && LW.objekte.kontext) LW.objekte.kontext(function (liste) { return liste.length === 1 && liste[0].typ === 'text' ? eintraege() : []; });
  if (E.kontext) E.kontext(function (a) { var f = a && a.rahmenId ? finde(a.rahmenId) : null; return f && kettbar(f) === true ? eintraege() : []; });

  /* ---------- K-02d: Schreiben über die Rahmengrenze ---------- */
  function sichtbareBloecke(rEl) { return Array.prototype.filter.call(rEl.children, function (k) { return k.hasAttribute('data-block') && !k.classList.contains('lw-uebersatz'); }); }
  function rahmenElVon(id) { return document.querySelector('#lw-seiten .lw-rahmen[data-rahmen="' + id + '"]'); }
  function marke(bEl, amEnde) {
    var rEl = bEl.closest('.lw-rahmen'); if (rEl && document.activeElement !== rEl) rEl.focus({ preventScroll: true });
    var r = document.createRange(); r.selectNodeContents(bEl); r.collapse(!amEnde);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    bEl.scrollIntoView({ block: 'nearest' });
  }
  function textBis(bEl, sel) { var r = document.createRange(); r.selectNodeContents(bEl); r.setEnd(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset); return r.toString().length; }
  function amAnfang(bEl, sel) { return textBis(bEl, sel) === 0; }
  function amEnde(bEl, sel) { return textBis(bEl, sel) >= bEl.textContent.length; }
  /* Letzte Zeile des Blocks? (für Pfeil ab); erste Zeile? (für Pfeil auf) */
  function zeile(bEl, sel, unten) {
    var r = sel.getRangeAt(0).cloneRange(), q = r.getClientRects()[0] || r.getBoundingClientRect(), b = bEl.getBoundingClientRect();
    if (!q || (!q.height && !q.top)) return unten ? amEnde(bEl, sel) : amAnfang(bEl, sel);
    var lh = parseFloat(getComputedStyle(bEl).lineHeight) || q.height || 16;
    return unten ? q.bottom + lh * 0.6 > b.bottom : q.top - lh * 0.6 < b.top;
  }
  function textLaenge(html) { var t = document.createElement('div'); t.innerHTML = LW.saeubern ? LW.saeubern(html || '') : (html || ''); return t.textContent.length; }
  /* Führt Block b an Block a an (beide Absätze, a direkt vor b in der Story); Schreibmarke an die Naht */
  function fuehreZusammen(aId, bId) {
    var d = doc(), st = null, ia = -1;
    LW.story.alle(d).forEach(function (s) { var i = s.bloecke.map(function (x) { return x.id; }).indexOf(aId); if (i >= 0) { st = s; ia = i; } });
    if (!st || !st.bloecke[ia + 1] || st.bloecke[ia + 1].id !== bId) return false;
    var a = st.bloecke[ia], b = st.bloecke[ia + 1];
    if (a.typ !== 'absatz' || b.typ !== 'absatz') return false;
    var pos = textLaenge(a.html), sid = st.id, besitzer = null, t;
    st.rahmen.forEach(function (rid) { t = LW.fluss.teil(sid, rid); if (t && ia + 1 >= t[0] && ia + 1 < t[1]) besitzer = { id: rid, n: t[1] - t[0] }; });
    var ok = LW.aendern('Absätze zusammenführen', function (dd) {
      var s = dd.stories[sid], x = s.bloecke[ia], y = s.bloecke[ia + 1];
      var leerA = !textLaenge(x.html);
      x.html = leerA ? y.html : (x.html || '') + (textLaenge(y.html) ? y.html : '');
      s.bloecke.splice(ia + 1, 1);
      /* Der Rahmen, der b zeigte, hat einen Block weniger (sonst rückten die Blöcke der Folgerahmen um eins nach vorn) */
      if (besitzer) LW.fluss.ungueltig(sid, besitzer.id, besitzer.n - 1); else LW.fluss.ungueltig(sid);
    });
    if (ok === false) return true;
    E.setzeAuswahl({ a: { block: aId, zelle: null, pos: pos }, b: { block: aId, zelle: null, pos: pos } });   // das Verteilen danach behält die Schreibmarke (10d-fluss.js)
    return true;
  }
  var cmdAGezeigt = false;
  if (E.taste) E.taste(function (e, a) {
    if (e.isComposing || e.keyCode === 229) return false;   // IME: nie eingreifen
    if (!a || !a.rahmenId) return false;
    var f = finde(a.rahmenId), st = f && storyVon(f.rahmen);
    if (!st) return false;
    var mod = e.metaKey || e.ctrlKey;
    if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'a') {
      if (!cmdAGezeigt) { cmdAGezeigt = true; LW.ui.toast('In verknüpften Rahmen markiert ⌘A nur den Text dieses Rahmens.', 'hinweis'); }
      return false;   // Browser markiert den Inhalt dieses Rahmens
    }
    if (mod || e.altKey) return false;
    var sel = window.getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return false;
    var rEl = rahmenElVon(f.rahmen.id), bl = rEl ? sichtbareBloecke(rEl) : [];
    if (!bl.length) return false;
    var bEl = sel.getRangeAt(0).startContainer; bEl = (bEl.nodeType === 3 ? bEl.parentNode : bEl).closest('[data-block]');
    if (!bEl || bEl.parentNode !== rEl) return false;
    var i = st.rahmen.indexOf(f.rahmen.id), vor = i > 0 ? rahmenElVon(st.rahmen[i - 1]) : null, nach = i < st.rahmen.length - 1 ? rahmenElVon(st.rahmen[i + 1]) : null;
    var erst = bEl === bl[0], letzt = bEl === bl[bl.length - 1];
    var nachBl = nach ? sichtbareBloecke(nach) : [], vorBl = vor ? sichtbareBloecke(vor) : [];
    if (letzt && nachBl.length && ((e.key === 'ArrowRight' && amEnde(bEl, sel)) || (e.key === 'ArrowDown' && !e.shiftKey && zeile(bEl, sel, true)))) {
      e.preventDefault(); E.syncAusDom(); marke(nachBl[0], false); return true;
    }
    if (erst && vorBl.length && ((e.key === 'ArrowLeft' && amAnfang(bEl, sel)) || (e.key === 'ArrowUp' && !e.shiftKey && zeile(bEl, sel, false)))) {
      e.preventDefault(); E.syncAusDom(); marke(vorBl[vorBl.length - 1], true); return true;
    }
    if (e.key === 'Backspace' && erst && vorBl.length && amAnfang(bEl, sel)) {
      e.preventDefault(); E.syncAusDom();
      var vId = vorBl[vorBl.length - 1].getAttribute('data-block');
      if (!fuehreZusammen(vId, bEl.getAttribute('data-block'))) marke(vorBl[vorBl.length - 1], true);
      return true;
    }
    if (e.key === 'Delete' && letzt && nachBl.length && amEnde(bEl, sel)) {
      e.preventDefault(); E.syncAusDom();
      var bId = bEl.getAttribute('data-block');
      if (!fuehreZusammen(bId, nachBl[0].getAttribute('data-block'))) marke(bEl, true);
      return true;
    }
    return false;
  });
})();
