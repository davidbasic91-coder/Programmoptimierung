/* == 56-fassung.js: Lehr- und Lernendenfassung zuweisen und überblicken (W28). Besitzer: Paket D ==
   Der Kern kann Merkmal, Markierung, Modus «Lernende» und Filter (07-dossier.js). Hier: Zuweisen (Befehle fassung.setzen, fassung.seite),
   Übersicht mit Sprung, Vorschau (fassung.zeigen) und Rechtsklick-Einträge.
   Wo es wirkt:  Text innerhalb eines Absatzes oder einer Zelle -> span[data-lw-fassung] im Text
                 ganze Absätze, Tabelle, Schreibmarke im Absatz -> data-fassung am Block (das DOM ist dort die Wahrheit)
                 fester Block (Bild, Feld, Verzeichnis) -> block.fassung im Modell
                 «Ganze Seite» -> seite.fassung
   Enter in einem «Nur Lehrperson»-Absatz: der neue Absatz erbt die Fassung (der Browser kopiert data-fassung, syncAusDom behält sie). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui, D = LW.dossier, F = LW.fassung;
  var NAME = { lehr: 'Nur Lehrperson', lern: 'Nur Lernende', alle: 'Für beide' };
  var WERTE = ['lehr', 'lern', 'alle'];

  /* ---------- Hilfen ---------- */
  function bearbeitenOk() {
    if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (LW.zustand.modus !== 'bearbeiten') { ui.toast('Die Fassung lässt sich nur im Modus «Bearbeiten» ändern.', 'hinweis'); return false; }
    if (LW.zustand.doc.nurLesen) { ui.toast('Dieses Dokument ist nur zum Lesen offen.', 'hinweis'); return false; }
    return true;
  }
  function grund() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (LW.zustand.doc.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen.';
    return true;
  }
  function seitenWort() { return LW.zustand.doc && LW.zustand.doc.art === 'praesentation' ? 'Folie' : 'Seite'; }
  function textRahmen(r) { return r && r.typ === 'text' && Array.isArray(r.bloecke); }
  function gueltig(w) { return w === 'lehr' || w === 'lern' ? w : null; }
  function huelle(html) { return new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html').body; }
  function kurz(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function blockText(b) {
    if (!b) return '';
    if (b.typ === 'absatz' || !b.typ) return D.textOhne(b.html || '');
    if (b.typ === 'tabelle') {
      var t = '';
      (b.zeilen || []).forEach(function (z) { (z || []).forEach(function (c) { if (!t && c && !c.weg) t = D.textOhne(c.html || ''); }); });
      return t;
    }
    var def = LW.blocktypen && LW.blocktypen[b.typ];
    try { return (def && def.text ? def.text(b) : '') || (b.typ === 'bild' ? (b.alt || '') : ''); } catch (e) { return ''; }
  }
  function artWort(b) {
    return b.typ === 'tabelle' ? 'Tabelle' : b.typ === 'bild' ? 'Bild' : b.typ === 'feld' ? 'Ausfüllfeld' : b.typ === 'verzeichnis' ? 'Verzeichnis' : b.typ === 'absatz' || !b.typ ? 'Absatz' : 'Block';
  }
  function blockEl(rEl, id) {
    var out = null;
    Array.prototype.forEach.call(rEl.children, function (c) { if (c.getAttribute('data-block') === id) out = c; });
    return out;
  }
  function entpacke(sp) {
    var p = sp.parentNode; if (!p) return;
    while (sp.firstChild) p.insertBefore(sp.firstChild, sp);
    p.removeChild(sp);
  }
  function fassungsSpan(knoten, grenze) {
    var n = knoten && knoten.nodeType === 3 ? knoten.parentNode : knoten;
    while (n && n !== grenze) { if (n.nodeType === 1 && n.hasAttribute && n.hasAttribute('data-lw-fassung')) return n; n = n.parentNode; }
    return null;
  }

  /* ---------- Was wird die Auswahl treffen? ----------
     Gibt { art: 'fest'|'text'|'bloecke'|'keine', ... , wirkt: 'Text'|… } zurück. Arbeitet mit der echten Auswahl im Editor. */
  function lies() {
    var fest = E.festGewaehlt();
    if (fest) {
      var f = LW.block(fest);
      return { art: 'fest', blockId: fest, wirkt: f ? artWort(f.block) : 'Block' };
    }
    var a = E.auswahl();
    if (!a.rahmenId || !a.blockIds.length || !a.range) return { art: 'keine', wirkt: '' };
    var r = a.range, rEl = a.rahmenEl;
    if (!r.collapsed && r.toString() !== '' && a.blockIds.length === 1) {
      var bEl = blockEl(rEl, a.blockIds[0]);
      if (bEl && bEl.tagName === 'TABLE') {
        var z1 = (r.startContainer.nodeType === 3 ? r.startContainer.parentNode : r.startContainer).closest('td,th');
        var z2 = (r.endContainer.nodeType === 3 ? r.endContainer.parentNode : r.endContainer).closest('td,th');
        if (z1 && z1 === z2) return { art: 'text', a: a, wirkt: 'Text in der Tabelle' };
        return { art: 'bloecke', a: a, wirkt: 'Tabelle' };
      }
      if (bEl && r.toString().trim() !== (bEl.textContent || '').trim()) return { art: 'text', a: a, wirkt: 'Text' };
      return { art: 'bloecke', a: a, wirkt: 'Absatz' };
    }
    if (r.collapsed) {
      var bE = blockEl(rEl, a.blockIds[0]), sp = bE ? fassungsSpan(r.startContainer, bE) : null;
      if (sp) return { art: 'caretspan', a: a, span: sp, wirkt: 'Markierter Text (Schreibmarke steht darin)' };
    }
    var n = a.blockIds.length, e1 = blockEl(rEl, a.blockIds[0]);
    var nurTab = e1 && e1.tagName === 'TABLE' && n === 1;
    return { art: 'bloecke', a: a, wirkt: n > 1 ? n + ' Absätze/Blöcke' : (nurTab ? 'Tabelle' : 'Absatz') };
  }

  /* ---------- Zuweisen ---------- */
  function umschliesse(range, wert, bEl) {
    // teilweise berührte Fassungsstellen ganz erfassen (kein Verschachteln)
    var s = fassungsSpan(range.startContainer, bEl), e = fassungsSpan(range.endContainer, bEl);
    if (s) range.setStartBefore(s);
    if (e) range.setEndAfter(e);
    var frag = range.extractContents();
    Array.prototype.forEach.call(frag.querySelectorAll('span[data-lw-fassung]'), entpacke);
    var sp = document.createElement('span'); sp.setAttribute('data-lw-fassung', wert);
    sp.appendChild(frag);
    if (!sp.textContent) return null;
    range.insertNode(sp);
    return sp;
  }
  function setzeText(info, welche) {
    var a = info.a, r = a.range, bEl = blockEl(a.rahmenEl, a.blockIds[0]);
    if (!bEl) return false;
    if (welche === 'alle') {
      var weg = Array.prototype.filter.call(bEl.querySelectorAll('span[data-lw-fassung]'), function (sp) { return r.intersectsNode(sp); });
      if (!weg.length) { ui.toast('Im markierten Text ist keine Fassung gesetzt.', 'hinweis'); return false; }
      return E.domBefehl('Fassung entfernen (Text)', function () { weg.forEach(entpacke); });
    }
    return E.domBefehl(NAME[welche] + ' (Text)', function (a2) {
      var b2 = blockEl(a2.rahmenEl, a2.blockIds[0]);
      var sp = umschliesse(a2.range, welche, b2);
      if (sp) { var nr = document.createRange(); nr.selectNodeContents(sp); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(nr); }
    });
  }
  function setzeCaretSpan(info, welche) {
    var sp = info.span;
    if (welche === 'alle') return E.domBefehl('Fassung entfernen (Text)', function () { entpacke(sp); });
    if (sp.getAttribute('data-lw-fassung') === welche) return true;
    return E.domBefehl(NAME[welche] + ' (Text)', function () { sp.setAttribute('data-lw-fassung', welche); });
  }
  function setzeFest(ids, welche) {
    var ok = false;
    E.syncAusDom();
    LW.aendern(welche === 'alle' ? 'Fassung entfernen' : NAME[welche], function () {
      ids.forEach(function (id) {
        var f = LW.block(id); if (!f) return;
        if (welche === 'alle') delete f.block.fassung; else f.block.fassung = welche;
        ok = true;
      });
    });
    return ok;
  }
  function setzeBloecke(info, welche) {
    var a = info.a, textIds = [], festIds = [];
    a.blockIds.forEach(function (id) {
      var el0 = blockEl(a.rahmenEl, id); if (!el0) return;
      if (el0.classList.contains('lw-fest')) festIds.push(id); else textIds.push(id);
    });
    var ok = true;
    if (festIds.length) ok = setzeFest(festIds, welche) && ok;
    if (textIds.length) {
      if (festIds.length) E.setzeAuswahl(info.merke);   // nach dem Neuzeichnen wieder in den Text
      ok = E.domBefehl(welche === 'alle' ? 'Fassung entfernen' : NAME[welche], function (a2) {
        textIds.forEach(function (id) {
          var e2 = blockEl(a2.rahmenEl, id); if (!e2) return;
          if (welche === 'alle') e2.removeAttribute('data-fassung'); else e2.setAttribute('data-fassung', welche);
        });
      }) && ok;
    }
    return ok;
  }
  /* ort: Auswahl, die beim Öffnen des Dialogs gemerkt wurde (der Fokus liegt dann im Dialog) */
  function setze(welche, ort) {
    if (WERTE.indexOf(welche) < 0) { ui.toast('Wähle «Nur Lehrperson», «Nur Lernende» oder «Für beide».', 'hinweis'); return false; }
    if (!bearbeitenOk()) return false;
    E.syncAusDom();
    if (ort && !(ort.fest && E.festGewaehlt() === ort.fest)) { if (ort.merke) E.setzeAuswahl(ort.merke); }
    var info = lies();
    if (info.art === 'keine' && ort && ort.fest) {
      var f0 = LW.block(ort.fest);
      if (f0) info = { art: 'fest', blockId: ort.fest };
    }
    if (info.art === 'keine') { ui.toast('Setze die Schreibmarke in einen Text oder wähle ein Bild.', 'hinweis'); return false; }
    if (info.art === 'fest') {
      var gleich = LW.block(info.blockId) && (LW.block(info.blockId).block.fassung || 'alle') === welche;
      if (gleich) { ui.toast('Das ist schon so eingestellt.', 'hinweis'); return true; }
      return setzeFest([info.blockId], welche);
    }
    info.merke = E.merkeAuswahl();
    var ok;
    if (info.art === 'text') ok = setzeText(info, welche);
    else if (info.art === 'caretspan') ok = setzeCaretSpan(info, welche);
    else {
      if (welche === 'alle') {
        var da = false;
        info.a.blockIds.forEach(function (id) { var e0 = blockEl(info.a.rahmenEl, id); if (e0 && e0.hasAttribute('data-fassung')) da = true; var f = LW.block(id); if (f && f.block.fassung) da = true; });
        if (!da) { ui.toast('Hier ist keine Fassung gesetzt.', 'hinweis'); return false; }
      }
      ok = setzeBloecke(info, welche);
    }
    if (ok) LW.melde('fassung-gesetzt', { welche: welche });
    return ok;
  }
  function setzeSeite(welche, seitenId) {
    if (WERTE.indexOf(welche) < 0) return false;
    if (!bearbeitenOk()) return false;
    E.syncAusDom();
    var id = seitenId || E.auswahl().seitenId || LW.zustand.seitenId, s = id && LW.seite(id);
    if (!s) { ui.toast('Wähle zuerst eine ' + seitenWort() + '.', 'hinweis'); return false; }
    return LW.aendern(welche === 'alle' ? 'Fassung der ' + seitenWort() + ' entfernen' : NAME[welche] + ' (ganze ' + seitenWort() + ')', function () {
      var s2 = LW.seite(id);
      if (welche === 'alle') delete s2.fassung; else s2.fassung = welche;
    });
  }

  LW.befehl('fassung.setzen', {
    titel: 'Fassung zuweisen', aktiv: grund,
    ausfuehren: function (welche) { return setze(welche); }
  });
  LW.befehl('fassung.seite', {
    titel: 'Fassung der ganzen Seite', aktiv: grund,
    ausfuehren: function (welche) { return setzeSeite(welche); }
  });

  /* ---------- Übersicht aus dem Modell ---------- */
  function stellen(doc) {
    var out = [];
    (doc.seiten || []).forEach(function (s, si) {
      var erster = null;
      (s.rahmen || []).forEach(function (r) { if (textRahmen(r) && !erster && r.bloecke.length) erster = r.bloecke[0]; });
      if (gueltig(s.fassung)) out.push({ fassung: s.fassung, seitenId: s.id, seite: si + 1, art: 'Ganze ' + seitenWort(), text: kurz(blockText(erster), 60), blockId: null });
      else if (F.loesungsSeite && F.loesungsSeite(s)) out.push({ fassung: 'lehr', seitenId: s.id, seite: si + 1, art: 'Lösungsseite (Lernpfad)', text: kurz((s.lp && s.lp.label) || 'Lösung · Anhang', 60), blockId: null });   // SONST-62
      (s.rahmen || []).forEach(function (r) {
        if (!textRahmen(r)) return;
        r.bloecke.forEach(function (b) {
          if (!b || typeof b !== 'object') return;
          if (gueltig(b.fassung)) out.push({ fassung: b.fassung, seitenId: s.id, seite: si + 1, art: artWort(b), text: kurz(blockText(b), 60), blockId: b.id });
          if (b.typ === 'kasten' && typeof b.loesung === 'string' && D.textOhne(b.loesung).trim()) out.push({ fassung: 'lehr', seitenId: s.id, seite: si + 1, art: 'Lösung im Baustein', text: kurz(D.textOhne(b.loesung), 60), blockId: b.id });   // UX-10: nie bei den Lernenden (59-kasten.js)
          D.htmlStellen(b).forEach(function (st) {
            if (String(st.html).indexOf('data-lw-fassung') < 0) return;
            Array.prototype.forEach.call(huelle(st.html).querySelectorAll('span[data-lw-fassung]'), function (sp) {
              var w = gueltig(sp.getAttribute('data-lw-fassung')); if (!w) return;
              out.push({ fassung: w, seitenId: s.id, seite: si + 1, art: 'Text im Satz', text: kurz(sp.textContent, 60), blockId: b.id });
            });
          });
        });
      });
    });
    return out;
  }
  function zaehle(liste, w) { return liste.filter(function (x) { return x.fassung === w; }).length; }

  /* ---------- Dialog ---------- */
  var dialogOffen = null;
  function wirktText(ort) {
    var fest = ort.fest && LW.block(ort.fest);
    if (fest) return artWort(fest.block);
    var a = E.auswahl();
    if (a.rahmenId && a.range) return lies().wirkt || '';
    if (ort.merke) { var j = E.setzeAuswahl(ort.merke); if (j !== false) return lies().wirkt || ''; }
    return '';
  }
  function zeigen() {
    if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (dialogOffen) { try { dialogOffen.schliessen(); } catch (e) { /* egal */ } }
    var ort = { merke: E.merkeAuswahl(), fest: E.festGewaehlt() };
    var kannAendern = LW.zustand.modus === 'bearbeiten' && !LW.zustand.doc.nurLesen;
    var wirktEl = el('p', { class: 'lw-fa-wirkt', 'aria-live': 'polite' });
    var listeEl = el('div', { class: 'lw-fa-liste' });
    var zahlEl = el('p', { class: 'lw-fa-zahlen' });
    var seiteWort = seitenWort();

    function aktualisiere() {
      var doc = LW.zustand.doc;
      var w = wirktText(ort);
      wirktEl.textContent = !kannAendern ? 'Zum Ändern wechselst du in den Modus «Bearbeiten».'
        : w ? 'Wirkt auf: ' + w + '.' : 'Setze die Schreibmarke in einen Text, markiere Text oder wähle ein Bild. Dann wirkt der Knopf darauf.';
      var l = stellen(doc);
      function st(n) { return n + (n === 1 ? ' Stelle' : ' Stellen'); }
      zahlEl.textContent = 'Nur Lehrperson: ' + st(zaehle(l, 'lehr')) + ' · Nur Lernende: ' + st(zaehle(l, 'lern'));
      listeEl.textContent = '';
      if (!l.length) { listeEl.appendChild(el('p', { class: 'lw-text-leise', text: 'Noch nichts zugewiesen. Alles gilt für beide.' })); return; }
      var tab = el('table', { class: 'lw-tabelle-ui lw-fa-tabelle' });
      tab.appendChild(el('thead', null, [el('tr', null, ['Fassung', seiteWort, 'Was', 'Textanfang', ''].map(function (t) { return el('th', { text: t, scope: 'col' }); }))]));
      var tb = el('tbody');
      l.forEach(function (x) {
        tb.appendChild(el('tr', { 'data-fassung': x.fassung }, [
          el('td', null, [el('span', { class: 'lw-chip lw-fa-chip lw-fa-chip--' + x.fassung, text: NAME[x.fassung] })]),
          el('td', { text: String(x.seite) }),
          el('td', { text: x.art }),
          el('td', { text: x.text || '(leer)' }),
          el('td', null, [ui.knopf('Springen', 'ghost', function () {
            if (dlg) dlg.schliessen();
            LW.zustand.seitenId = x.seitenId;
            E.zeige(x.seitenId, x.blockId || undefined);
          })])
        ]));
      });
      tab.appendChild(tb);
      listeEl.appendChild(tab);
    }
    function knopfReihe(beschr, fn) {
      return el('div', { class: 'lw-fa-reihe', role: 'group', 'aria-label': beschr }, WERTE.map(function (w) {
        var k = ui.knopf(NAME[w], 'ghost', function () { fn(w); aktualisiere(); });
        k.setAttribute('data-fassung-wahl', w);
        if (!kannAendern) k.setAttribute('aria-disabled', 'true');
        return k;
      }));
    }
    var inhalt = el('div', { class: 'lw-feldgruppe lw-fa' }, [
      el('p', { text: 'Mit der Fassung legst du fest, wer eine Stelle sieht. Beispiel: Die Lösung einer Aufgabe soll nur die Lehrperson sehen. Wählst du sie als «Nur Lehrperson», sehen Lernende im Satz nur eine Linie und ganze Absätze gar nicht.' }),
      el('p', { class: 'lw-text-leise', text: 'Auf Papier oder im Modus «Lernende» siehst du nur, was für Lernende gedacht ist. Welche Fassung in eine Datei kommt, wählst du in der Ansicht «Export».' }),
      el('h3', { text: 'Für die Auswahl' }),
      wirktEl,
      knopfReihe('Fassung der Auswahl', function (w) { if (!kannAendern) { bearbeitenOk(); return; } setze(w, ort); }),
      el('h3', { text: 'Für die ganze ' + seiteWort }),
      knopfReihe('Fassung der ganzen ' + seiteWort, function (w) { if (!kannAendern) { bearbeitenOk(); return; } setzeSeite(w, ort.seitenId); }),
      el('h3', { text: 'Übersicht' }),
      zahlEl, listeEl,
      el('h3', { text: 'Vorschau' }),
      el('div', { class: 'lw-fa-reihe' }, [
        ui.knopf('Vorschau Lernende', 'ghost', function () { dlg.schliessen(); LW.setzeModus('lernende'); }),
        ui.knopf('Vorschau Lehrfassung', 'ghost', function () { dlg.schliessen(); vorschauLehr(); })
      ])
    ]);
    var a0 = E.auswahl(); ort.seitenId = a0.rahmenId ? a0.seitenId : LW.zustand.seitenId;
    var dlg = ui.dialog({
      titel: 'Lehr- und Lernendenfassung', breite: 720, klasse: 'lw-dialog--fassung', inhalt: inhalt,
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }],
      beimSchliessen: function () { dialogOffen = null; }
    });
    dialogOffen = dlg;
    aktualisiere();
    return true;
  }

  /* ---------- Vorschau der Lehrfassung ---------- */
  function vorschauLehr() {
    var doc = LW.zustand.doc; if (!doc) return false;
    E.syncAusDom();
    var kopie = F.filtere(doc, 'lehr');
    var liste = el('div', { class: 'lw-fa-vorschau' });
    kopie.seiten.forEach(function (s, i) {
      var sEl;
      try { sEl = E.rendereSeite(s, { doc: kopie }); } catch (e) { console.error('LW Vorschau', e); sEl = el('p', { text: 'Diese Seite lässt sich nicht zeigen.' }); }
      var rahmen = el('div', { class: 'lw-fa-mini', 'data-seite-nr': String(i + 1) }, [sEl]);
      liste.appendChild(el('figure', { class: 'lw-fa-seite' }, [rahmen, el('figcaption', { class: 'lw-text-leise', text: seitenWort() + ' ' + (i + 1) })]));
    });
    ui.dialog({
      titel: 'Vorschau Lehrfassung', breite: 560, klasse: 'lw-dialog--fassung-vorschau',
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('p', { class: 'lw-text-leise', text: 'So sieht die Lehrperson das Dokument: alles ist da, nur «Nur Lernende» fehlt. Das Dokument bleibt unverändert.' }),
        liste
      ]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }]
    });
    return true;
  }

  LW.befehl('fassung.zeigen', {
    titel: 'Lehr- und Lernendenfassung', funktion: 'W28',
    aktiv: function () { return !LW.zustand.doc ? 'Öffne zuerst ein Dokument.' : LW.zustand.modus === 'lernende' ? 'Die Fassungen stellst du im Modus «Bearbeiten» ein. Hier siehst du, was Lernende sehen.' : true; },
    ausfuehren: function () { return zeigen(); }
  });
  LW.befehl('fassung.vorschau-lehr', { titel: 'Vorschau Lehrfassung', aktiv: function () { return !LW.zustand.doc ? 'Öffne zuerst ein Dokument.' : LW.zustand.modus === 'lernende' ? 'Die Vorschau der Lehrfassung gibt es nur im Modus «Bearbeiten».' : true; }, ausfuehren: vorschauLehr });

  /* ---------- Rechtsklick im Text ---------- */
  E.kontext(function (a) {
    if (!a || !a.rahmenId || LW.zustand.modus !== 'bearbeiten' || !LW.zustand.doc || LW.zustand.doc.nurLesen) return [];
    return [
      'trenner',
      { text: 'Nur Lehrperson', aktion: function () { setze('lehr'); } },
      { text: 'Nur Lernende', aktion: function () { setze('lern'); } },
      { text: 'Für beide', aktion: function () { setze('alle'); } }
    ];
  });

  LW.fassungsuebersicht = { stellen: stellen };   // für Tests und andere Module (nur lesen)
  LW.funktionEcht('W28', 'fassung.zeigen');
})();
