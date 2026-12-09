/* == 98-wellen.js: Rechtschreibung beim Schreiben. Wellenlinien unter unbekannten Wörtern (CSS Custom Highlight API, wie 32-suchen.js). ==
   Die Linien stehen nie im Modell und nie im DOM der Seite: Sie sind Bereiche (Range) in CSS.highlights['lw-wellen'].
   Darum kommen sie in keinen Export, in keine Vorschau und nicht in die Vorführung (die zeichnen die Seite frisch).
   Geprüft wird nach einer Schreibpause, nur in sichtbaren Seiten und nur, wo sich der Text geändert hat, in kurzen Scheiben.
   Das Wörterbuch (89-sprache-rechtschreibung.js) lädt erst, wenn die erste Prüfung ansteht. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, ui = LW.ui, SP = LW.sprache = LW.sprache || {};
  var NAME = 'lw-wellen', PAUSE = 700, SCHEIBE = 8, HOECHSTENS = 6;
  var W = {
    an: LW.ablage.gemerkt('wellen', true) !== false,
    timer: null, ziel: 0, tippZeit: -1e9, weiter: null,
    stand: new WeakMap(),     // Element (Absatz oder Zelle) -> { text, funde }
    sicht: [], offen: [], funde: [],
    inArbeit: null,           // { el, frisch, start }: das Wort, an dem gerade geschrieben wird, bekommt noch keine Linie
    laedt: false, ladefehler: false
  };

  function hatApi() { return typeof CSS !== 'undefined' && !!CSS.highlights && typeof window.Highlight === 'function'; }
  function jetzt() { return performance.now(); }
  /* Linien gibt es nur dort, wo auch korrigiert werden kann. */
  function aktiv() {
    var d = LW.zustand.doc;
    return W.an && hatApi() && !!d && !d.nurLesen && LW.zustand.ansicht === 'editor' && LW.zustand.modus === 'bearbeiten';
  }
  function leere() {
    clearTimeout(W.weiter); W.weiter = null;
    W.sicht = []; W.offen = []; W.funde = [];
    if (hatApi()) CSS.highlights.delete(NAME);
  }

  /* ---------- Text der Anzeige: Einheit = Absatz oder Tabellenzelle in einem beschreibbaren Textrahmen ---------- */
  function sichtbareEinheiten() {
    var fl = document.getElementById('lw-arbeitsflaeche'), b = document.getElementById('lw-seiten');
    if (!fl || !b) return [];
    var f = fl.getBoundingClientRect(), out = [];
    Array.prototype.forEach.call(b.querySelectorAll('.lw-seite'), function (s) {
      var r = s.getBoundingClientRect();
      if (r.bottom < f.top - 200 || r.top > f.bottom + 200 || (!r.width && !r.height)) return;
      Array.prototype.forEach.call(s.querySelectorAll('.lw-rahmen[contenteditable="true"]'), function (rEl) {
        Array.prototype.forEach.call(rEl.querySelectorAll('p.lw-b, table.lw-tabelle td, table.lw-tabelle th, [data-lp-edit] > bs-a'), function (e) {
          if (!e.closest('.lw-fest') || e.matches('bs-a')) out.push(e);   // bs-a: Absatz in einem Lernpfad-Baustein (59-lp-suchen.js)
        });
      });
    });
    return out;
  }
  /* Text und Blätter (Textknoten, Zeilenumbruch, fester Platz) einer Einheit; gleiche Zählung wie im Modell (SP.textBlatt). */
  function lies(elm) {
    var w = document.createTreeWalker(elm, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, SP.textBlatt), n, text = '', blaetter = [];
    while ((n = w.nextNode())) {
      var t = n.nodeType === 3 ? n.nodeValue : (n.nodeName === 'BR' ? '\n' : '￼');
      blaetter.push({ n: n, pos: text.length, len: t.length });
      text += t;
    }
    var bEl = elm.closest('[data-block]'), f = bEl ? LW.block(bEl.getAttribute('data-block')) : null;
    return { el: elm, text: text, blaetter: blaetter, aus: !!(f && f.block && f.block.nichtPruefen === true) };   // aus: Prüfsprache «Diesen Absatz nicht prüfen»
  }
  function bereich(u, s, e) {
    var r = document.createRange(), start = false;
    for (var i = 0; i < u.blaetter.length; i++) {
      var b = u.blaetter[i];
      if (b.n.nodeType !== 3) continue;
      if (!start && s >= b.pos && s < b.pos + b.len) { if (s - b.pos > b.n.nodeValue.length) return null; r.setStart(b.n, s - b.pos); start = true; }
      if (start && e <= b.pos + b.len) { if (e - b.pos > b.n.nodeValue.length) return null; r.setEnd(b.n, e - b.pos); return r; }
    }
    return null;
  }
  /* Stelle der Schreibmarke im Text der Einheit (oder -1) */
  function markeIn(u) {
    var sel = window.getSelection();
    if (!sel.rangeCount || !sel.isCollapsed) return -1;
    var k = sel.getRangeAt(0).startContainer, off = sel.getRangeAt(0).startOffset;
    for (var i = 0; i < u.blaetter.length; i++) if (u.blaetter[i].n === k) return u.blaetter[i].pos + off;
    return -1;
  }
  function einheitDerMarke() {
    var sel = window.getSelection();
    if (!sel.rangeCount) return null;
    var k = sel.getRangeAt(0).startContainer, e = k.nodeType === 3 ? k.parentElement : k;
    return e && e.closest ? e.closest('td, th, p.lw-b, [data-lp-edit] > bs-a') : null;
  }

  /* ---------- Prüfen (in Scheiben) und Zeichnen ---------- */
  function plane(ms) {
    var t = jetzt(), ziel = Math.max(t + ms, W.tippZeit + PAUSE);
    if (W.timer && W.ziel <= ziel && W.ziel >= W.tippZeit + PAUSE) return;   // es läuft schon ein Wecker, der früh genug und nach der Schreibpause klingelt
    clearTimeout(W.timer);
    clearTimeout(W.weiter); W.weiter = null;
    W.ziel = ziel;
    W.timer = setTimeout(lauf, Math.max(0, ziel - t));
  }
  function lade() {
    if (W.laedt || W.ladefehler) return;
    W.laedt = true;
    var los = function () {
      SP.ladeRechtschreibung().then(function () { W.laedt = false; plane(0); }, function (e) {
        W.laedt = false; W.ladefehler = true;
        if (ui.fehler) ui.fehler('Die Rechtschreibprüfung liess sich nicht laden', e); else ui.toast('Die Rechtschreibprüfung liess sich nicht laden. Lade die Seite neu und versuche es noch einmal.', 'fehler');
      });
    };
    if (window.requestIdleCallback) window.requestIdleCallback(los, { timeout: 1500 }); else setTimeout(los, 50);
  }
  function lauf() {
    W.timer = null;
    clearTimeout(W.weiter); W.weiter = null;
    if (!aktiv()) { leere(); return; }
    if (!SP.rechtschreibungBereit || !SP.rechtschreibungBereit()) { lade(); return; }
    W.sicht = sichtbareEinheiten().map(lies);
    W.offen = W.sicht.filter(function (u) { var st = W.stand.get(u.el); return !st || st.text !== u.text || st.aus !== u.aus; });
    arbeite();
  }
  function arbeite() {
    W.weiter = null;
    var t0 = jetzt();
    while (W.offen.length) {
      var u = W.offen.shift(), funde = [];
      try { if (!u.aus && /\p{L}{2}/u.test(u.text)) funde = SP.pruefe(u.text, { ohneVorschlaege: true }); } catch (e) { console.error('LW Wellen', e); }
      W.stand.set(u.el, { text: u.text, aus: u.aus, funde: funde });
      if (W.offen.length && jetzt() - t0 > SCHEIBE) { W.weiter = setTimeout(arbeite, 0); return; }   // Platz für Tasten und Anzeige lassen
    }
    zeichne();
  }
  function zeichne() {
    if (!aktiv()) { leere(); return; }
    var h = new window.Highlight(), liste = [], halte = W.inArbeit, gehalten = false;
    W.sicht.forEach(function (u) {
      var st = W.stand.get(u.el);
      if (!st || st.text !== u.text || st.aus !== u.aus || !u.el.isConnected) return;
      var marke = halte && halte.el === u.el ? markeIn(u) : -1;
      st.funde.forEach(function (f) {
        if (marke >= 0 && f.start < marke && marke <= f.ende && (halte.frisch || halte.start === f.start)) {   // hier wird gerade geschrieben (wie in Word: Linie erst, wenn das Wort verlassen ist)
          halte.frisch = false; halte.start = f.start; gehalten = true; return;
        }
        var r = null;
        try { r = bereich(u, f.start, f.ende); } catch (e) { r = null; }
        if (!r || r.toString() !== f.wort) return;
        h.add(r);
        liste.push({ range: r, wort: f.wort });
      });
    });
    if (halte && !gehalten) W.inArbeit = null;
    W.funde = liste;
    if (liste.length) CSS.highlights.set(NAME, h); else CSS.highlights.delete(NAME);   // ohne Fund kein Eintrag (andere Module zählen CSS.highlights)
  }

  /* ---------- Welches Wort? ---------- */
  function fundBei(x, y) {
    for (var i = 0; i < W.funde.length; i++) {
      var rs;
      try { rs = W.funde[i].range.getClientRects(); } catch (e) { continue; }
      for (var j = 0; j < rs.length; j++) if (x >= rs[j].left - 1 && x <= rs[j].right + 1 && y >= rs[j].top - 1 && y <= rs[j].bottom + 1) return W.funde[i];
    }
    return null;
  }
  function fundAnMarke() {
    var sel = window.getSelection();
    if (!sel.rangeCount) return null;
    var r = sel.getRangeAt(0);
    for (var i = 0; i < W.funde.length; i++) {
      try {
        var f = W.funde[i].range;
        if (f.comparePoint(r.startContainer, r.startOffset) === 0 && f.comparePoint(r.endContainer, r.endOffset) === 0) return W.funde[i];
      } catch (e) { /* Bereich gehört zu einer neu gezeichneten Seite */ }
    }
    return null;
  }
  function gilt(f) { try { return f.range.startContainer.isConnected && f.range.toString() === f.wort; } catch (e) { return false; } }

  /* ---------- Handlungen ---------- */
  function ersetze(f, neu) {
    if (!gilt(f)) { ui.toast('Der Text hat sich inzwischen geändert.', 'hinweis'); plane(0); return false; }
    var r = f.range, a = r.startContainer, b = r.endContainer, so = r.startOffset, eo = r.endOffset;
    if (a.parentElement && a.parentElement.closest('[data-lp-edit]') && LW.lpSuchen) { var okLp = LW.lpSuchen.korrigiere(r, neu, 'Rechtschreibung: «' + f.wort + '» ersetzen'); plane(0); return okLp; }   // Lernpfad-Baustein: ins Modell
    var rEl = a.parentElement && a.parentElement.closest('.lw-rahmen');
    if (!rEl) return false;
    rEl.focus({ preventScroll: true });
    var sel = window.getSelection(), k = document.createRange();
    k.setStart(a, so); k.collapse(true);
    sel.removeAllRanges(); sel.addRange(k);
    var kl = SP.kleinsterErsatz(f.wort, neu);   // nur die Buchstaben ändern, die sich ändern: Fett, Marker oder Link mitten im Wort bleiben
    var ok = E.domBefehl('Rechtschreibung: «' + f.wort + '» ersetzen', function () {
      /* Textstücke des Wortes mit ihrer Stelle im Wort */
      var w = document.createTreeWalker(r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer, NodeFilter.SHOW_TEXT), n, stuecke = [], pos = 0;
      while ((n = w.nextNode())) {
        if (!r.intersectsNode(n)) continue;
        var von = n === a ? so : 0, bis = n === b ? eo : n.nodeValue.length;
        if (bis > von) { stuecke.push({ n: n, von: von, bis: bis, pos: pos }); pos += bis - von; }
      }
      var erst = true;
      stuecke.forEach(function (st) {
        var x = Math.max(kl.von, st.pos), y = Math.min(kl.bis, st.pos + (st.bis - st.von));
        st.ende = st.bis;   // Ende des Wortteils in diesem Textstück nach dem Ersetzen
        if (y <= x) return;
        var i = st.von + (x - st.pos), j = st.von + (y - st.pos), neuTeil = erst ? kl.text : '';
        st.n.replaceData(i, j - i, neuTeil);
        st.ende = st.bis - (j - i) + neuTeil.length;
        st.leer = st.n.nodeValue.length === 0;
        erst = false;
      });
      /* Schreibmarke hinter das Wort: Ende des letzten Wortteils, der noch Text hat */
      var m = document.createRange(), halt = null;
      stuecke.forEach(function (st) { if (!st.leer) halt = st; });
      if (halt) m.setStart(halt.n, Math.min(halt.ende, halt.n.nodeValue.length)); else m.setStart(stuecke[0].n, 0);
      m.collapse(true);
      /* leere Hüllen entfernen (ein <b> oder <mark>, dessen ganzer Text weggefallen ist) */
      stuecke.forEach(function (st) {
        if (!st.leer || st.n === m.startContainer) return;
        var k = st.n, e = k.parentNode;
        k.remove();
        while (e && e.nodeType === 1 && !e.firstChild && !e.matches('p, td, th, .lw-rahmen')) { var o = e.parentNode; e.remove(); e = o; }
      });
      sel.removeAllRanges(); sel.addRange(m);
    });
    plane(0);
    return ok;
  }
  function eintraege(f) {
    var v = [];
    try { v = SP.vorschlaege(f.wort.replace(/’/g, "'")).slice(0, HOECHSTENS); } catch (e) { v = []; }
    var out = v.map(function (x) { return { text: x, aktion: function () { ersetze(f, x); } }; });
    if (!out.length) out.push({ text: 'Kein Vorschlag', gesperrt: 'Für «' + f.wort + '» gibt es keinen Vorschlag.', aktion: function () {} });
    out.push('trenner');
    out.push({ text: 'Ignorieren', aktion: function () { SP.ignoriere(f.wort); } });
    out.push({ text: 'Zum Wörterbuch', aktion: function () { if (SP.eigenesWortHinzu(f.wort)) ui.toast('«' + f.wort + '» steht jetzt in deinen eigenen Wörtern.', 'ok'); } });
    return out;
  }

  /* ---------- Rechtsklick und Tastatur ----------
     Das Rechtsklick-Menü im Text baut der Kern (17-panel.js); Module können dort nur in der Mitte ergänzen (E.kontext).
     Die Vorschläge gehören nach oben: Darum merkt sich dieses Modul beim Rechtsklick die eigenen Einträge
     und stellt sie dem Menü voran, das der Kern im selben Ereignis öffnet. (Wunsch an den Kern: E.kontext mit «oben».) */
  var vorn = null, tastFund = null, tastZeit = -1e9;
  var kernMenu = ui.menu;
  ui.menu = function (x, y, liste) {
    var v = vorn; vorn = null;
    if (v && liste && liste.length) liste = v.concat(['trenner'], liste);
    return kernMenu.call(ui, x, y, liste);
  };
  document.addEventListener('contextmenu', function (e) {
    vorn = null;
    var kuenstlich = !e.isTrusted && !!tastFund;
    if (e.isTrusted && jetzt() - tastZeit < 800) { e.preventDefault(); e.stopPropagation(); return; }   // die Taste hat das Menü schon geöffnet
    var ziel = e.target && e.target.closest ? e.target.closest('#lw-seiten .lw-rahmen') : null;
    if (!ziel || !ziel.isContentEditable || !aktiv()) return;
    var f = kuenstlich ? tastFund : fundBei(e.clientX, e.clientY);
    if (!f || !gilt(f)) return;
    vorn = eintraege(f);
    setTimeout(function () { vorn = null; }, 0);
  }, true);
  /* Kontextmenü-Taste oder Umschalt+F10, wenn die Schreibmarke in einem Wort mit Wellenlinie steht */
  E.taste(function (ev) {
    if (!(ev.key === 'ContextMenu' || (ev.key === 'F10' && ev.shiftKey)) || ev.ctrlKey || ev.metaKey || ev.altKey) return false;
    if (!aktiv()) return false;
    var f = fundAnMarke();
    if (!f || !gilt(f)) return false;
    ev.preventDefault();
    var rs = f.range.getClientRects(), r = rs[0] || f.range.getBoundingClientRect();
    var ziel = f.range.startContainer.parentElement;
    tastFund = f; tastZeit = jetzt();
    try { ziel.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: Math.round(r.left), clientY: Math.round(r.bottom + 2) })); }
    finally { tastFund = null; }
    var erster = document.querySelector('#lw-menues .lw-menu .lw-menu-eintrag');
    if (erster) erster.focus();
    return true;
  });

  /* ---------- Ein- und ausschalten ---------- */
  function wellenGrund() {
    var d = LW.zustand.doc;
    if (LW.zustand.modus !== 'bearbeiten') return 'Die Wellenlinien gibt es nur im Modus «Bearbeiten».';
    if (d && d.nurLesen) return 'Dieses Dokument wird nur gelesen. Wellenlinien gibt es hier nicht.';
    if (!hatApi()) return 'Dieser Browser kann keine Wellenlinien zeichnen. Nimm «Rechtschreibung prüfen».';
    return true;
  }
  LW.befehl('sprache.wellen', {
    titel: 'Rechtschreibung beim Schreiben prüfen (Wellenlinien)',
    aktiv: wellenGrund,
    gedrueckt: function () { return W.an; },
    ausfuehren: function () {
      var g = wellenGrund();
      if (g !== true) { ui.toast(g, 'hinweis'); return false; }
      W.an = !W.an;
      LW.ablage.merke('wellen', W.an);
      if (W.an) plane(0); else { clearTimeout(W.timer); W.timer = null; leere(); }
      ui.toast(W.an ? 'Wellenlinien sind ein: Unbekannte Wörter bekommen eine Linie.' : 'Wellenlinien sind aus. «Rechtschreibung prüfen» geht weiter.', 'ok');
      return true;
    }
  });

  /* ---------- Anlässe ---------- */
  LW.an('tippt', function () {
    W.tippZeit = jetzt();
    if (!W.an) return;
    var e = einheitDerMarke();
    if (e) W.inArbeit = { el: e, frisch: true, start: -1 };
    plane(PAUSE);
  });
  LW.an('auswahl', function () { if (W.inArbeit && !W.timer) plane(250); });
  LW.an('doc-geaendert', function () { plane(200); });
  LW.an('doc-geladen', function () { W.stand = new WeakMap(); W.inArbeit = null; leere(); plane(300); });
  ['modus', 'ansicht', 'zoom', 'schau-ende'].forEach(function (n) { LW.an(n, function () { plane(120); }); });
  LW.an('sprache-woerter', function () { W.stand = new WeakMap(); plane(0); });
  LW.an('start', function () {
    var fl = document.getElementById('lw-arbeitsflaeche');
    if (fl) fl.addEventListener('scroll', function () { plane(150); }, { passive: true });
    window.addEventListener('resize', function () { plane(250); });
  });

  LW.wellen = {
    an: function () { return W.an; },
    funde: function () { return W.funde.filter(gilt).map(function (f) { return f.wort; }); },
    name: NAME
  };
})();
