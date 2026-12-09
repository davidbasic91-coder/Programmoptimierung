/* == 47-direktformat.js: Direktes Formatieren von markiertem Text (Schriftart, Schriftgrösse, Schriftfarbe) und Zeilenabstand des Absatzes. Paket «format» ==
   Wie in Word, ohne eine Formatvorlage zu ändern:
   - Zeichen: Auszeichnung <span data-fmt="1" style="font-family:…;font-size:…pt;color:#…"> im Text des Blocks. LW.saeubern (00-kern.js) schreibt sie neu und prüft die Werte;
     andere Eigenschaften gibt es nicht.
   - Absatz: block.zeilenhoehe (Faktor 1 bis 2,5), im DOM data-zh und line-height.
   Befehle (alle mit Rückgängig, die Auswahl bleibt):
     text.schrift (Name) · text.groesse (pt oder { wert, zusammen }) · text.farbe (#RRGGBB oder 'auto') · text.zeilenabstand (Faktor oder 'auto') · text.format-weg
   Schnittstelle fürs Band: LW.direkt.aktiv() (markierter Text?), LW.direkt.befehl(feld), LW.direkt.wert(feld), LW.direkt.ziel(feld). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui;

  /* Schriften, die der Export kennt. Inter ist eingebaut (im PDF eingebettet; in Word und PowerPoint steht dafür Arial). Die anderen sind Namen: Word und
     PowerPoint schreiben den Namen in die Datei, der Bildschirm zeigt die Schrift nur, wenn sie auf dem Gerät liegt (sonst eine ähnliche). */
  LW.SCHRIFTEN_DIREKT = ['Inter', 'Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Century Gothic'];
  /* Runde 3: die mitgelieferten Schriften der Vorlagen (12-text.js, LW.SCHRIFT_DATEIEN) kommen dazu; sie zeichnet auch der Bildschirm echt. */
  ['TeX Gyre Adventor', 'Source Serif 4', 'Zilla Slab', 'Atkinson Hyperlegible', 'Poppins', 'Barlow Condensed', 'IBM Plex Mono'].forEach(function (n) { if (LW.SCHRIFTEN_DIREKT.indexOf(n) < 0) LW.SCHRIFTEN_DIREKT.push(n); });
  
  var GROESSE = { MIN: 6, MAX: 96 }, ZEILE = { MIN: 1, MAX: 2.5 };

  function erster(r) { return r && r.nodeType === 3 ? r.parentNode : r; }
  function huelleVon(n) { n = erster(n); return n && n.closest ? n.closest(LW.TEXT_HUELLE || '.lw-rahmen p, .lw-rahmen td, .lw-rahmen th') : null; }   // 12-text.js: auch Lernpfad-Felder

  /* ---------- Werte lesen ---------- */
  function lesePunkt(k) {   // direkte Werte am Knoten: nächster Span gewinnt, fehlende Werte kommen von aussen
    var w = {}, h = huelleVon(k), e = erster(k);
    for (; e && e !== h; e = e.parentNode) {
      if (e.nodeType === 1 && e.tagName === 'SPAN' && e.hasAttribute('data-fmt')) {
        var st = e.style;
        if (w.f == null && st.fontFamily) w.f = st.fontFamily.split(',')[0].replace(/^\s*["']|["']\s*$/g, '').trim() || null;
        if (w.g == null && st.fontSize) w.g = parseFloat(st.fontSize) || null;
        if (w.c == null && st.color) w.c = rgbZuHex(st.color);
      }
    }
    return w;
  }
  function rgbZuHex(c) {
    var m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(c || '');
    if (m) return '#' + [m[1], m[2], m[3]].map(function (z) { return ('0' + (+z).toString(16)).slice(-2); }).join('').toUpperCase();
    return /^#[0-9a-f]{6}$/i.test(c || '') ? c.toUpperCase() : null;
  }
  function markiert() { var a = E.auswahl(); return !!(a.rahmenId && a.text); }
  /* Gibt es markierten Text? Dann gelten Schrift, Grösse und Farbe für ihn, sonst (nur Schreibmarke) für die Formatvorlage des Absatzes. */
  var FELD_BEFEHL = { schrift: 'text.schrift', groesse: 'text.groesse', farbe: 'text.farbe', zeilenhoehe: 'text.zeilenabstand' };
  function zielAktiv(feld) { return feld === 'zeilenhoehe' ? !!E.auswahl().blockIds.length : markiert(); }
  /* Wert am Anfang der Markierung, wenn dort direkt formatiert ist (sonst null: das Band zeigt dann den Wert der Formatvorlage) */
  function wert(feld) {
    if (!LW.zustand.doc) return null;
    var a = E.auswahl();
    if (feld === 'zeilenhoehe') {
      var f = a.blockIds[0] && LW.block(a.blockIds[0]);
      return f && f.block.typ === 'absatz' && f.block.zeilenhoehe ? f.block.zeilenhoehe : null;
    }
    if (!a.rahmenId || !a.text || !a.range) return null;
    var w = lesePunkt(a.range.startContainer.nodeType === 3 && a.range.startOffset >= a.range.startContainer.nodeValue.length && a.range.startContainer.nextSibling ? a.range.startContainer.nextSibling : a.range.startContainer);
    var k = { schrift: 'f', groesse: 'g', farbe: 'c' }[feld];
    return k && w[k] != null ? w[k] : null;
  }
  LW.direkt = {
    aktiv: function () { return markiert(); },
    befehl: function (feld) { return zielAktiv(feld) ? FELD_BEFEHL[feld] : 'vorlage.' + feld; },
    wert: wert,
    ziel: function (feld) { return feld === 'zeilenhoehe' ? (E.auswahl().blockIds.length ? 'dieser Absatz' : null) : (markiert() ? 'markierter Text' : null); },
    farbeGueltig: function (w) { return typeof w === 'string' && /^#[0-9a-fA-F]{6}$/.test(w) ? w.toUpperCase() : null; }
  };

  /* ---------- Änderung im DOM mit einem Rückgängig-Schritt ---------- */
  var letzte = null;
  function domAendern(titel, schluessel, zusammen, fn) {
    if (E.stelleAuswahlWieder) E.stelleAuswahlWieder();   // M-06: ein Feld im Band (Schriftgrösse in Punkt) hat die Markierung aus dem Text genommen
    var a = E.auswahl();
    if (!a.rahmenId || !a.text) { ui.toast('Markiere zuerst den Text, den du formatieren willst.', 'hinweis'); return false; }
    var grund = LW.gesperrt(); if (grund) { ui.toast(grund, 'hinweis'); return false; }
    if (LW.lernpfad && LW.lernpfad.imText && LW.lernpfad.imText()) return E.domBefehl(titel, fn) !== false;   // M-06: der Lernpfad-Umhang (59-lernpfad.js) liest die Spans ins Modell und zeichnet neu
    E.syncAusDom(); a = E.auswahl();
    if (!a.text) return false;
    var st = LW.verlaufStand(), jetzt = Date.now();
    var anh = !!(zusammen && letzte && letzte.schluessel === schluessel && jetzt - letzte.zeit < 1500 && st.rueck === letzte.rueck && st.vor === 0 && st.letzter === titel);
    fn(a);
    E.markiereSchmutzig(a.seitenId);
    E.syncAusDom(titel, { anhaengen: anh });
    letzte = { schluessel: schluessel, zeit: jetzt, rueck: LW.verlaufStand().rueck };
    return true;
  }
  /* Alle Textknoten der Markierung: bisherige direkte Spans lösen, mit den neuen Werten in einen Span packen (Werte aus Spans aussen bleiben erhalten) */
  function setzeWerte(range, neu) {
    var knoten = LW.textKnoten(range);
    /* M-06: Im Lernpfad-Text stehen Schrift, Grösse und Farbe am Lauf des Modells. Ein ausdrücklich gelöschter Wert wird darum als
       data-fmt-weg vermerkt, damit 59-lernpfad.js (leseAbsatz) ihn auch am Lauf entfernt. Normale Dokumente: unverändert. */
    var lpWeg = LW.lernpfad && LW.lernpfad.imText && LW.lernpfad.imText() ? Object.keys(neu).filter(function (n) { return neu[n] == null; }) : [];
    knoten.forEach(function (k) {
      var alt = lesePunkt(k), w = { f: alt.f, g: alt.g, c: alt.c };
      Object.keys(neu).forEach(function (n) { w[n] = neu[n]; });
      var h = huelleVon(k), v;
      while ((v = k.parentNode.closest('span[data-fmt]')) && h && h.contains(v) && v !== h) LW.textLoeseAus(k, v);
      if (w.f || w.g || w.c || lpWeg.length) {
        var e = document.createElement('span'), t = [];
        e.setAttribute('data-fmt', '1');
        if (lpWeg.length) e.setAttribute('data-fmt-weg', lpWeg.join(' '));
        if (w.f) t.push('font-family:' + LW.schriftCss(w.f));
        if (w.g) t.push('font-size:' + w.g + 'pt');
        if (w.c) t.push('color:' + w.c);
        e.setAttribute('style', t.join(';'));
        k.parentNode.replaceChild(e, k); e.appendChild(k);
      }
    });
    if (knoten.length) {
      var r = document.createRange();
      r.setStart(knoten[0], 0); r.setEnd(knoten[knoten.length - 1], knoten[knoten.length - 1].nodeValue.length);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    }
  }

  /* ---------- Befehle ---------- */
  function imTextAktiv() { var g = LW.gesperrt(); if (g) return g; return markiert() ? true : 'Markiere zuerst Text.'; }
  function absatzAktiv() { var g = LW.gesperrt(); if (g) return g;
    if (LW.lernpfad && LW.lernpfad.imText && LW.lernpfad.imText()) return LW.LP_GRUND || 'Im Lernpfad-Dossier gilt der Zeilenabstand der Seite.';   // M-06
    return E.auswahl().blockIds.length ? true : 'Setze zuerst die Schreibmarke in einen Text.'; }
  function zahl(w, min, max, schritt) { w = parseFloat(String(w).replace(',', '.')); return isNaN(w) ? null : Math.max(min, Math.min(max, Math.round(w / schritt) * schritt)); }
  function komma(z) { return String(z).replace('.', ','); }

  LW.befehl('text.schrift', { titel: 'Schriftart des markierten Textes', versteckt: true, aktiv: imTextAktiv,
    ausfuehren: function (name) {
      var n = LW.SCHRIFTEN_DIREKT.filter(function (x) { return x.toLowerCase() === String(name).toLowerCase(); })[0];
      if (!n) { ui.toast('Diese Schrift gibt es hier nicht. Wähle eine aus der Liste.', 'hinweis'); return false; }
      return domAendern('Schriftart ' + n, 'schrift', false, function (a) { setzeWerte(a.range, { f: n }); });
    } });
  LW.befehl('text.groesse', { titel: 'Schriftgrösse des markierten Textes', versteckt: true, aktiv: imTextAktiv,
    ausfuehren: function (arg) {
      var zus = arg && typeof arg === 'object' ? !!arg.zusammen : false, g = zahl(arg && typeof arg === 'object' ? arg.wert : arg, GROESSE.MIN, GROESSE.MAX, 0.5);
      if (g == null) { ui.toast('Diese Schriftgrösse geht nicht (6 bis 96 Punkt).', 'hinweis'); return false; }
      return domAendern('Schriftgrösse ' + komma(g) + ' pt', 'groesse', zus, function (a) { setzeWerte(a.range, { g: g }); });
    } });
  LW.befehl('text.farbe', { titel: 'Schriftfarbe des markierten Textes', versteckt: true, aktiv: imTextAktiv,
    ausfuehren: function (w) {
      var f = w === 'auto' ? null : LW.direkt.farbeGueltig(w);
      if (w !== 'auto' && !f) { ui.toast('Diese Farbe geht nicht.', 'hinweis'); return false; }
      return domAendern(f ? 'Schriftfarbe' : 'Schriftfarbe zurücksetzen', 'farbe', false, function (a) { setzeWerte(a.range, { c: f }); });
    } });
  LW.befehl('text.zeilenabstand', { titel: 'Zeilenabstand des Absatzes', versteckt: true, aktiv: absatzAktiv,
    ausfuehren: function (w) {
      var z = w === 'auto' ? null : zahl(w, ZEILE.MIN, ZEILE.MAX, 0.05);
      if (w !== 'auto' && z == null) { ui.toast('Dieser Zeilenabstand geht nicht (1 bis 2,5).', 'hinweis'); return false; }
      return LW.aendereBloecke(z ? 'Zeilenabstand ' + komma(z) : 'Zeilenabstand zurücksetzen', function (b) { if (z) b.zeilenhoehe = Math.round(z * 100) / 100; else delete b.zeilenhoehe; });
    } });
  LW.befehl('text.format-weg', { titel: 'Direkte Formatierung entfernen', aktiv: function () {
      var g = LW.gesperrt(); if (g) return g;
      return E.auswahl().blockIds.length ? true : 'Setze zuerst die Schreibmarke in einen Text.';
    },
    ausfuehren: function () {
      var a = E.auswahl(); if (!a.blockIds.length) { ui.toast('Setze zuerst die Schreibmarke in einen Text.', 'hinweis'); return false; }
      if (a.text) {   // Markierung: Schrift, Grösse, Farbe des Textes und Zeilenabstand der Absätze in einem Schritt
        return domAendern('Direkte Formatierung entfernen', 'weg', false, function (b) {
          setzeWerte(b.range, { f: null, g: null, c: null });
          Array.prototype.forEach.call(b.rahmenEl.children, function (kind) {
            if (b.blockIds.indexOf(kind.getAttribute('data-block')) < 0 || kind.tagName !== 'P') return;
            kind.removeAttribute('data-zh'); kind.style.lineHeight = '';
            if (!kind.getAttribute('style')) kind.removeAttribute('style');
          });
        });
      }
      return LW.fuehreAus('text.zeilenabstand', 'auto');   // nur die Schreibmarke: der Absatz
    } });
  LW.befehl('text.zeilenabstand-vorlage', { titel: 'Zeilenabstand der Formatvorlage', versteckt: true,
    ausfuehren: function (w) { return LW.fuehreAus('vorlage.zeilenhoehe', w); } });

  /* Symbol für «Direkte Formatierung entfernen»: grosses A mit Schrägstrich (selbst gezeichnet) */
  if (LW.glas && LW.glas.symbol) LW.glas.symbol('format-weg', '<path d="M4 20 10 5l6 15"/><path d="M6.2 15h7.6"/><path d="M3 3l18 18"/>', 24);
})();
