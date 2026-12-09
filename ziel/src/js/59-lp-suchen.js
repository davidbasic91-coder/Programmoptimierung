/* == 59-lp-suchen.js: Lernpfad-Bausteine (typ 'lp') für Suchen/Ersetzen (32-suchen.js), Rechtschreibung (89-…, 98-wellen.js) ==
   Eine Einheit ist ein Absatz eines Studio-Textwerts (props …/text/absaetze/<i>), geliefert von LW.lpExport.htmlStellen (mit zeiger, absatz).
   Die Zuordnung zur Anzeige läuft über den Zeiger: bs-t[data-text=<zeiger>] > bs-a[data-absatz=<i>] im Block (nicht über die Reihenfolge).
   Stellen ohne Zeiger (alter HTML-Baustein, Bildbeschreibung) werden nicht gesucht: Sie haben keine bearbeitbare Stelle auf der Seite.
   LW.lpSuchen.einheiten(block, seitenId, doc) -> [{ art, seite, block, zelle:null, lp:{zeiger, absatz, text}, ref (Objekt mit .html), text }]
   LW.lpSuchen.elFuer(treffer)   -> bs-a-Element des Treffers (oder null, wenn die Anzeige nicht zum Modell passt)
   LW.lpSuchen.korrigiere(range, neu, titel) -> Wort in der Anzeige (Range in einem bs-a) im Modell ersetzen, ein Rückgängig-Schritt */
(function () {
  'use strict';
  var LW = window.LW;
  var L = LW.lpSuchen = {};

  L.einheiten = function (block, seitenId, doc) {
    if (!block || block.typ !== 'lp' || !LW.lpExport) return [];
    var out = [];
    LW.lpExport.htmlStellen(block, doc).forEach(function (st) {
      if (typeof st.zeiger !== 'string' || typeof st.absatz !== 'number') return;
      var text = LW.textAus(st.html);
      out.push({ art: 'absatz', seite: seitenId, block: block.id, zelle: null, lp: { zeiger: st.zeiger, absatz: st.absatz, text: text }, ref: LW.lpExport.stelleRef(st), text: text });
    });
    return out;
  };

  /* Text der Anzeige wie im Modell: Textknoten und Zeilenumbrüche (ohne den Platzhalter der leeren Zeile) */
  function domText(elm) {
    var w = document.createTreeWalker(elm, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: function (n) {
      return n.nodeType === 3 ? 1 : (n.nodeName === 'BR' && !n.hasAttribute('data-platzhalter') ? 1 : 3);
    } }), n, t = '';
    while ((n = w.nextNode())) t += n.nodeType === 3 ? n.nodeValue : '\n';
    return t;
  }
  function absatzEl(blockEl, zeiger, absatz) {
    var ts = blockEl.querySelectorAll('bs-t[data-text]');
    for (var i = 0; i < ts.length; i++) {
      if (ts[i].getAttribute('data-text') !== zeiger || ts[i].hasAttribute('data-wurzel')) continue;
      var a = ts[i].querySelector(':scope > bs-a[data-absatz="' + absatz + '"]');
      if (a) return a;
    }
    return null;
  }
  L.elFuer = function (t) {
    if (!t || !t.lp) return null;
    var s = document.querySelector('#lw-seiten .lw-seite[data-seite="' + t.seite + '"]');
    var b = s && s.querySelector('[data-block="' + t.block + '"]');
    var a = b && absatzEl(b, t.lp.zeiger, t.lp.absatz);
    return a && domText(a) === t.lp.text ? a : null;
  };

  /* Wort in der Anzeige ersetzen (Rechtschreibung auf lp-Text). range liegt in einem bs-a; Format-Marken bleiben (kleinster Ersatz). */
  L.korrigiere = function (range, neu, titel) {
    var k = range.startContainer, e = k.nodeType === 3 ? k.parentElement : k;
    var a = e && e.closest && e.closest('bs-a[data-absatz]'), tEl = a && a.closest('bs-t[data-text]');
    var bEl = a && a.closest('.lw-fest[data-typ="lp"][data-block]'), sEl = bEl && bEl.closest('.lw-seite[data-seite]');
    if (!a || !tEl || !bEl || !sEl) return false;
    var wort = range.toString(), start = textVor(a, range.startContainer, range.startOffset);
    var zeiger = tEl.getAttribute('data-text'), absatz = +a.getAttribute('data-absatz'), bid = bEl.getAttribute('data-block'), sid = sEl.getAttribute('data-seite');
    var SP = LW.sprache, S = LW.suchen;
    if (!SP || !SP.kleinsterErsatz || !S || !S.ersetzeImHtml) return false;
    return LW.aendern(titel || 'Rechtschreibung: «' + wort + '» ersetzen', function (doc) {
      var bl = null;
      doc.seiten.forEach(function (se) { se.rahmen.forEach(function (r) { (r.bloecke || []).forEach(function (b) { if (b.id === bid) bl = b; }); }); });
      if (!bl) throw new Error('Der Text hat sich inzwischen geändert.');
      var st = LW.lpExport.htmlStellen(bl, doc).filter(function (x) { return x.zeiger === zeiger && x.absatz === absatz; })[0];
      if (!st || LW.textAus(st.html).slice(start, start + wort.length) !== wort) throw new Error('Der Text hat sich inzwischen geändert.');
      var kl = SP.kleinsterErsatz(wort, neu);
      st.setze(S.ersetzeImHtml(st.html, start + kl.von, start + kl.bis, kl.text));
    }, { seiten: [sid] });
  };
  /* Stelle (Zeichen im Absatztext) eines Punktes in der Anzeige */
  function textVor(a, knoten, off) {
    var w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: function (n) {
      return n.nodeType === 3 ? 1 : (n.nodeName === 'BR' && !n.hasAttribute('data-platzhalter') ? 1 : 3);
    } }), n, pos = 0;
    while ((n = w.nextNode())) {
      if (n === knoten) return pos + off;
      pos += n.nodeType === 3 ? n.nodeValue.length : 1;
    }
    return pos;
  }
})();
