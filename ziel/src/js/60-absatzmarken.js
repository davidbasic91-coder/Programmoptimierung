/* == 60-absatzmarken.js: Absatzmarken (¶ Absatzende, ↵ Zeilenumbruch, · Leerzeichen, → Tab). Besitzer: Leitung ==
   Der Motor (Funktion «create») ist Davids eigener Code (editor-zusatzfunktionen/absatzmarken.js, siehe LIZENZEN.md), hier angepasst.
   Grundsatz: reine Überlagerung. Die Zeichen liegen in einer eigenen Ebene .am-ebene an document.body und entstehen per CSS ::after aus einem
   data-Attribut. Es gibt keinen Textknoten, also nichts, was kopiert, gesucht, gezählt, geprüft oder gespeichert würde. Der Editor-DOM bleibt unverändert.
   Exporte: PDF (40-export-pdf.js) und Lernpfad-PDF messen eine eigene, ausgelagerte Kopie der Seiten, Word und PowerPoint rechnen aus dem Modell,
   der Druck blendet .am-ebene aus (@media print). Es braucht darum keinen Haken in den Exporten.
   Gilt nur im Editor im Modus «Bearbeiten» (Textrahmen, Tabellen, Textfelder, Formen, Folien, Lernpfad-Texte [data-lp-edit]). Gelesen werden nur sichtbare Seiten.
   Schnittstelle: LW.absatzmarken.an() / setze(bool) / ebene(). Befehl: ansicht.absatzmarken (⌘8 oder Strg+8), gemerkt unter «absatzmarken». */
