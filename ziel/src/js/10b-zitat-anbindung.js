/* == 10b-zitat-anbindung.js: LW.einfuegenHtml(html, opt) -> true|false. Bindet window.einfuegenHtml (00b-zitat-einfuegen.js) an den Editor an:
   Übernimmt vorher das offene Tippen, setzt aus eingefügten <blockquote> echte Absätze der Vorlage «zitat» (der Editor kennt nur Absätze und Tabellen als Blöcke)
   und schliesst mit einem eigenen Rückgängig-Schritt «Zitat einfügen» ab. Nur im Modus «Bearbeiten»; sonst false und nichts verändert. == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor;
  var dom = function (t) { return document.createElement(t); };

  function zuAbsaetzen(bq, vorlage) {
    var teile = [], lose = null;
    function neu(inhaltsKnoten) {
      var p = dom('p'); p.className = 'lw-b'; p.setAttribute('data-vorlage', vorlage);
      inhaltsKnoten.forEach(function (n) { p.appendChild(n); });
      if (!p.firstChild) p.appendChild(dom('br'));
      return p;
    }
    Array.prototype.slice.call(bq.childNodes).forEach(function (k) {
      if (k.nodeType === 1 && k.tagName === 'P') {
        if (lose) { teile.push(neu(lose)); lose = null; }
        teile.push(neu(Array.prototype.slice.call(k.childNodes)));
      } else if (k.nodeType === 3 && !/\S/.test(k.nodeValue) && !lose) { /* Leerraum zwischen den Absätzen */ }
      else (lose = lose || []).push(k);
    });
    if (lose) teile.push(neu(lose));
    return teile;
  }

  LW.einfuegenHtml = function (html, opt) {
    var f = window.einfuegenHtml;
    if (typeof f !== 'function' || !LW.zustand.doc || LW.gesperrt()) return false;
    var vorlage = (opt && opt.vorlage) || 'zitat';
    E.syncAusDom();   // offenes Tippen ins Modell, das DOM ist danach der Stand vor dem Einfügen
    var ok = false;
    try { ok = f(html, opt) === true; } catch (e) { ok = false; }
    if (!ok) return false;
    var seiten = {};
    Array.prototype.slice.call(document.querySelectorAll('#lw-seiten .lw-rahmen blockquote')).forEach(function (bq) {
      var sEl = bq.closest('.lw-seite'); if (sEl) seiten[sEl.getAttribute('data-seite')] = true;
      var teile = zuAbsaetzen(bq, bq.getAttribute('data-vorlage') || vorlage);
      teile.forEach(function (p) { bq.parentNode.insertBefore(p, bq); });
      bq.remove();
    });
    var ids = Object.keys(seiten);
    if (!ids.length) { var a = E.auswahl(); if (a.seitenId) ids = [a.seitenId]; }
    ids.forEach(function (id) { E.markiereSchmutzig(id); });
    E.syncAusDom('Zitat einfügen');
    return true;
  };
})();
