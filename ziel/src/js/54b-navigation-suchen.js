/* == 54b-navigation-suchen.js: O-09 Reiter «Suchen» im Navigationsbereich links (#lw-suchen).
   Verwendet die Such- und Ersetzen-Logik von 32-suchen.js (LW.suchen), keine zweite Suche.
   Zeigt Suchfeld, Trefferzähler, Weiter/Zurück, Ersetzen/Alle ersetzen, Schalter und Trefferliste mit Kontext. == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var behaelter = null, feld = null, ersatz = null, gk = null, gw = null;
  var zaehler = null, listeEl = null, leerEl = null, knVor = null, knNach = null, knErsetzen = null, knAlle = null;
  var sichtbar = false;

  function wortKurz() { return LW.zustand.doc && LW.zustand.doc.art === 'praesentation' ? 'F.' : 'S.'; }
  function wortLang() { return LW.zustand.doc && LW.zustand.doc.art === 'praesentation' ? 'Folie' : 'Seite'; }

  /* A6: Seite eines Treffers im Textfluss. Welcher Block einer Story auf welcher Seite steht, ist Messstand (10d-fluss.js) und kann
     neuer sein als die Treffer der Suche (die rechnet bei «doc-geaendert», der Fluss misst danach, bei langen Dokumenten in Scheiben).
     Darum fragt die Liste LW.fluss.seiteVonBlock. -> { nr } (1-basiert), { offen: true } (noch nicht gemessen) oder null (Wert der Suche gilt).
     Nur im offenen Dokument; in der gefilterten Sicht der Lernenden gilt die Seite der Suche. */
  var veraltet = false;   // Fluss hat seit der letzten Suche neu gemessen: vor dem Springen die Treffer neu holen
  function flussDoc() {
    var d = LW.zustand.doc, E = LW.editor;
    if (!d || !d.stories || !LW.fluss || !LW.fluss.seiteVonBlock) return null;
    if (E && E.gezeigtesDoc && E.gezeigtesDoc() !== d) return null;
    return d;
  }
  function inStory(d, id) {
    return LW.story.alle(d).some(function (st) { return LW.story.bloeckeVon(d, st.id).some(function (b) { return b && b.id === id; }); });
  }
  function flussSeite(d, blockId, merk) {
    if (!d || !blockId) return null;
    if (merk && blockId in merk) return merk[blockId];
    var i = LW.fluss.seiteVonBlock(d, blockId), r = i >= 0 ? { nr: i + 1, idx: i } : (inStory(d, blockId) ? { offen: true } : null);
    if (merk) merk[blockId] = r;
    return r;
  }
  /* Ferne Seiten (10c-ferne-seiten.js, Klasse lw-fern = content-visibility:auto) malt der Browser erst, wenn sie im Bild sind.
     10c hat keine Funktion, eine bestimmte Seite sofort zu zeichnen; darum hier die Klasse vor dem Sprung an der Zielseite wegnehmen.
     10c setzt sie wieder, sobald die Seite das Sichtfeld verlässt (IntersectionObserver). */
  function seiteZeichnen(sid) {
    var sEl = sid && LW.editor && LW.editor.seiteEl ? LW.editor.seiteEl(sid) : null;
    if (sEl && sEl.classList.contains('lw-fern')) sEl.classList.remove('lw-fern');
  }
  function springeZu(idx) {
    if (!LW.suchen) return;
    var d = flussDoc(), t = LW.suchen.treffer()[idx];
    if (d && t && veraltet) {   // Treffer neu holen (Seite im Treffer stimmt dann mit dem Messstand), denselben Treffer wiederfinden
      veraltet = false;
      LW.suchen.suche(feld.value, { ersatz: ersatz.value, gk: gk.checked, gw: gw.checked, modus: 'behalten' });
      var neu = LW.suchen.treffer();
      for (var i = 0; i < neu.length; i++) if (neu[i].block === t.block && neu[i].start === t.start) { idx = i; t = neu[i]; break; }
    }
    var f = d && t ? flussSeite(d, t.block) : null, sid = f && f.nr ? d.seiten[f.idx].id : (t ? t.seite : null);
    seiteZeichnen(sid);
    LW.suchen.springe(idx);
    /* Die Suche setzt die aktuelle Seite (Statuszeile) aus ihrem Treffer; weicht der Messstand ab, gilt der Messstand */
    if (f && f.nr && sid && LW.zustand.seitenId !== sid && LW.editor && LW.editor.zeige) LW.editor.zeige(sid, t.block);
  }
  function weiterZu(r) {   // Weiter/Zurück: die Suche holt dabei frische Treffer; danach die Zielseite sofort zeichnen
    if (!LW.suchen) return;
    LW.suchen.weiter(r);
    seiteZeichnen(LW.zustand.seitenId);
  }

  function baue() {
    var rolle = document.getElementById('lw-sl-rolle');
    behaelter = document.getElementById('lw-suchen');
    if (!behaelter && rolle) {
      behaelter = el('div', { id: 'lw-suchen', hidden: '' });
      rolle.appendChild(behaelter);
    }
    if (!behaelter || behaelter.querySelector('.lw-ns-kopf')) return !!behaelter;

    behaelter.setAttribute('role', 'tabpanel');
    behaelter.setAttribute('aria-labelledby', 'lw-sl-reiter-suchen');

    feld = el('input', {
      type: 'search',
      class: 'lw-eingabe lw-eingabe--klein lw-ns-eingabe',
      placeholder: 'Im Dokument suchen',
      'aria-label': 'Im Dokument suchen',
      autocomplete: 'off',
      spellcheck: 'false',
      data: { feld: 'ns-suche' }
    });
    ersatz = el('input', {
      type: 'text',
      class: 'lw-eingabe lw-eingabe--klein lw-ns-eingabe',
      placeholder: 'Ersetzen durch',
      'aria-label': 'Ersetzen durch',
      autocomplete: 'off',
      spellcheck: 'false',
      data: { feld: 'ns-ersatz' }
    });
    zaehler = el('span', { class: 'lw-ns-zaehler', role: 'status', 'aria-live': 'polite' });
    knVor = ui.symbolknopf('hoch', 'Vorheriger Treffer', function () { weiterZu(-1); });
    knNach = ui.symbolknopf('runter', 'Nächster Treffer', function () { weiterZu(1); });
    knErsetzen = ui.knopf('Ersetzen', 'klein', function () { if (LW.suchen) LW.suchen.ersetze(ersatz.value); });
    knAlle = ui.knopf('Alle ersetzen', 'klein', function () { if (LW.suchen) LW.suchen.ersetzeAlle(ersatz.value); });

    gk = el('input', { type: 'checkbox', class: 'lw-schalter' });
    gw = el('input', { type: 'checkbox', class: 'lw-schalter' });
    var schalterZeile = el('div', { class: 'lw-ns-schalter' }, [
      el('label', { class: 'lw-schalter-zeile' }, [gk, 'Gross-/Kleinschreibung']),
      el('label', { class: 'lw-schalter-zeile' }, [gw, 'Ganzes Wort'])
    ]);

    var kopf = el('div', { class: 'lw-ns-kopf', role: 'search', 'aria-label': 'Suchen und Ersetzen' }, [
      el('label', { class: 'lw-suche lw-ns-suchfeld' }, [ui.sym('suche'), feld]),
      el('div', { class: 'lw-ns-steuern' }, [zaehler, el('div', { class: 'lw-ns-pfeile' }, [knVor, knNach])]),
      ersatz,
      el('div', { class: 'lw-ns-aktionen' }, [knErsetzen, knAlle]),
      schalterZeile
    ]);
    listeEl = el('div', { class: 'lw-ns-liste', role: 'listbox', 'aria-label': 'Treffer im Dokument' });
    leerEl = el('p', { class: 'lw-ns-leer', hidden: '' });

    behaelter.appendChild(kopf);
    behaelter.appendChild(listeEl);
    behaelter.appendChild(leerEl);

    function starteSuche(modus) {
      if (!LW.suchen) return;
      LW.suchen.suche(feld.value, { ersatz: ersatz.value, gk: gk.checked, gw: gw.checked, modus: modus || 'springen' });
    }
    feld.addEventListener('input', function () { starteSuche('springen'); });
    gk.addEventListener('change', function () { starteSuche('springen'); });
    gw.addEventListener('change', function () { starteSuche('springen'); });

    behaelter.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        if (feld.value) {
          feld.value = '';
          if (LW.suchen) LW.suchen.schliesse();
          feld.focus();
        } else {
          if (LW.suchen) LW.suchen.schliesse();
          var fl = document.getElementById('lw-arbeitsflaeche');
          if (fl) fl.focus({ preventScroll: true });
        }
        return;
      }
      if (e.key === 'Enter' && (e.target === feld || e.target === ersatz)) {
        e.preventDefault();
        weiterZu(e.shiftKey ? -1 : 1);
      }
    });

    listeEl.addEventListener('click', function (e) {
      var k = e.target.closest('.lw-ns-treffer');
      if (!k || !LW.suchen) return;
      var idx = parseInt(k.getAttribute('data-index'), 10);
      if (!isNaN(idx)) springeZu(idx);
    });
    listeEl.addEventListener('keydown', function (e) {
      var alle = Array.prototype.slice.call(listeEl.querySelectorAll('.lw-ns-treffer'));
      var i = alle.indexOf(document.activeElement);
      if (i < 0) return;
      var z = e.key === 'ArrowDown' ? Math.min(alle.length - 1, i + 1)
        : e.key === 'ArrowUp' ? Math.max(0, i - 1)
        : e.key === 'Home' ? 0
        : e.key === 'End' ? alle.length - 1 : -1;
      if (z < 0) return;
      e.preventDefault();
      alle[z].focus();
    });
    return true;
  }

  function stelleKnoepfe() {
    if (!knErsetzen || !knAlle || !LW.suchen) return;
    var g = LW.suchen.ersetzenGrund ? LW.suchen.ersetzenGrund() : true;
    [knErsetzen, knAlle].forEach(function (b) {
      if (g === true) { b.removeAttribute('aria-disabled'); b.title = ''; }
      else { b.setAttribute('aria-disabled', 'true'); b.title = g; }
    });
  }

  function zeichne() {
    if (!behaelter || !LW.suchen) return;
    stelleKnoepfe();
    var z = LW.suchen.zustand();
    var liste = LW.suchen.trefferMitKontext ? LW.suchen.trefferMitKontext() : [];
    var n = liste.length;

    if (!feld.value) {
      zaehler.textContent = '';
    } else if (!n) {
      zaehler.textContent = 'Kein Treffer';
    } else {
      zaehler.textContent = (z.index + 1) + ' von ' + n;
    }

    knVor.disabled = !n;
    knNach.disabled = !n;

    if (!feld.value) {
      listeEl.textContent = '';
      leerEl.textContent = 'Gib ein Wort ein, um alle Treffer im Dokument aufzulisten.';
      leerEl.hidden = false;
      return;
    }
    if (!n) {
      listeEl.textContent = '';
      leerEl.textContent = 'Kein Treffer für «' + feld.value.trim() + '».';
      leerEl.hidden = false;
      return;
    }
    leerEl.hidden = true;

    var fokusIdx = listeEl.contains(document.activeElement) ? document.activeElement.getAttribute('data-index') : null;
    var frag = document.createDocumentFragment();
    var kurz = wortKurz(), lang = wortLang(), fd = flussDoc(), merk = {};
    liste.forEach(function (t) {
      var aktiv = t.index === z.index;
      var f = fd ? flussSeite(fd, t.block, merk) : null;
      var nrText = f && f.offen ? 'Seite wird berechnet' : kurz + ' ' + (f ? f.nr : t.seiteNr);
      var nrLang = f && f.offen ? 'Seite wird berechnet' : lang + ' ' + (f ? f.nr : t.seiteNr);
      var k = t.kontext || { vor: '', treffer: '', nach: '' };
      var schnipsel = el('span', { class: 'lw-ns-text' }, [
        k.vor,
        el('mark', { class: 'lw-ns-mark', text: k.treffer }),
        k.nach
      ]);
      var btn = el('button', {
        type: 'button',
        role: 'option',
        class: 'lw-ns-treffer lw-licht' + (aktiv ? ' ist-aktiv' : ''),
        'aria-selected': aktiv ? 'true' : 'false',
        'aria-current': aktiv ? 'true' : null,
        'aria-label': nrLang + ': ' + k.vor + k.treffer + k.nach,
        data: { index: String(t.index) }
      }, [
        el('span', { class: 'lw-ns-seite', text: nrText }),
        schnipsel
      ]);
      frag.appendChild(btn);
    });
    listeEl.textContent = '';
    listeEl.appendChild(frag);
    if (fokusIdx !== null) {
      var fk = listeEl.querySelector('[data-index="' + fokusIdx + '"]');
      if (fk) fk.focus({ preventScroll: true });
    } else {
      var aktEl = listeEl.querySelector('.lw-ns-treffer.ist-aktiv');
      if (aktEl && aktEl.scrollIntoView) aktEl.scrollIntoView({ block: 'nearest' });
    }
  }

  /* Öffnet den Navigationsbereich links im Reiter «Suchen» (aus suchen.oeffnen / ⌘F). */
  function oeffne(vorgabe) {
    if (!baue()) return false;
    var bereich = LW.glas && LW.glas.bereiche && LW.glas.bereiche.seiten;
    if (bereich && !bereich.istOffen()) bereich.oeffne();
    if (LW.seitenReiter) LW.seitenReiter.zeige('suchen');
    if (typeof vorgabe === 'string' && vorgabe) feld.value = vorgabe;
    if (LW.suchen) LW.suchen.suche(feld.value, { ersatz: ersatz.value, gk: gk.checked, gw: gw.checked, modus: 'springen' });
    zeichne();
    setTimeout(function () {
      if (feld) { feld.focus(); feld.select(); }
    }, 0);
    return true;
  }

  LW.navigationSuchen = { oeffne: oeffne, zeichne: zeichne };

  LW.an('start', function () {
    baue();
    if (LW.seitenReiter) sichtbar = LW.seitenReiter.aktuell() === 'suchen';
    if (sichtbar) zeichne();
  });
  LW.an('sl-reiter', function (d) {
    sichtbar = !!(d && d.name === 'suchen');
    if (sichtbar) {
      baue();
      if (feld && feld.value && LW.suchen) LW.suchen.suche(feld.value, { ersatz: ersatz.value, gk: gk.checked, gw: gw.checked, modus: 'behalten' });
      zeichne();
    }
  });
  LW.an('suchen-aktualisiert', function () { veraltet = false; if (sichtbar) zeichne(); });
  /* A6: Der Fluss hat gemessen: Seitenzahlen der Liste neu (aus dem Messstand); die Treffer selbst holt erst der nächste Sprung neu */
  LW.an('fluss-fertig', function () {
    veraltet = true;
    if (sichtbar && feld && feld.value && listeEl && listeEl.querySelector('.lw-ns-treffer')) zeichne();
  });
  LW.an('modus', function () { if (sichtbar) stelleKnoepfe(); });
  LW.an('doc-geladen', function () {
    if (feld) feld.value = '';
    if (ersatz) ersatz.value = '';
    if (sichtbar) zeichne();
  });
})();
