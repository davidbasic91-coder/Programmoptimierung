/* == 54-navigation.js: Gliederung im Seitenbereich (W24, O-09): nur Überschriften, Suche, Sprung, Abschnitte verschieben. Besitzer: Paket Seiten ==
   Das Element #lw-nav steht im Gerüst (hidden). Es ist der Inhalt des Reiters «Gliederung»; den Umschalter Seiten / Gliederung / Suchen / Ziele
   führt 11-seiten.js (LW.seitenReiter, Ereignis 'sl-reiter'). Der Befehl navigation.zeigen schaltet zwischen «Gliederung» und «Seiten».
   Rechnen: LW.dossier (Überschriften); Sprung: LW.editor.springeZu. Geht für Dokumente und Präsentationen
   (Folientitel sind Ebene 1) und im Modus «Lernende» (dort mit der Lernendenfassung). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, D = LW.dossier, el = LW.ui.el, ui = LW.ui;
  var nav = null, liste = null, suche = null, leerEl = null, fuss = null, knopfHoch = null, knopfRunter = null;
  var sichtbar = false, signatur = '', gewaehlt = null, merkSprung = null, timer = null, markiert = null, aktiverTab = null;

  function folie() { return !!(LW.zustand.doc && LW.zustand.doc.art === 'praesentation'); }
  function norm(t) { return String(t || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function textRahmen(r) { return r && r.typ === 'text' && Array.isArray(r.bloecke); }

  /* ---------- Aufbau ---------- */
  function bauen() {
    nav = document.getElementById('lw-nav');
    if (!nav) return false;
    nav.setAttribute('role', 'navigation'); nav.setAttribute('aria-label', 'Gliederung des Dokuments');
    suche = el('input', { type: 'search', class: 'lw-nav-suche-feld', placeholder: 'Überschriften suchen', 'aria-label': 'Überschriften filtern', autocomplete: 'off', 'data-feld': 'nav-suche' });
    liste = el('div', { class: 'lw-nav-liste' });
    leerEl = el('p', { class: 'lw-nav-leer', hidden: '' });
    knopfHoch = ui.knopf('Abschnitt nach oben', 'klein', function () { verschiebe(-1); });
    knopfRunter = ui.knopf('Abschnitt nach unten', 'klein', function () { verschiebe(1); });
    knopfHoch.setAttribute('data-knopf', 'nav-hoch'); knopfRunter.setAttribute('data-knopf', 'nav-runter');
    fuss = el('div', { class: 'lw-nav-fuss' }, [knopfHoch, knopfRunter]);
    nav.appendChild(el('label', { class: 'lw-suche lw-nav-suche' }, [ui.sym('suche'), suche]));
    nav.appendChild(liste); nav.appendChild(leerEl); nav.appendChild(fuss);

    suche.addEventListener('input', function () { zeichne(); });
    suche.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { var a = eintraege()[0]; if (a) { e.preventDefault(); a.focus(); } }
      else if (e.key === 'Escape' && suche.value) { e.preventDefault(); e.stopPropagation(); suche.value = ''; zeichne(); }
    });
    liste.addEventListener('click', function (e) {
      var k = e.target.closest('.lw-nav-eintrag'); if (!k) return;
      springe(k.getAttribute('data-ziel'));
    });
    liste.addEventListener('focusin', function (e) {
      var k = e.target.closest && e.target.closest('.lw-nav-eintrag'); if (!k) return;
      gewaehlt = k.getAttribute('data-ziel'); setzeTab(k); pruefeVerschieben();
    });
    liste.addEventListener('keydown', function (e) {
      var k = e.target.closest('.lw-nav-eintrag'); if (!k) return;
      var alle = eintraege(), i = alle.indexOf(k), ziel = null;
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault(); e.stopPropagation(); verschiebe(e.key === 'ArrowUp' ? -1 : 1); return;
      }
      if (e.key === 'ArrowDown') ziel = alle[Math.min(alle.length - 1, i + 1)];
      else if (e.key === 'ArrowUp') { if (i === 0) { suche.focus(); e.preventDefault(); return; } ziel = alle[i - 1]; }
      else if (e.key === 'Home') ziel = alle[0];
      else if (e.key === 'End') ziel = alle[alle.length - 1];
      if (ziel) { e.preventDefault(); ziel.focus(); }
    });
    return true;
  }
  function eintraege() { return liste ? Array.prototype.slice.call(liste.querySelectorAll('.lw-nav-eintrag')) : []; }
  function setzeTab(k) {
    eintraege().forEach(function (x) { x.setAttribute('tabindex', x === k ? '0' : '-1'); });
    aktiverTab = k.getAttribute('data-ziel');
  }

  /* ---------- Ein- und Ausblenden ---------- */
  /* an = true: Reiter «Gliederung»; an = false: zurück zum Reiter «Seiten». Den Wechsel selbst macht der Umschalter (11-seiten.js). */
  function setze(an, ohneMerken) {
    if (!nav || !LW.seitenReiter) return false;
    LW.seitenReiter.zeige(an ? 'gliederung' : 'seiten', { ohneMerken: !!ohneMerken });
    return true;
  }
  function folge(name) {
    var vorher = sichtbar;
    sichtbar = name === 'gliederung';
    if (sichtbar) { signatur = ''; zeichne(); }
    if (vorher !== sichtbar) LW.melde('nav');
  }
  LW.an('sl-reiter', function (d) { folge(d && d.name); });
  function aktivGrund() { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }
  LW.befehl('navigation.zeigen', {
    titel: 'Navigation', funktion: 'W24', aktiv: aktivGrund,
    gedrueckt: function () { return sichtbar; },
    ausfuehren: function () {
      setze(!sichtbar);
      var bereich = LW.glas && LW.glas.bereiche && LW.glas.bereiche.seiten;
      if (sichtbar && bereich && !bereich.istOffen()) bereich.oeffne();   // zugeklappter Seitenbereich: aufklappen, sonst bliebe der Befehl unsichtbar
      if (sichtbar && suche) setTimeout(function () { suche.focus(); }, 0);
      return true;
    }
  });

  /* ---------- Inhalt ---------- */
  function reihenfolge(doc) {
    var o = [];
    D.jederBlock(doc, function (b, k) { o.push({ id: b.id, sid: k.seite.id }); });
    return o;
  }
  function aktuellerBlock(doc) {
    var o = reihenfolge(doc), a = E.auswahl(), id = null;
    if (a.blockIds && a.blockIds.length) { id = a.blockIds[0]; merkSprung = null; }
    else if (merkSprung && o.some(function (x) { return x.id === merkSprung && x.sid === LW.zustand.seitenId; })) id = merkSprung;
    else {
      var sid = LW.zustand.seitenId;
      for (var i = 0; i < o.length; i++) if (o[i].sid === sid) { id = o[i].id; break; }
    }
    var pos = -1;
    o.forEach(function (x, i) { if (x.id === id) pos = i; });
    return { pos: pos, reihe: o };
  }
  function markiere() {
    if (!sichtbar || !liste) return;
    var doc = E.gezeigtesDoc(); if (!doc) return;
    var ue = D.ueberschriften(doc), c = aktuellerBlock(doc), ziel = null;
    var ort = {}; c.reihe.forEach(function (x, i) { ort[x.id] = i; });
    ue.forEach(function (u) { if (c.pos >= 0 && ort[u.blockId] <= c.pos) ziel = u.blockId; });
    markiert = ziel;
    eintraege().forEach(function (k) {
      var ja = !!ziel && k.getAttribute('data-ziel') === ziel && k.getAttribute('data-art') === 'ueberschrift';
      if (ja) { k.setAttribute('aria-selected', 'true'); k.setAttribute('aria-current', 'location'); }
      else { k.setAttribute('aria-selected', 'false'); k.removeAttribute('aria-current'); }
    });
    pruefeVerschieben();
  }
  function zeichne() {
    if (!sichtbar || !liste) return;
    var doc = E.gezeigtesDoc();
    if (!doc) { liste.textContent = ''; return; }
    /* O-09 (Vorbild Word Dokumentstruktur): Gliederung zeigt nur Überschriften (keine Abbildungen). */
    var ue = D.ueberschriften(doc), f = norm(suche.value);
    var ueF = ue.filter(function (u) { return !f || norm(u.text).indexOf(f) >= 0; });
    var sig = JSON.stringify([doc.art, f, ueF.map(function (u) { return [u.blockId, u.ebene, u.text, u.seite]; })]);
    if (sig !== signatur) {
      signatur = sig;
      var fokus = liste.contains(document.activeElement) ? document.activeElement.getAttribute('data-ziel') : null;
      liste.textContent = '';
      if (ueF.length) liste.appendChild(gruppe(folie() ? 'Folien' : 'Überschriften', ueF.map(function (u) { return eintrag(u, 'ueberschrift'); })));
      var alle = eintraege(), tab = null;
      alle.forEach(function (k) { if (k.getAttribute('data-ziel') === aktiverTab) tab = k; });
      setzeTab(tab || alle[0] || document.createElement('i'));
      if (fokus) alle.forEach(function (k) { if (k.getAttribute('data-ziel') === fokus) k.focus(); });
      var leerText = '';
      if (!ue.length) leerText = folie()
        ? 'Auf den Folien gibt es noch keine Titel. Gib jeder Folie einen Titel, dann erscheint er hier von selbst.'
        : 'In diesem Dokument gibt es noch keine Überschriften. Setze sie mit den Formatvorlagen «Überschrift 1» bis «Überschrift 3», dann erscheinen sie hier von selbst.';
      else if (!ueF.length) leerText = 'Nichts gefunden für «' + suche.value.trim() + '».';
      leerEl.textContent = leerText; leerEl.hidden = !leerText;
    }
    markiere();
  }
  function gruppe(titel, kinder) {
    var id = LW.neueId('ng');
    return el('div', { class: 'lw-nav-gruppe' }, [
      el('h3', { class: 'lw-nav-gruppentitel', id: id, text: titel }),
      el('ul', { class: 'lw-nav-baum', role: 'tree', 'aria-labelledby': id }, kinder)
    ]);
  }
  function eintrag(e, art) {
    var ebene = art === 'ueberschrift' ? e.ebene : 1;
    var text = art === 'abbildung' ? 'Abbildung ' + e.nr + ': ' + e.text : e.text;
    var wort = folie() ? 'Folie ' : 'Seite ';
    var b = el('button', {
      type: 'button', class: 'lw-nav-eintrag', role: 'treeitem', tabindex: '-1', 'aria-level': String(ebene), 'aria-selected': 'false',
      'aria-label': text + ', ' + wort + e.seite, title: text + ' (' + wort + e.seite + ')',
      data: { ziel: e.blockId, ebene: String(ebene), art: art, seite: String(e.seite) }
    }, [el('span', { class: 'lw-nav-text', text: text }), el('span', { class: 'lw-nav-seite', text: String(e.seite) })]);
    return el('li', { role: 'none' }, b);
  }
  function springe(blockId) {
    gewaehlt = blockId; merkSprung = blockId;
    if (E.springeZu(blockId)) { markiere(); }
  }

  /* ---------- Abschnitte verschieben (nur ganze Seiten) ----------
     Eine Überschrift der Ebene 1 lässt sich samt Inhalt nur verschieben, wenn sie oben auf einer Seite steht und der Abschnitt
     mit einer Seite endet (die nächste Ebene-1-Überschrift steht oben auf einer Seite oder es ist der letzte Abschnitt).
     Der Nachbarabschnitt muss ebenfalls an Seitengrenzen beginnen. Sonst bleibt der Knopf gesperrt, mit Grund. */
  function ersteAufSeite(doc, si, blockId) {
    var s = doc.seiten[si];
    for (var i = 0; i < (s.rahmen || []).length; i++) {
      var r = s.rahmen[i];
      if (textRahmen(r) && r.bloecke.length) return r.bloecke[0].id === blockId;
    }
    return false;
  }
  function abschnitte(doc) {
    var h = D.index(doc, true).ueberschriften.filter(function (u) { return u.ebene === 1; }).map(function (u) {
      return { blockId: u.blockId, p: u.si, erst: ersteAufSeite(doc, u.si, u.blockId) };
    });
    return h;
  }
  function plan(doc, blockId, richtung) {   // -> { ok, grund, a, b, c }  (a..b vorn, b..c hinten: werden getauscht)
    var h = abschnitte(doc), n = doc.seiten.length, k = -1;
    h.forEach(function (x, i) { if (x.blockId === blockId) k = i; });
    if (k < 0) return { ok: false, grund: 'Nur Überschriften der Ebene 1 lassen sich mit ihrem Abschnitt verschieben.' };
    var ganz = 'Der Abschnitt lässt sich nur verschieben, wenn er ganze Seiten füllt: Die Überschrift steht oben auf einer Seite und der Abschnitt endet mit einer Seite.';
    var ende = k === h.length - 1 ? n : h[k + 1].p;
    if (!h[k].erst || (k < h.length - 1 && !h[k + 1].erst)) return { ok: false, grund: ganz };
    if (richtung < 0) {
      if (k === 0 ? h[0].p === 0 : false) return { ok: false, grund: 'Der Abschnitt steht schon ganz oben.' };
      if (k > 0 && !h[k - 1].erst) return { ok: false, grund: ganz };
      return { ok: true, a: k === 0 ? 0 : h[k - 1].p, b: h[k].p, c: ende };
    }
    if (k === h.length - 1) return { ok: false, grund: 'Der Abschnitt steht schon ganz unten.' };
    if (k + 2 < h.length && !h[k + 2].erst) return { ok: false, grund: ganz };
    return { ok: true, a: h[k].p, b: ende, c: k + 2 < h.length ? h[k + 2].p : n };
  }
  function aktivesZiel() { return gewaehlt || markiert; }
  function verschiebGrund(richtung) {
    var doc = LW.zustand.doc;
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Im Modus «Lernende» lässt sich nichts verschieben.';
    if (doc.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen.';
    if (LW.seitenFluss && LW.seitenFluss.imFluss()) return LW.seitenFluss.sperre;   /* K-03d: vorläufig, Entscheid David offen */
    var id = aktivesZiel();
    if (!id) return 'Wähle zuerst eine Überschrift der Ebene 1.';
    var p = plan(doc, id, richtung);
    return p.ok ? true : p.grund;
  }
  function pruefeVerschieben() {
    if (!knopfHoch) return;
    [[knopfHoch, -1], [knopfRunter, 1]].forEach(function (x) {
      var g = verschiebGrund(x[1]);
      if (g === true) { x[0].removeAttribute('aria-disabled'); x[0].title = 'Verschiebt die gewählte Überschrift samt Abschnitt um ganze Seiten'; }
      else { x[0].setAttribute('aria-disabled', 'true'); x[0].title = g; }
    });
  }
  function verschiebe(richtung) {
    var g = verschiebGrund(richtung);
    if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    E.syncAusDom();
    var id = aktivesZiel(), ok = LW.aendern(richtung < 0 ? 'Abschnitt nach oben' : 'Abschnitt nach unten', function (doc) {
      var p = plan(doc, id, richtung);
      if (!p.ok) throw new Error(p.grund);
      var x = doc.seiten.splice(p.a, p.c - p.a), vorn = x.slice(0, p.b - p.a), hinten = x.slice(p.b - p.a);
      doc.seiten.splice.apply(doc.seiten, [p.a, 0].concat(hinten, vorn));
    });
    if (ok) { gewaehlt = id; merkSprung = id; setTimeout(function () { E.springeZu(id); }, 60); }
    return !!ok;
  }

  /* ---------- Nachführen ---------- */
  function plane(ms) { clearTimeout(timer); timer = setTimeout(function () { timer = null; signaturPruefen(); }, ms); }
  function signaturPruefen() { zeichne(); }
  LW.an('doc-geaendert', function () { if (sichtbar) plane(150); });
  LW.an('doc-geladen', function () { gewaehlt = null; merkSprung = null; aktiverTab = null; signatur = ''; if (sichtbar) zeichne(); });
  LW.an('modus', function () { signatur = ''; if (sichtbar) plane(0); });
  LW.an('auswahl', function () { if (sichtbar) markiere(); });
  LW.an('start', function () {
    if (!bauen()) return;
    if (LW.seitenReiter) folge(LW.seitenReiter.aktuell());   // der Umschalter steht schon (11-seiten.js startet vorher)
  });

  LW.navigation = { sichtbar: function () { return sichtbar; }, setze: setze, springe: springe, verschiebe: verschiebe };
  LW.funktionEcht('W24', 'navigation.zeigen');
})();
