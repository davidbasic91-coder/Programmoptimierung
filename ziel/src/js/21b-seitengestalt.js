/* == 21b-seitengestalt.js: Seitenfarbe und Wasserzeichen für Dokumente (Runde 7, NO-05, Paket M2-C) ==
   Daten (06-modell.js, M2-A, beide freiwillig): doc.seitenfarbe = Farbe ('#RRGGBB', '@rolle', '~ton'),
   doc.wasserzeichen = { text, farbe, groesse (pt), winkel (Grad), deckkraft (0..1) }. Lesen über LW.seitenfarbe(doc), LW.wasserzeichen(doc).
   Anzeige: LW.editor.rendereSeite wird umhüllt (wie in 67b-muster.js, 12b-autofit.js): Die Seite bekommt die Seitenfarbe, wenn sie keinen
   eigenen Hintergrund hat (Muster oder Layout gehen vor), und das Wasserzeichen als erstes Kind (hinter allen Rahmen, nicht anklickbar).
   Editor, Vorschau, Miniaturen und PDF (misst das DOM) sehen damit dasselbe. Nur Dokumente (art 'dokument'); Präsentationen haben
   Folienhintergründe über Muster/Layout.
   Befehle: seite.farbe «Seitenfarbe …», seite.wasserzeichen «Wasserzeichen …» (Band-Einträge macht die Leitung, L1). Wörter ENTWURF. == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el, SG = LW.seitengestalt = {};

  /* Farbe der Seite als CSS-Wert oder null */
  SG.farbe = function (doc) {
    var f = doc && doc.art === 'dokument' && LW.seitenfarbe ? LW.seitenfarbe(doc) : null;
    return f ? LW.farbe(doc, f, null) : null;
  };
  /* Wasserzeichen mit aufgelöster Farbe oder null */
  SG.wasserzeichen = function (doc) {
    var w = doc && doc.art === 'dokument' && LW.wasserzeichen ? LW.wasserzeichen(doc) : null;
    if (!w) return null;
    return { text: w.text, farbe: LW.farbe(doc, w.farbe, '#9E9E9E') || '#9E9E9E', groesse: w.groesse, winkel: w.winkel, deckkraft: w.deckkraft };
  };
  SG.wasserzeichenEl = function (w) {
    var e = el('div', { class: 'lw-wasserzeichen', 'aria-hidden': 'true', contenteditable: 'false' }, [el('span', { text: w.text })]);
    e.style.setProperty('--lw-wz-farbe', w.farbe);
    e.style.setProperty('--lw-wz-groesse', w.groesse + 'pt');
    e.style.setProperty('--lw-wz-winkel', w.winkel + 'deg');
    e.style.setProperty('--lw-wz-deckkraft', String(w.deckkraft));
    return e;
  };
  /* Seite schmücken (auch für Tests und Exporte nutzbar) */
  SG.schmuecke = function (sEl, doc) {
    if (!sEl || !doc || doc.art !== 'dokument') return;
    var f = SG.farbe(doc);
    if (f && !sEl.style.backgroundColor) { sEl.style.backgroundColor = f; sEl.setAttribute('data-seitenfarbe', '1'); }
    var alt = sEl.querySelector(':scope > .lw-wasserzeichen'); if (alt) alt.remove();
    var w = SG.wasserzeichen(doc);
    if (w) sEl.insertBefore(SG.wasserzeichenEl(w), sEl.firstChild);
  };

  /* Wasserzeichen als PNG (data-URL) in Seitengrösse b x h mm, durchsichtiger Grund, für die Exporte (PDF, PowerPoint, Word).
     Gleiche Regeln wie die Anzeige: Mitte der Seite, gedreht, Inter fett, Farbe mit Deckkraft. null ohne Wasserzeichen. */
  SG.wasserzeichenPng = function (doc, bMm, hMm, dpi) {
    var w = SG.wasserzeichen(doc); if (!w || typeof document === 'undefined') return null;
    dpi = dpi || 150;
    var px = function (mm) { return Math.max(1, Math.round(mm / 25.4 * dpi)); };
    var c = document.createElement('canvas'); c.width = px(bMm); c.height = px(hMm);
    var g = c.getContext('2d'); if (!g) return null;
    g.translate(c.width / 2, c.height / 2); g.rotate(w.winkel * Math.PI / 180);
    g.globalAlpha = w.deckkraft; g.fillStyle = w.farbe; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 ' + Math.round(w.groesse / 72 * dpi) + 'px Inter, system-ui, sans-serif';
    g.fillText(w.text, 0, 0);
    return c.toDataURL('image/png');
  };

  var E = LW.editor;
  if (E && E.rendereSeite) {
    var zeichneAlt = E.rendereSeite;
    E.rendereSeite = function (seite, opt) {
      var s = zeichneAlt.apply(this, arguments);
      var doc = (opt && opt.doc) || LW.zustand.doc;
      try { SG.schmuecke(s, doc); } catch (e) { console.error('LW Seitengestalt', e); }
      return s;
    };
  }

  /* ---------- Befehle ---------- */
  function nurDokument() {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (d.art !== 'dokument') return 'Seitenfarbe und Wasserzeichen gibt es nur in Dokumenten. Folien bekommen ihren Hintergrund über das Muster.';
    if (LW.lernpfad && LW.lernpfad.istLernpfadDoc && LW.lernpfad.istLernpfadDoc(d)) return 'Im Lernpfad-Dossier bestimmt das Design die Seite.';
    if (LW.zustand.modus && LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    return true;
  }
  var FARBEN = [['Keine', null], ['Creme', '#FFF8E1'], ['Hellblau', '#E3F2FD'], ['Hellgrün', '#E8F5E9'], ['Rosa', '#FCE4EC'], ['Hellgrau', '#F5F5F5']];   // ENTWURF
  SG.setzeFarbe = function (f) {
    return LW.aendern(f ? 'Seitenfarbe' : 'Seitenfarbe entfernen', function (d) { if (f) d.seitenfarbe = f; else delete d.seitenfarbe; });
  };
  SG.setzeWasserzeichen = function (w) {
    return LW.aendern(w ? 'Wasserzeichen' : 'Wasserzeichen entfernen', function (d) {
      if (w) { var n = LW.normWasserzeichen(w); if (n) d.wasserzeichen = n; else delete d.wasserzeichen; } else delete d.wasserzeichen;
    });
  };

  LW.befehl('seite.farbe', { titel: 'Seitenfarbe …', aktiv: nurDokument, ausfuehren: function () {
    var d = LW.zustand.doc, jetzt = LW.seitenfarbe(d), eigen = el('input', { type: 'color', value: /^#[0-9a-fA-F]{6}$/.test(jetzt || '') ? jetzt : '#FFF8E1', 'aria-label': 'Eigene Farbe' });
    var dlg, reihe = el('div', { class: 'lw-sg-farben', role: 'group', 'aria-label': 'Seitenfarbe' });
    FARBEN.forEach(function (x) {
      var k = el('button', { type: 'button', class: 'lw-sg-farbe', 'data-farbe': x[1] || 'keine', 'aria-pressed': (x[1] || null) === (jetzt || null) ? 'true' : 'false' }, [
        el('span', { class: 'lw-sg-muster', style: { background: x[1] || 'transparent' } }), el('span', { text: x[0] })]);
      k.addEventListener('click', function () { SG.setzeFarbe(x[1]); dlg.schliessen(); });
      reihe.appendChild(k);
    });
    dlg = ui.dialog({ titel: 'Seitenfarbe', breite: 460, inhalt: [el('p', { class: 'lw-text-leise', text: 'Gilt für alle Seiten des Dokuments. Seiten mit eigenem Hintergrund (Muster) behalten ihn.' }), reihe,
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Eigene Farbe' }), eigen])],
      knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: 'Eigene Farbe übernehmen', art: 'haupt', id: 'eigen', aktion: function () { SG.setzeFarbe(eigen.value.toUpperCase()); } }] });
  } });

  /* Regler mit Zahlenfeld daneben (B7): Zahl tippen + Enter oder Feld verlassen setzt den Regler (Grenzen und Schritt wie beim Regler, Zahl ausserhalb wird auf die Grenze gesetzt); Regler bewegt -> Zahl folgt. */
  function mitZahl(regler, einheit) {
    var min = parseFloat(regler.min), max = parseFloat(regler.max), st = parseFloat(regler.step) || 1;
    var z = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: String(min), max: String(max), step: String(st), 'aria-label': regler.getAttribute('aria-label'), inputmode: 'decimal', style: 'width:64px;flex:none' });
    var feld = el('span', { class: 'lw-feld-reihe', style: 'display:flex;align-items:center;gap:8px' }, [regler, z].concat(einheit ? [el('span', { class: 'lw-text-leise', text: einheit })] : []));
    regler.style.flex = '1'; regler.style.minWidth = '0';
    function zeige() { z.value = String(Math.round(parseFloat(regler.value) * 1000) / 1000); }
    function uebernehme() {
      var v = parseFloat(String(z.value).replace(',', '.'));
      if (!isFinite(v)) { zeige(); return; }
      v = Math.max(min, Math.min(max, v)); v = min + Math.round((v - min) / st) * st; v = Math.round(v * 1000) / 1000;
      if (parseFloat(regler.value) !== v) { regler.value = String(v); regler.dispatchEvent(new Event('input', { bubbles: true })); regler.dispatchEvent(new Event('change', { bubbles: true })); }
      zeige();
    }
    regler.addEventListener('input', zeige);
    z.addEventListener('change', uebernehme);
    z.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); uebernehme(); } });
    zeige();
    return { el: feld, zahl: z };
  }

  var TEXTE = ['ENTWURF', 'KOPIE', 'VERTRAULICH', 'MUSTER'];   // ENTWURF
  LW.befehl('seite.wasserzeichen', { titel: 'Wasserzeichen …', aktiv: nurDokument, ausfuehren: function () {
    var w = LW.wasserzeichen(LW.zustand.doc) || { text: 'ENTWURF', farbe: '#9E9E9E', groesse: 72, winkel: -45, deckkraft: 0.15 };
    var text = el('input', { class: 'lw-eingabe', type: 'text', value: w.text, maxlength: '120', list: 'lw-sg-texte', 'data-feld': 'wz-text' });
    var liste = el('datalist', { id: 'lw-sg-texte' }, TEXTE.map(function (t) { return el('option', { value: t }); }));
    var gr = el('input', { class: 'lw-eingabe', type: 'number', min: '8', max: '400', value: String(w.groesse), 'data-feld': 'wz-groesse' });
    var lage = el('select', { class: 'lw-eingabe', 'data-feld': 'wz-lage' }, [el('option', { value: '-45', text: 'Diagonal' }), el('option', { value: '0', text: 'Waagrecht' })]);
    lage.value = w.winkel === 0 ? '0' : '-45';
    var deck = el('input', { type: 'range', min: '5', max: '60', value: String(Math.round(w.deckkraft * 100)), 'data-feld': 'wz-deckkraft', 'aria-label': 'Deckkraft in Prozent' });
    var farbe = el('input', { type: 'color', value: /^#[0-9a-fA-F]{6}$/.test(w.farbe) ? w.farbe : '#9E9E9E', 'data-feld': 'wz-farbe', 'aria-label': 'Farbe' });
    ui.dialog({ titel: 'Wasserzeichen', breite: 460, inhalt: [
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Text' }), text, liste]),
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Grösse (pt)' }), gr]),
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Lage' }), lage]),
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Deckkraft' }), mitZahl(deck, '%').el]),
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Farbe' }), farbe])],
      knoepfe: [
        LW.wasserzeichen(LW.zustand.doc) ? { text: 'Entfernen', art: 'ghost', id: 'entfernen', aktion: function () { SG.setzeWasserzeichen(null); } } : null,
        { text: 'Abbrechen', art: 'ghost' },
        { text: 'Übernehmen', art: 'haupt', id: 'uebernehmen', aktion: function () {
          if (!text.value.trim()) { text.focus(); return false; }
          SG.setzeWasserzeichen({ text: text.value.trim(), groesse: +gr.value, winkel: +lage.value, deckkraft: (+deck.value) / 100, farbe: farbe.value.toUpperCase() });
        } }] });
  } });
})();
