/* == 33-zaehlen.js: W7 Wörter und Zeichen zählen. Statuszeile und Dialog. == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  /* Wort: Folge aus Buchstaben/Ziffern, innen auch mit Bindestrich oder Apostroph («Lern-Ziel», «geht's») */
  var WORT = /[\p{L}\p{N}\p{M}]+(?:[-'’‑][\p{L}\p{N}\p{M}]+)*/gu;
  var merkMarkierung = '';

  LW.zaehle = function (text) {
    var t = String(text == null ? '' : text);
    var w = t.match(WORT);
    return {
      woerter: w ? w.length : 0,
      zeichen: Array.from(t.replace(/[\r\n\t]/g, '')).length,
      zeichenOhne: Array.from(t.replace(/\s/g, '')).length
    };
  };

  /* Text eines DOM-Elements, <br> als Zeilenumbruch */
  function textVon(elm) {
    var w = document.createTreeWalker(elm, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: function (n) { return n.nodeType === 3 || n.nodeName === 'BR' ? 1 : 3; } });
    var s = '', n;
    while ((n = w.nextNode())) s += n.nodeType === 3 ? n.nodeValue : '\n';
    return s;
  }
  function leer() { return { woerter: 0, zeichen: 0, zeichenOhne: 0, absaetze: 0 }; }
  function addiere(summe, text, istAbsatz) {
    var z = LW.zaehle(text);
    summe.woerter += z.woerter; summe.zeichen += z.zeichen; summe.zeichenOhne += z.zeichenOhne;
    if (istAbsatz && text.trim()) summe.absaetze += 1;
  }
  /* Zählt am gezeichneten Dokument (da steht auch, was gerade getippt wurde).
     Das Ergebnis je Seite bleibt gemerkt, bis sich im DOM dieser Seite etwas ändert (MutationObserver) oder die Seite neu gezeichnet wird. */
  var seitenMerk = {};      // seitenId -> { el: Seitenelement, w: Summen der Seite }
  var schmutzSeiten = {};   // seitenId -> true: im DOM geändert seit der letzten Zählung
  var beobachter = null, beobachtet = null;
  function seiteVon(n) {
    var e = n && (n.nodeType === 1 ? n : n.parentNode);
    var sEl = e && e.closest ? e.closest('.lw-seite') : null;
    return sEl ? sEl.getAttribute('data-seite') : null;
  }
  function beobachte(b) {
    if (!window.MutationObserver) return false;
    if (beobachtet === b && beobachter) return true;
    if (beobachter) beobachter.disconnect();
    seitenMerk = {}; schmutzSeiten = {};
    beobachter = new MutationObserver(function (liste) { vermerke(liste); });
    beobachter.observe(b, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    beobachtet = b;
    return true;
  }
  function vermerke(liste) {
    liste.forEach(function (m) {
      var id = seiteVon(m.target);
      if (id) schmutzSeiten[id] = true;
    });
  }
  function zaehleSeite(sEl) {
    var w = leer();
    /* auch Text in Formen (Nachbau Etappe 4). BUG-12/NEU-02: nichts aus dem Seiten-/Folienmaster (steht auf jeder Seite, gehört nicht zum Text des Dokuments)
       und keine Fortsetzung eines geteilten Absatzes (.lw-fortsetzung zeigt denselben Absatz nochmals, verschoben; gezählt wird er einmal beim Original). */
    Array.prototype.forEach.call(sEl.querySelectorAll('.lw-rahmen:not(.lw-master) > p.lw-b:not(.lw-fortsetzung), .lw-rahmen:not(.lw-master) td, .lw-rahmen:not(.lw-master) th, .lw-rahmen:not(.lw-master) .lw-form-text'), function (e) {
      if (e.closest('.lw-master')) return;
      addiere(w, textVon(e), e.tagName === 'P' || e.classList.contains('lw-form-text'));
    });
    return w;
  }
  function summiere(ziel, w) { ziel.woerter += w.woerter; ziel.zeichen += w.zeichen; ziel.zeichenOhne += w.zeichenOhne; ziel.absaetze += w.absaetze; }
  function werte() {
    var dok = leer(), seite = leer(), aktuell = LW.zustand.seitenId;
    var b = document.getElementById('lw-seiten'), mit = !!b && beobachte(b);
    if (mit) vermerke(beobachter.takeRecords());   // noch nicht gelieferte Änderungen zuerst
    var da = {};
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-seite'), function (sEl) {
      var id = sEl.getAttribute('data-seite'), diese = id === aktuell;
      var m = mit && id != null ? seitenMerk[id] : null;
      if (!m || m.el !== sEl || schmutzSeiten[id]) {
        m = { el: sEl, w: zaehleSeite(sEl) };
        if (mit && id != null) { seitenMerk[id] = m; delete schmutzSeiten[id]; }
      }
      if (id != null) da[id] = true;
      summiere(dok, m.w);
      if (diese) summiere(seite, m.w);
    });
    Object.keys(seitenMerk).forEach(function (id) { if (!da[id]) delete seitenMerk[id]; });   // Seiten, die es nicht mehr gibt
    return { dok: dok, seite: seite };
  }
  LW.an('doc-geladen', function () { seitenMerk = {}; schmutzSeiten = {}; });
  function werteMarkierung(text) {
    if (!text || !text.trim()) return null;
    var m = leer();
    text.split(/[\r\n\t]+/).forEach(function (teil) { addiere(m, teil, true); });
    return m;
  }
  function markierungsText() {
    var t = LW.zustand.ansicht === 'editor' ? E.auswahl().text : '';
    return t || '';
  }
  function wortText(n) { return n + (n === 1 ? ' Wort' : ' Wörter'); }

  /* ---------- Statuszeile ---------- */
  var knopf = null, timer = null;
  function zeichneStatus() {
    timer = null;
    var z = document.getElementById('lw-status-zaehler'); if (!z) return;
    if (!LW.zustand.doc || LW.zustand.ansicht !== 'editor') { z.textContent = ''; knopf = null; return; }
    if (!knopf || knopf.parentNode !== z) {
      z.textContent = '';
      knopf = el('button', { type: 'button', class: 'lw-status-knopf', title: 'Wörter und Zeichen genauer anzeigen',
        on: { mousedown: function () { merkMarkierung = markierungsText(); }, click: function () { LW.fuehreAus('zaehlen.zeigen'); } } });
      z.appendChild(knopf);
    }
    var d = werte().dok, m = werteMarkierung(markierungsText());
    var t = m ? m.woerter + ' von ' + (d.woerter === 1 ? '1 Wort' : d.woerter + ' Wörtern') : wortText(d.woerter);
    if (knopf.textContent !== t) knopf.textContent = t;
  }
  function plane(ms) { clearTimeout(timer); timer = setTimeout(zeichneStatus, ms); }
  LW.an('doc-geaendert', function () { plane(300); });
  LW.an('tippt', function () { plane(300); });
  LW.an('auswahl', function () { plane(150); });
  LW.an('doc-geladen', function () { plane(50); });
  LW.an('ansicht', function () { plane(50); });
  LW.an('modus', function () { plane(50); });

  /* ---------- Dialog ---------- */
  LW.befehl('zaehlen.zeigen', {
    titel: 'Wörter und Zeichen zählen', funktion: 'W7',
    aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      var doc = LW.zustand.doc, folie = doc.art === 'praesentation';
      var w = werte(), mt = markierungsText() || merkMarkierung; merkMarkierung = '';
      var m = werteMarkierung(mt);
      var nr = Math.max(0, LW.seitenNr(LW.zustand.seitenId)) + 1;
      var kopf = [el('th', { text: '' }), el('th', { class: 'lw-spalte-zahl', text: 'Dokument' }), el('th', { class: 'lw-spalte-zahl', text: 'Diese ' + (folie ? 'Folie' : 'Seite') })];
      if (m) kopf.push(el('th', { class: 'lw-spalte-zahl', text: 'Markierung' }));
      function zeile(name, a, b, c) {
        var tds = [el('th', { scope: 'row', text: name }), el('td', { class: 'lw-spalte-zahl', text: String(a) }), el('td', { class: 'lw-spalte-zahl', text: String(b) })];
        if (m) tds.push(el('td', { class: 'lw-spalte-zahl', text: String(c) }));
        return el('tr', {}, tds);
      }
      var zeilen = [
        zeile('Wörter', w.dok.woerter, w.seite.woerter, m && m.woerter),
        zeile('Zeichen mit Leerzeichen', w.dok.zeichen, w.seite.zeichen, m && m.zeichen),
        zeile('Zeichen ohne Leerzeichen', w.dok.zeichenOhne, w.seite.zeichenOhne, m && m.zeichenOhne),
        zeile('Absätze', w.dok.absaetze, w.seite.absaetze, m && m.absaetze),
        zeile(folie ? 'Folien' : 'Seiten', (LW.editor.gezeigtesDoc ? LW.editor.gezeigtesDoc() : doc).seiten.length, 'Nr. ' + nr, '–')
      ];
      var tabelle = el('table', { class: 'lw-tabelle-ui lw-zaehl-tabelle' }, [el('thead', {}, el('tr', {}, kopf)), el('tbody', {}, zeilen)]);
      ui.dialog({ titel: 'Wörter und Zeichen', breite: 560, klasse: 'lw-dialog--zaehlen',
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          tabelle,
          el('p', { class: 'lw-text-leise', text: 'Ein Wort ist eine Folge aus Buchstaben oder Ziffern. Mit Bindestrich oder Apostroph innen bleibt es ein Wort («Lern-Ziel», «geht’s»). Tabellenzellen zählen mit. Als Absätze zählen nur Absätze mit Text.' })
        ]),
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
      return true;
    }
  });
  LW.funktionEcht('W7', 'zaehlen.zeigen');
})();