(function () {
  'use strict';
  var LW = window.LW;

  // Ersetzte bzw. nicht betretbare Elemente: zählen als Inhalt, bekommen innen keine Marken.
  var ATOME = /^(img|video|audio|canvas|svg|math|iframe|object|embed|input|textarea|select|hr)$/;
  var UEBERSPRINGEN = /^(script|style|template|noscript|wbr)$/;
  // Reine Behälter: leer ergeben sie keinen Absatz.
  var BEHAELTER = /^(ul|ol|menu|dl|table|thead|tbody|tfoot|tr|colgroup|col)$/;
  var LEERRAUM = ' \t\n\r\f ';
  // Zusammenfassbarer Leerraum (U+00A0 gehört bewusst nicht dazu).
  var SICHTBARER_TEXT = /[^ \t\n\r\f ]/;


  function create(optionen) {
    optionen = optionen || {};
    var wurzel = optionen.root || document;
    var selektor = optionen.selector || '[contenteditable]:not([contenteditable="false"])';
    var kuerzel = optionen.shortcut !== false;

    var doc = wurzel.ownerDocument || (wurzel.nodeType === 9 ? wurzel : document);
    var fenster = doc.defaultView || window;

    var aktiv = false;
    var zerstoert = false;
    var ebene = null;
    var sonde = null;
    var vorrat = [];          // wiederverwendete Marken-Elemente
    var rahmen = 0;           // laufende requestAnimationFrame-Nummer
    var mutationen = null;
    var groessen = null;
    var beobachtet = new Set();
    var abmelden = [];

    /* ---------- Felder finden ---------- */

    // Ein Feld in einem anderen Feld wird mit dem äusseren erledigt, ausser dazwischen
    // liegt eine nicht editierbare Insel (die wird beim äusseren Feld übersprungen).
    function istEigenesFeld(el) {
      var kind = el;
      var eltern = el.parentElement;
      while (eltern) {
        if (kind.getAttribute('contenteditable') === 'false') return true;
        if (eltern.matches(selektor)) {
          return kind.getAttribute('contenteditable') === 'false';
        }
        kind = eltern;
        eltern = eltern.parentElement;
      }
      return true;
    }

    function findeFelder() {
      var liste = optionen.felder ? optionen.felder() : Array.prototype.slice.call(wurzel.querySelectorAll(selektor));   // felder: nur die Felder der sichtbaren Seiten
      if (!optionen.felder && wurzel.nodeType === 1 && wurzel.matches(selektor)) liste.unshift(wurzel);
      return liste.filter(function (el) {
        return !(ebene && ebene.contains(el)) && istEigenesFeld(el);
      });
    }

    /* ---------- Sammeln (nur lesen) ---------- */

    function sammle(felder) {
      var marken = [];
      var stile = new Map();
      var schnitte = new Map();
      var range = doc.createRange();
      var sichtfenster = {
        l: 0, t: 0,
        r: doc.documentElement.clientWidth || fenster.innerWidth,
        b: doc.documentElement.clientHeight || fenster.innerHeight
      };

      function stil(el) {
        var s = stile.get(el);
        if (!s) { s = fenster.getComputedStyle(el); stile.set(el, s); }
        return s;
      }

      function elternVon(el) {
        if (el.parentElement) return el.parentElement;
        var r = el.getRootNode();
        return r && r.host ? r.host : null;
      }

      function haeltAbsolute(s) {
        return s.position !== 'static' || (s.transform && s.transform !== 'none');
      }

      // Sichtbarer Bereich für den Inhalt von el: Sichtfenster, beschnitten durch alle
      // Vorfahren (samt el selbst), die ihren Überlauf abschneiden.
      function ausschnitt(el) {
        var fertig = schnitte.get(el);
        if (fertig) return fertig;
        var c = { l: sichtfenster.l, t: sichtfenster.t, r: sichtfenster.r, b: sichtfenster.b, weg: false };
        var cur = el;
        var flucht = null;    // 'absolute' / 'fixed': Vorfahren bis zum Bezugsblock schneiden nicht
        while (cur && cur.nodeType === 1) {
          var s = stil(cur);
          if (s.opacity === '0') c.weg = true;
          var imBezug = !flucht ||
            (flucht === 'absolute' && haeltAbsolute(s)) ||
            (flucht === 'fixed' && s.transform && s.transform !== 'none');
          if (imBezug) {
            flucht = null;
            if (cur !== doc.body && cur !== doc.documentElement && s.display !== 'inline') {
              var paint = /paint|strict|content/.test(s.contain || '');
              var sx = paint || s.overflowX !== 'visible';
              var sy = paint || s.overflowY !== 'visible';
              if (sx || sy) {
                var r = cur.getBoundingClientRect();
                var fx = cur.offsetWidth ? r.width / cur.offsetWidth : 1;
                var fy = cur.offsetHeight ? r.height / cur.offsetHeight : 1;
                if (sx) {
                  var links = r.left + cur.clientLeft * fx;
                  c.l = Math.max(c.l, links);
                  c.r = Math.min(c.r, links + cur.clientWidth * fx);
                }
                if (sy) {
                  var oben = r.top + cur.clientTop * fy;
                  c.t = Math.max(c.t, oben);
                  c.b = Math.min(c.b, oben + cur.clientHeight * fy);
                }
              }
            }
            if (s.position === 'absolute' || s.position === 'fixed') flucht = s.position;
          }
          cur = elternVon(cur);
        }
        schnitte.set(el, c);
        return c;
      }

      // Marke eintragen, falls ihr Ankerpunkt im sichtbaren Bereich liegt.
      function marke(art, rect, el) {
        if (stil(el).visibility !== 'visible') return;
        var c = ausschnitt(el);
        if (c.weg) return;
        var punkt = art === 'leer' || art === 'tab';
        var rtl = stil(el).direction === 'rtl';
        var x = punkt ? rect.left + rect.width / 2 : (rtl ? rect.left : rect.right);
        var y = rect.top + rect.height / 2;
        if (x < c.l - 1 || x > c.r + 1 || y < c.t || y > c.b) return;
        marken.push({
          art: art,
          x: punkt ? rect.left : x,
          y: rect.top,
          w: punkt ? rect.width : 0,
          h: rect.height,
          rtl: !punkt && rtl
        });
      }

      function letztesRechteck(liste) {
        for (var i = liste.length - 1; i >= 0; i--) {
          if (liste[i].height > 0) return liste[i];
        }
        return null;
      }

      function zeichenRechteck(node, von, bis) {
        range.setStart(node, von);
        range.setEnd(node, bis);
        return range.getClientRects();
      }

      function leerraumArt(el) {
        var s = stil(el);
        var k = s.whiteSpaceCollapse;
        if (k) {
          return {
            leer: k === 'preserve' || k === 'break-spaces',
            umbruch: k !== 'collapse' && k !== 'discard'
          };
        }
        var w = s.whiteSpace;
        var leer = w === 'pre' || w === 'pre-wrap' || w === 'break-spaces';
        return { leer: leer, umbruch: leer || w === 'pre-line' };
      }

      /* Ein «Lauf» ist der zusammenhängende Inline-Inhalt eines Blocks = ein Absatz. */

      function neuerLauf() {
        return {
          inhalt: false,
          ende: null,      // letzter dargestellter Inhalt (für die Lage von ¶)
          umbruch: null    // letzter <br> bzw. bewahrter Zeilenumbruch, noch unentschieden
        };
      }

      // Folgt nach einem Umbruch weiterer Inhalt, ist er echt und bekommt ↵.
      function neuerInhalt(lauf) {
        if (lauf.umbruch) {
          var u = lauf.umbruch;
          var r = u.rechteck();
          if (r) marke('umbruch', r, u.el);
          lauf.umbruch = null;
        }
        lauf.inhalt = true;
      }

      function neuerUmbruch(lauf, el, rechteck) {
        neuerInhalt(lauf);
        lauf.umbruch = { el: el, rechteck: rechteck };
        lauf.ende = null;
      }

      function schliesse(lauf) {
        if (!lauf.inhalt) return false;
        var r = null;
        var el = null;
        if (lauf.umbruch) {
          // Platzhalter-Umbruch am Blockende: kein ↵, aber er zeigt, wo ¶ hingehört.
          el = lauf.umbruch.el;
          r = lauf.umbruch.rechteck();
        } else if (lauf.ende) {
          el = lauf.ende.el;
          r = lauf.ende.rechteck();
        }
        if (r) marke('absatz', r, el);
        lauf.inhalt = false;
        lauf.ende = null;
        lauf.umbruch = null;
        return true;
      }

      function textEnde(node, el, index) {
        return {
          el: el,
          rechteck: function () {
            var t = node.data;
            var i = index;
            // Rückwärts, bis ein Zeichen ein Rechteck liefert (Ersatzpaare zusammenhalten).
            for (var versuche = 0; i >= 0 && versuche < 8; versuche++) {
              var von = i;
              var code = t.charCodeAt(i);
              if (code >= 0xdc00 && code <= 0xdfff && i > 0) von = i - 1;
              var r = letztesRechteck(zeichenRechteck(node, von, i + 1));
              if (r) return r;
              i = von - 1;
            }
            return null;
          }
        };
      }

      function bearbeiteText(node, el, lauf) {
        var t = node.data;
        if (!t) return;
        var ws = leerraumArt(el);
        var textBis = -1;   // letztes Nicht-Leerzeichen seit dem letzten Leerraum-Treffer

        function textAbschliessen() {
          if (textBis >= 0) {
            lauf.ende = textEnde(node, el, textBis);
            textBis = -1;
          }
        }

        for (var i = 0; i < t.length; i++) {
          var z = t.charAt(i);
          if (LEERRAUM.indexOf(z) === -1) {
            if (textBis < 0) neuerInhalt(lauf);
            textBis = i;
            continue;
          }
          if (z === '\n' && ws.umbruch) {
            textAbschliessen();
            (function (pos) {
              neuerUmbruch(lauf, el, function () {
                var liste = zeichenRechteck(node, pos, pos + 1);
                for (var k = 0; k < liste.length; k++) {
                  if (liste[k].height > 0) return liste[k];
                }
                return null;
              });
            })(i);
            continue;
          }
          // Dargestellt ist ein Leerraumzeichen nur, wenn es Breite hat. Vom Browser
          // zusammengefasste Zeichen liefern kein oder ein 0 px breites Rechteck.
          var rects = zeichenRechteck(node, i, i + 1);
          var r = null;
          for (var j = 0; j < rects.length; j++) {
            if (rects[j].width > 0.05 && rects[j].height > 0) { r = rects[j]; break; }
          }
          if (!r) continue;
          textAbschliessen();
          neuerInhalt(lauf);
          marke(z === '\t' ? 'tab' : 'leer', r, el);
          lauf.ende = textEnde(node, el, i);
        }
        textAbschliessen();
      }

      function atomEnde(el, eltern) {
        return {
          el: eltern,
          rechteck: function () {
            var r = el.getBoundingClientRect();
            if (!r.height && !r.width) return null;
            var zeile = (parseFloat(stil(eltern).fontSize) || 16) * 1.2;
            var h = Math.min(r.height || zeile, zeile);
            return { left: r.left, right: r.right, top: r.bottom - h, width: r.width, height: h };
          }
        };
      }

      // Leerer Absatz ohne <br>: ¶ an den Textanfang des Blocks.
      function leererAbsatz(el) {
        if (!el.getClientRects().length) return;
        var r = el.getBoundingClientRect();
        if (!r.height) return;
        var s = stil(el);
        var fx = el.offsetWidth ? r.width / el.offsetWidth : 1;
        var fy = el.offsetHeight ? r.height / el.offsetHeight : 1;
        function px(wert) { return parseFloat(wert) || 0; }
        var links = r.left + (px(s.borderLeftWidth) + px(s.paddingLeft)) * fx;
        var rechts = r.right - (px(s.borderRightWidth) + px(s.paddingRight)) * fx;
        var oben = r.top + (px(s.borderTopWidth) + px(s.paddingTop)) * fy;
        var zeile = (px(s.lineHeight) || px(s.fontSize) * 1.2) * fy;
        var x = links;
        if (s.textAlign === 'center') x = (links + rechts) / 2;
        else if (s.textAlign === 'right' || (s.direction === 'rtl' && s.textAlign === 'start') ||
                 (s.direction === 'ltr' && s.textAlign === 'end')) x = rechts;
        var schrift = Math.min(zeile, px(s.fontSize) * 1.2 * fy);
        var y = oben + (zeile - schrift) / 2;
        marke('absatz', { left: x, right: x, top: y, width: 0, height: schrift }, el);
      }

      function bearbeiteKinder(el, lauf, zustand) {
        for (var n = el.firstChild; n; n = n.nextSibling) {
          if (n.nodeType === 3) {
            bearbeiteText(n, el, lauf);
          } else if (n.nodeType === 1) {
            bearbeiteElement(n, el, lauf, zustand);
          }
        }
      }

      function bearbeiteElement(el, eltern, lauf, zustand) {
        var name = el.localName;
        if (UEBERSPRINGEN.test(name)) return;
        var s = stil(el);
        if (s.display === 'none') return;
        if (name === 'br') {
          neuerUmbruch(lauf, eltern, function () {
            return letztesRechteck(el.getClientRects());
          });
          return;
        }
        var ausserFluss = s.position === 'absolute' || s.position === 'fixed' ||
          (s.cssFloat && s.cssFloat !== 'none');
        var blockartig = !/^(inline|contents|ruby)/.test(s.display);
        var atom = ATOME.test(name) || el.getAttribute('contenteditable') === 'false';

        if (atom) {
          if (ausserFluss) return;
          if (blockartig) {
            schliesse(lauf);
            zustand.hatBlock = true;
          } else {
            neuerInhalt(lauf);
            lauf.ende = atomEnde(el, eltern);
          }
          return;
        }
        if (ausserFluss) {
          bearbeiteBlock(el);   // unterbricht den umgebenden Absatz nicht
        } else if (blockartig) {
          schliesse(lauf);
          zustand.hatBlock = true;
          bearbeiteBlock(el);
        } else {
          bearbeiteKinder(el, lauf, zustand);
        }
      }

      // Jeder Block setzt nur ¶ für seinen eigenen Inline-Inhalt; dadurch entstehen bei
      // verschachtelten Blöcken keine doppelten Marken.
      function bearbeiteBlock(el) {
        var lauf = neuerLauf();
        var zustand = { hatBlock: false, hatAbsatz: false };
        bearbeiteKinder(el, lauf, zustand);
        var geschlossen = schliesse(lauf);
        if (!geschlossen && !zustand.hatBlock && !BEHAELTER.test(el.localName)) {
          leererAbsatz(el);
        }
      }

      var rand = sichtfenster.b;   // eine Fensterhöhe Reserve für überlaufenden Text
      felder.forEach(function (feld) {
        if (!feld.isConnected || !feld.getClientRects().length) return;
        var r = feld.getBoundingClientRect();
        var s = stil(feld);
        var schneidet = s.overflowX !== 'visible' && s.overflowY !== 'visible';
        var reserve = schneidet ? 0 : rand;
        if (r.bottom < -reserve || r.top > sichtfenster.b + reserve ||
            r.right < -reserve || r.left > sichtfenster.r + reserve) return;
        bearbeiteBlock(feld);
      });

      return marken;
    }

    /* ---------- Zeichnen (nur in der eigenen Ebene) ---------- */

    var ZEICHEN = { absatz: '¶', umbruch: '↵', leer: '·', tab: '→' };

    function erzeugeEbene() {
      ebene = doc.createElement('div');
      ebene.className = 'am-ebene';
      ebene.setAttribute('aria-hidden', 'true');
      ebene.setAttribute('contenteditable', 'false');
      // Das Nötigste auch ohne Stylesheet, damit die Ebene nie Klicks abfängt.
      ebene.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;' +
        '-webkit-user-select:none;user-select:none;';
      sonde = doc.createElement('div');
      sonde.className = 'am-sonde';
      sonde.style.cssText = 'position:absolute;left:0;top:0;width:100px;height:100px;' +
        'visibility:hidden;pointer-events:none;';
      ebene.appendChild(sonde);
      vorrat = [];
    }

    function zeichne(marken) {
      // Eichen: gleicht transform/zoom auf body oder html aus.
      var p = sonde.getBoundingClientRect();
      var fx = p.width / 100 || 1;
      var fy = p.height / 100 || 1;

      for (var i = 0; i < marken.length; i++) {
        var m = marken[i];
        var el = vorrat[i];
        if (!el) {
          el = doc.createElement('div');
          vorrat.push(el);
          ebene.appendChild(el);
        }
        var hoehe = m.h / fy;
        var klasse = 'am-marke am-' + m.art + (m.rtl ? ' am-rtl' : '');
        var css = 'left:' + ((m.x - p.left) / fx).toFixed(2) + 'px;' +
          'top:' + ((m.y - p.top) / fy).toFixed(2) + 'px;' +
          'width:' + (m.w / fx).toFixed(2) + 'px;' +
          'height:' + hoehe.toFixed(2) + 'px;' +
          'line-height:' + hoehe.toFixed(2) + 'px;' +
          'font-size:' + (hoehe * 0.82).toFixed(2) + 'px;';
        if (el.className !== klasse) {
          el.className = klasse;
          el.setAttribute('data-am-zeichen', ZEICHEN[m.art]);
        }
        if (el._amCss !== css) {
          el._amCss = css;
          el.style.cssText = css;
        }
      }
      // Überzählige Marken bleiben im Vorrat und werden nur versteckt: Das spart Änderungen am DOM (03-glas.js beobachtet body).
      for (var j = marken.length; j < vorrat.length; j++) {
        if (vorrat[j].className !== 'am-marke am-weg') { vorrat[j].className = 'am-marke am-weg'; vorrat[j]._amCss = null; vorrat[j].style.cssText = ''; }
      }
      while (vorrat.length > Math.max(400, marken.length * 2)) ebene.removeChild(vorrat.pop());
    }

    function beobachteGroessen(felder) {
      if (!groessen) return;
      var jetzt = new Set(felder);
      if (doc.body) jetzt.add(doc.body);
      beobachtet.forEach(function (el) {
        if (!jetzt.has(el)) { groessen.unobserve(el); beobachtet.delete(el); }
      });
      jetzt.forEach(function (el) {
        if (!beobachtet.has(el)) { groessen.observe(el); beobachtet.add(el); }
      });
    }

    function rendere() {
      if (!aktiv || !doc.body) return;
      if (!ebene.isConnected) doc.body.appendChild(ebene);
      var felder = findeFelder();
      zeichne(sammle(felder));
      beobachteGroessen(felder);
    }

    function plane() {
      if (!aktiv || rahmen) return;
      rahmen = fenster.requestAnimationFrame(function () {
        rahmen = 0;
        rendere();
      });
    }

    function brichAb() {
      if (rahmen) fenster.cancelAnimationFrame(rahmen);
      rahmen = 0;
    }

    /* ---------- Beobachten ---------- */

    function hoere(ziel, typ, fn, opt) {
      if (!ziel || !ziel.addEventListener) return;
      ziel.addEventListener(typ, fn, opt);
      abmelden.push(function () { ziel.removeEventListener(typ, fn, opt); });
    }

    function starteBeobachtung() {
      var fang = { capture: true, passive: true };
      // capture: auch das Scrollen innerer Behälter kommt so an.
      ['scroll', 'input', 'compositionupdate', 'compositionend', 'focusin', 'focusout',
        'load', 'toggle', 'transitionend', 'transitioncancel', 'animationend'
      ].forEach(function (typ) { hoere(doc, typ, plane, fang); });
      if (wurzel !== doc && wurzel.nodeType === 11) {
        ['scroll', 'input'].forEach(function (typ) { hoere(wurzel, typ, plane, fang); });
      }
      hoere(fenster, 'resize', plane, { passive: true });
      hoere(fenster.visualViewport, 'resize', plane, { passive: true });
      hoere(fenster.visualViewport, 'scroll', plane, { passive: true });
      if (doc.fonts) {
        hoere(doc.fonts, 'loadingdone', plane);
        if (doc.fonts.ready) doc.fonts.ready.then(plane);
      }

      mutationen = new fenster.MutationObserver(function (eintraege) {
        for (var i = 0; i < eintraege.length; i++) {
          // Eigene Änderungen ignorieren, sonst Endlosschleife.
          if (!(ebene && ebene.contains(eintraege[i].target))) { plane(); return; }
        }
      });
      var was = { subtree: true, childList: true, attributes: true, characterData: true };
      mutationen.observe(doc.documentElement, was);
      if (wurzel !== doc && wurzel.nodeType === 11) mutationen.observe(wurzel, was);

      if (fenster.ResizeObserver) groessen = new fenster.ResizeObserver(plane);
    }

    function stoppeBeobachtung() {
      abmelden.forEach(function (fn) { fn(); });
      abmelden = [];
      if (mutationen) mutationen.disconnect();
      if (groessen) groessen.disconnect();
      mutationen = null;
      groessen = null;
      beobachtet.clear();
    }

    /* ---------- Öffentliche Schnittstelle ---------- */

    function melde() {
      doc.dispatchEvent(new fenster.CustomEvent('absatzmarken:toggle', {
        detail: { enabled: aktiv }
      }));
    }

    function enable() {
      if (aktiv || zerstoert) return;
      aktiv = true;
      erzeugeEbene();
      doc.body.appendChild(ebene);
      starteBeobachtung();
      rendere();
      melde();
    }

    function disable() {
      if (!aktiv) return;
      aktiv = false;
      brichAb();
      stoppeBeobachtung();
      if (ebene && ebene.parentNode) ebene.parentNode.removeChild(ebene);
      ebene = null;
      sonde = null;
      vorrat = [];
      melde();
    }

    function toggle() {
      if (aktiv) disable(); else enable();
    }

    function refresh() {
      if (!aktiv) return;
      brichAb();
      rendere();
    }

    function taste(e) {
      if (!e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code !== 'Digit8' && e.key !== '8') return;
      e.preventDefault();
      if (!e.repeat) toggle();
    }

    if (kuerzel) doc.addEventListener('keydown', taste, true);

    function destroy() {
      if (zerstoert) return;
      disable();
      zerstoert = true;
      if (kuerzel) doc.removeEventListener('keydown', taste, true);
    }

    return {
      enable: enable,
      disable: disable,
      toggle: toggle,
      isEnabled: function () { return aktiv; },
      refresh: refresh,
      destroy: destroy
    };
  }

  /* ---------- Anbindung ans Werkzeug ---------- */
  /* Beschreibbare Felder (Textrahmen, Tabellen, Textfelder, Lernpfad-Texte) und der Text in Formen (62-formen.js, nicht beschreibbar, wird aber angezeigt). */
  var SELEKTOR = '[contenteditable]:not([contenteditable="false"]), .lw-rahmen:not(.lw-master) .lw-form-text';
  var M = { an: LW.ablage.gemerkt('absatzmarken', false) === true, motor: null };

  /* Nur Seiten in der Nähe des Sichtfensters (eine Fensterhöhe Reserve): bei 155 Seiten sind das wenige. */
  function sichtbareFelder() {
    var seiten = document.getElementById('lw-seiten'), out = [];
    if (!seiten) return out;
    var h = window.innerHeight, w = window.innerWidth;
    Array.prototype.forEach.call(seiten.querySelectorAll('.lw-seite'), function (s) {
      var r = s.getBoundingClientRect();
      if (!r.width && !r.height) return;
      if (r.bottom < -h || r.top > 2 * h || r.right < -w || r.left > 2 * w) return;
      Array.prototype.forEach.call(s.querySelectorAll(SELEKTOR), function (f) { out.push(f); });
    });
    return out;
  }

  function erlaubt() {
    var d = LW.zustand.doc;
    return !!d && !d.nurLesen && LW.zustand.ansicht === 'editor' && LW.zustand.modus === 'bearbeiten' && !document.body.hasAttribute('data-schau');
  }
  function abgleich() {
    if (!M.motor) M.motor = create({ root: document.getElementById('lw-seiten') || document, selector: SELEKTOR, shortcut: false, felder: sichtbareFelder });
    var soll = M.an && erlaubt();
    if (soll && !M.motor.isEnabled()) M.motor.enable();
    else if (!soll && M.motor.isEnabled()) M.motor.disable();
    else if (soll) M.motor.refresh();
  }
  var plan = 0;
  function plane() { if (plan) return; plan = requestAnimationFrame(function () { plan = 0; abgleich(); }); }
  function setze(an) {
    an = !!an;
    M.an = an; LW.ablage.merke('absatzmarken', an);
    abgleich();
    LW.melde('befehl-neu');   // das Band liest den Zustand des Knopfs neu
    return an;
  }

  function grund() {
    var d = LW.zustand.doc;
    if (!d) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.ansicht !== 'editor') return 'Die Absatzmarken gibt es nur im Editor.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Die Absatzmarken gibt es nur im Modus «Bearbeiten».';
    if (d.nurLesen) return 'Dieses Dokument wird nur gelesen. Absatzmarken gibt es hier nicht.';
    return true;
  }
  if (LW.glas && LW.glas.symbol) LW.glas.symbol('absatzmarke', '<path d="M10.5 2.5v11M13 2.5v11M10.5 2.5H7a3 3 0 0 0 0 6h3.5"/>');
  LW.befehl('ansicht.absatzmarken', {
    titel: 'Absatzmarken ein- oder ausblenden', kuerzel: '⌘8', auchGeschuetzt: true,
    gedrueckt: function () { return M.an; },
    aktiv: grund,
    ausfuehren: function () {
      var g = grund();
      if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
      var jetzt = setze(!M.an);
      LW.ui.toast(jetzt ? 'Absatzmarken eingeblendet: ¶ Absatz, ↵ Zeilenumbruch, · Leerzeichen, → Tab. Sie stehen nur auf dem Bildschirm.' : 'Absatzmarken ausgeblendet.', 'ok');
      return true;
    }
  });

  /* Cmd+8 (Mac) oder Strg+8 (sonst). Kein anderes Kürzel des Werkzeugs belegt die 8. */
  document.addEventListener('keydown', function (e) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || (e.code !== 'Digit8' && e.key !== '8')) return;
    if (LW.ui.dialogOffen && LW.ui.dialogOffen()) return;
    e.preventDefault();
    if (!e.repeat) LW.fuehreAus('ansicht.absatzmarken');
  }, true);

  ['doc-geladen', 'doc-geaendert', 'modus', 'ansicht', 'zoom', 'seiten-wahl', 'schau-start', 'schau-ende', 'tippt', 'auswahl'].forEach(function (n) { LW.an(n, plane); });
  LW.an('start', function () {
    var fl = document.getElementById('lw-arbeitsflaeche');
    if (fl) fl.addEventListener('scroll', plane, { passive: true });
    plane();
  });

  LW.absatzmarken = {
    an: function () { return M.an; },
    setze: setze,
    ebene: function () { return document.querySelector('.am-ebene'); }
  };
})();
