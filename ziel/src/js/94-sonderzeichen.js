/* == 94-sonderzeichen.js: Sonderzeichen einfügen. Dialog mit Gruppen, Suche und «zuletzt benutzt». ==
   Herkunft: Basic Skills Studio, web/funktionen/sonderzeichen.js (Katalog der sechs Gruppen mit Codepunkt und Unicode-Namen, Namen der Gruppen) und
   web/ui/sonderzeichen.js (Palette, unsichtbare Zeichen werden mit Codepunkt beschriftet), Davids eigener Code. Angepasst: kein ES-Modul, Katalog als
   Liste von Codepunkten (das Zeichen wird daraus gebildet, damit unsichtbare Zeichen nicht falsch getippt sind); Einfügen als ein Rückgängig-Schritt über
   E.domBefehl; Suche und «zuletzt benutzt» neu. Das Datum des Studios (datumText) ist nicht übernommen: es steht nicht im Auftrag.
   Ablage: LW.ablage.wert('sonderzeichen') = { zuletzt: [Zeichen, …] } (höchstens 16), über alle Dokumente.
   Schnittstelle: LW.sonderzeichen.KATALOG, suche(text), zuletzt(), fuegeEin(zeichen). Befehl: sonderzeichen.zeigen. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var Z = LW.sonderzeichen = {};
  var KEY = 'sonderzeichen', MAX_ZULETZT = 16;

  var DATEN = [
    ['Anführungszeichen', [[0x00AB, 'LEFT-POINTING DOUBLE ANGLE QUOTATION MARK'], [0x00BB, 'RIGHT-POINTING DOUBLE ANGLE QUOTATION MARK'], [0x2039, 'SINGLE LEFT-POINTING ANGLE QUOTATION MARK'], [0x203A, 'SINGLE RIGHT-POINTING ANGLE QUOTATION MARK'], [0x201E, 'DOUBLE LOW-9 QUOTATION MARK'], [0x201C, 'LEFT DOUBLE QUOTATION MARK'], [0x201D, 'RIGHT DOUBLE QUOTATION MARK'], [0x201A, 'SINGLE LOW-9 QUOTATION MARK'], [0x2018, 'LEFT SINGLE QUOTATION MARK'], [0x2019, 'RIGHT SINGLE QUOTATION MARK']]],
    ['Pfeile', [[0x2192, 'RIGHTWARDS ARROW'], [0x2190, 'LEFTWARDS ARROW'], [0x2191, 'UPWARDS ARROW'], [0x2193, 'DOWNWARDS ARROW'], [0x2194, 'LEFT RIGHT ARROW'], [0x21D2, 'RIGHTWARDS DOUBLE ARROW'], [0x21D0, 'LEFTWARDS DOUBLE ARROW'], [0x21D4, 'LEFT RIGHT DOUBLE ARROW'], [0x2197, 'NORTH EAST ARROW'], [0x2198, 'SOUTH EAST ARROW']]],
    ['Mathematik', [[0x00D7, 'MULTIPLICATION SIGN'], [0x00F7, 'DIVISION SIGN'], [0x00B1, 'PLUS-MINUS SIGN'], [0x2260, 'NOT EQUAL TO'], [0x2248, 'ALMOST EQUAL TO'], [0x2264, 'LESS-THAN OR EQUAL TO'], [0x2265, 'GREATER-THAN OR EQUAL TO'], [0x2212, 'MINUS SIGN'], [0x00B7, 'MIDDLE DOT'], [0x00B0, 'DEGREE SIGN'], [0x221E, 'INFINITY'], [0x221A, 'SQUARE ROOT'], [0x2211, 'N-ARY SUMMATION'], [0x0025, 'PERCENT SIGN'], [0x2030, 'PER MILLE SIGN']]],
    ['Brüche', [[0x00BD, 'VULGAR FRACTION ONE HALF'], [0x2153, 'VULGAR FRACTION ONE THIRD'], [0x2154, 'VULGAR FRACTION TWO THIRDS'], [0x00BC, 'VULGAR FRACTION ONE QUARTER'], [0x00BE, 'VULGAR FRACTION THREE QUARTERS'], [0x2155, 'VULGAR FRACTION ONE FIFTH'], [0x215B, 'VULGAR FRACTION ONE EIGHTH']]],
    ['Striche', [[0x2013, 'EN DASH'], [0x2014, 'EM DASH'], [0x2011, 'NON-BREAKING HYPHEN'], [0x00AD, 'SOFT HYPHEN'], [0x2012, 'FIGURE DASH']]],
    ['Leerzeichen', [[0x00A0, 'NO-BREAK SPACE'], [0x202F, 'NARROW NO-BREAK SPACE'], [0x2002, 'EN SPACE'], [0x2003, 'EM SPACE'], [0x2005, 'FOUR-PER-EM SPACE'], [0x2007, 'FIGURE SPACE'], [0x2009, 'THIN SPACE'], [0x200A, 'HAIR SPACE'], [0x200B, 'ZERO WIDTH SPACE']]]
  ];
  var UNSICHTBAR = { 'Leerzeichen': true, 'Striche_00AD': true };
  function hex(n) { return 'U+' + ('0000' + n.toString(16).toUpperCase()).slice(-4); }
  Z.KATALOG = DATEN.map(function (g) {
    return { gruppe: g[0], zeichen: g[1].map(function (z) {
      return { zeichen: String.fromCodePoint(z[0]), codepunkt: hex(z[0]), unicodeName: z[1], sichtbar: !(UNSICHTBAR[g[0]] || UNSICHTBAR[g[0] + '_' + ('0000' + z[0].toString(16).toUpperCase()).slice(-4)]) };
    }) };
  });
  function alle() { var l = []; Z.KATALOG.forEach(function (g) { g.zeichen.forEach(function (z) { l.push({ gruppe: g.gruppe, z: z }); }); }); return l; }
  function finde(zeichen) { return alle().filter(function (x) { return x.z.zeichen === zeichen; })[0] || null; }

  /* Suche: Zeichen selbst, Codepunkt (mit oder ohne «U+»), Unicode-Name (englisch) oder Name der Gruppe. -> [{ gruppe, z }] */
  Z.suche = function (text) {
    var q = String(text || '').trim().toLowerCase().replace(/^u\+/, '');
    if (!q) return alle();
    return alle().filter(function (x) {
      return x.z.zeichen === String(text).trim() || x.z.codepunkt.toLowerCase().replace('u+', '').indexOf(q) >= 0 || x.z.unicodeName.toLowerCase().indexOf(q) >= 0 || x.gruppe.toLowerCase().indexOf(q) >= 0;
    });
  };

  /* ---------- zuletzt benutzt ---------- */
  var zuletzt = [], kette = Promise.resolve();
  Z.bereit = LW.ablage.wert(KEY).then(function (x) {
    zuletzt = (x && Array.isArray(x.zuletzt) ? x.zuletzt : []).filter(function (c) { return typeof c === 'string' && finde(c); }).slice(0, MAX_ZULETZT);
  }, function (e) { console.error('LW Sonderzeichen', e); });
  Z.zuletzt = function () { return zuletzt.slice(); };
  function merke(zeichen) {
    zuletzt = [zeichen].concat(zuletzt.filter(function (c) { return c !== zeichen; })).slice(0, MAX_ZULETZT);
    var kopie = zuletzt.slice();
    kette = kette.then(function () { return LW.ablage.wertSetzen(KEY, { zuletzt: kopie }); }).catch(function (e) { console.error('LW Sonderzeichen speichern', e); });
  }

  /* ---------- Einfügen: ein Rückgängig-Schritt an der Schreibmarke (eine Markierung wird ersetzt) ---------- */
  Z.fuegeEin = function (zeichen) {
    var g = LW.gesperrt(); if (g) { ui.toast(g, 'hinweis'); return false; }
    var x = finde(zeichen); if (!x) return false;
    E.syncAusDom();
    var ok = E.domBefehl('Sonderzeichen einfügen: ' + (x.z.sichtbar ? x.z.zeichen : x.z.codepunkt), function () { document.execCommand('insertText', false, zeichen); });
    if (ok) merke(zeichen);
    return ok;
  };

  LW.befehl('sonderzeichen.zeigen', {
    titel: 'Sonderzeichen einfügen',
    aktiv: function () { return LW.gesperrt() || (LW.zustand.ansicht === 'editor' ? true : 'Öffne zuerst ein Dokument.'); },
    ausfuehren: function () {
      E.syncAusDom();
      if (!E.auswahl().rahmenId) { ui.toast('Setze zuerst die Schreibmarke an die Stelle im Text, wo das Zeichen stehen soll.', 'hinweis'); return false; }
      var merk = E.merkeAuswahl(), dlg;
      var suche = el('input', { class: 'lw-eingabe lw-eingabe--klein', type: 'search', 'aria-label': 'Sonderzeichen suchen', placeholder: 'Suchen (Name, Gruppe oder Codepunkt)', 'data-zeichen': 'suche' });
      var halter = el('div', { class: 'lw-feldgruppe', 'data-zeichen': 'gruppen' });
      var stand = el('p', { class: 'lw-text-leise', role: 'status', 'aria-live': 'polite', 'data-zeichen': 'stand' });
      function knopf(x) {
        var b = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein lw-zeichen', 'data-zeichen-knopf': x.z.codepunkt, 'aria-label': (x.z.sichtbar ? x.z.zeichen + ' ' : '') + x.z.unicodeName.toLowerCase() + ', ' + x.z.codepunkt, title: x.z.unicodeName.toLowerCase() + ', ' + x.z.codepunkt }, x.z.sichtbar ? x.z.zeichen : x.z.codepunkt);
        b.addEventListener('click', function () {
          if (merk) E.setzeAuswahl(merk);
          if (Z.fuegeEin(x.z.zeichen)) {
            merk = E.merkeAuswahl() || merk;
            stand.textContent = 'Eingefügt: ' + (x.z.sichtbar ? x.z.zeichen + ' ' : '') + x.z.codepunkt + '.';
            zeichne(); var nach = halter.querySelector('[data-zeichen-knopf="' + x.z.codepunkt + '"]'); if (nach) nach.focus();
          }
        });
        return b;
      }
      function zeichne() {
        halter.textContent = '';
        var q = suche.value.trim();
        if (!q && zuletzt.length) {
          halter.appendChild(el('h3', { text: 'Zuletzt benutzt' }));
          halter.appendChild(el('div', { class: 'lw-zeichen-gitter', 'data-zeichen': 'zuletzt' }, zuletzt.map(function (c) { return knopf(finde(c)); })));
        }
        var treffer = Z.suche(q), je = {};
        treffer.forEach(function (x) { (je[x.gruppe] = je[x.gruppe] || []).push(x); });
        Z.KATALOG.forEach(function (g) {
          if (!je[g.gruppe]) return;
          halter.appendChild(el('h3', { text: g.gruppe }));
          halter.appendChild(el('div', { class: 'lw-zeichen-gitter', 'data-gruppe': g.gruppe }, je[g.gruppe].map(knopf)));
        });
        if (!treffer.length) halter.appendChild(el('p', { class: 'lw-text-leise', 'data-zeichen': 'leer', text: 'Kein Zeichen gefunden.' }));
      }
      suche.addEventListener('input', zeichne);
      suche.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); var erstes = halter.querySelector('.lw-zeichen'); if (erstes) erstes.click(); }
      });
      Z.bereit.then(zeichne);
      dlg = ui.dialog({ titel: 'Sonderzeichen', breite: 560,
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          el('p', { class: 'lw-text-leise', text: 'Ein Klick (oder Enter) fügt das Zeichen an der Schreibmarke ein. Das Fenster bleibt offen, bis du es schliesst. Enter im Suchfeld nimmt das erste Zeichen.' }),
          suche, stand, halter]),
        beimSchliessen: function () { setTimeout(function () { if (merk) E.setzeAuswahl(merk); }, 0); },
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
      return dlg && true;
    }
  });
})();
