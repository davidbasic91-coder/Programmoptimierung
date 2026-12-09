/* == 63-ausrichten.js: Ausrichten, verteilen, Reihenfolge, Grösse angleichen, drehen (P8). Besitzer: Paket B ==
   Die Rechenarbeit liegt im Kern (LW.objekte.ausrichten, verteilen, reihenfolge, setze). Hier: Befehle ausrichten.<art>, ein kleiner Dialog, ein Eintrag im Rechtsklick-Menü.
   Nicht gebaut: Hilfslinien und Einrasten beim Ziehen. Die vier Reihenfolge-Befehle sind die des Kerns (objekt.vorn, objekt.vor, objekt.zurueck, objekt.hinten). */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui, O = LW.objekte;
  var A = LW.ausrichten = {};
  var bezug = null;   // null = automatisch (ein Objekt: Seite, mehrere: Auswahl), sonst 'seite' | 'auswahl'
  var letzterKlick = null, auffrischen = null;   // auffrischen: aktualisiert den offenen Dialog, wenn sich die Auswahl ändert

  function anzahl() { return O.einheiten().length; }   // eine Gruppe zählt als ein Objekt
  function seiteWort() { var d = LW.zustand.doc; return d && d.art === 'praesentation' ? 'Folie' : 'Seite'; }
  A.bezug = function () {
    var b = bezug || (anzahl() > 1 ? 'auswahl' : 'seite');
    return b === 'auswahl' && anzahl() < 2 ? 'seite' : b;
  };
  function mitWahl(min, satz) {
    return function () {
      var g = O.grund(); if (g !== true) return g;
      var n = anzahl();
      if (!n) return 'Wähle zuerst ein Objekt: Klicke es an, oder drücke Esc in einem Textrahmen.';
      if (n < min) return satz;
      return true;
    };
  }
  var AUSRICHTEN = [
    ['links', 'Links ausrichten'], ['mitte', 'Waagrecht mittig ausrichten'], ['rechts', 'Rechts ausrichten'],
    ['oben', 'Oben ausrichten'], ['zentrum', 'Senkrecht mittig ausrichten'], ['unten', 'Unten ausrichten']
  ];
  AUSRICHTEN.forEach(function (x) {
    LW.befehl('ausrichten.' + x[0], { titel: x[1], aktiv: mitWahl(1), ausfuehren: function () { return O.ausrichten(x[0], A.bezug()); } });
  });
  LW.befehl('ausrichten.verteilen-h', { titel: 'Waagrecht gleichmässig verteilen', aktiv: mitWahl(3, 'Zum Verteilen braucht es mindestens drei gewählte Objekte. Wähle mehrere mit Umschalt+Klick.'), ausfuehren: function () { return O.verteilen('h'); } });
  LW.befehl('ausrichten.verteilen-v', { titel: 'Senkrecht gleichmässig verteilen', aktiv: mitWahl(3, 'Zum Verteilen braucht es mindestens drei gewählte Objekte. Wähle mehrere mit Umschalt+Klick.'), ausfuehren: function () { return O.verteilen('v'); } });

  /* Grösse angleichen: Vorbild ist das zuerst gewählte Objekt */
  var ZWEI = 'Zum Angleichen wähle mindestens zwei Objekte. Das zuerst gewählte ist das Vorbild.';
  function angleichen(was, titel) {
    var l = O.gewaehlteRahmen(); if (O.einheiten().length < 2) { ui.toast(ZWEI, 'hinweis'); return false; }
    var v = O.logik.kasten(O.einheiten()[0]), w = {};   // Vorbild: das zuerst gewählte Objekt (eine Gruppe mit ihrer Gesamtgrösse)
    if (was !== 'hoehe') w.b = v.b;
    if (was !== 'breite') w.h = v.h;
    return O.setze(w, titel);
  }
  LW.befehl('ausrichten.gleich-breite', { titel: 'Gleiche Breite (wie das zuerst gewählte)', aktiv: mitWahl(2, ZWEI), ausfuehren: function () { return angleichen('breite', 'Gleiche Breite'); } });
  LW.befehl('ausrichten.gleich-hoehe', { titel: 'Gleiche Höhe (wie das zuerst gewählte)', aktiv: mitWahl(2, ZWEI), ausfuehren: function () { return angleichen('hoehe', 'Gleiche Höhe'); } });
  LW.befehl('ausrichten.gleich-groesse', { titel: 'Gleiche Grösse (wie das zuerst gewählte)', aktiv: mitWahl(2, ZWEI), ausfuehren: function () { return angleichen('beide', 'Gleiche Grösse'); } });

  LW.befehl('ausrichten.drehen90', { titel: 'Um 90° drehen', aktiv: mitWahl(1), ausfuehren: function () {
    if (O.sperreMeldet(O.gewaehlteRahmen(), 'gedreht')) return false;
    return O.aendere('Um 90° drehen', function (liste, doc, seite) { O.logik.drehe90(liste, seite); });   // Gruppen drehen als Ganzes (um die Mitte des Gruppenrahmens)
  } });
  function spiegelnBefehl(achse, titel) {
    return { titel: titel, aktiv: function () {
      var a = mitWahl(1)(); if (a !== true) return a;
      return O.logik.spiegelGrund(O.gewaehlteRahmen());
    }, ausfuehren: function () {
      var l = O.gewaehlteRahmen(), g = O.logik.spiegelGrund(l);
      if (g !== true) { ui.toast(g, 'hinweis'); return false; }
      if (O.sperreMeldet(l, 'gespiegelt')) return false;
      return O.aendere(titel, function (liste, doc, seite) { O.logik.spiegele(liste, achse, seite); });   // jedes Objekt für sich, eine Gruppe als Ganzes (K-11b)
    } };
  }
  LW.befehl('ausrichten.spiegeln-h', spiegelnBefehl('h', 'Waagrecht spiegeln'));
  LW.befehl('ausrichten.spiegeln-v', spiegelnBefehl('v', 'Senkrecht spiegeln'));
  LW.befehl('ausrichten.drehung-null', { titel: 'Drehung zurücksetzen', aktiv: function () {
    var a = mitWahl(1)(); if (a !== true) return a;
    return O.gewaehlteRahmen().some(function (r) { return +r.drehung; }) ? true : 'Die gewählten Objekte sind nicht gedreht.';
  }, ausfuehren: function () {
    if (O.sperreMeldet(O.gewaehlteRahmen(), 'gedreht')) return false;
    return O.aendere('Drehung zurücksetzen', function (liste, doc, seite) {
      O.logik.einheiten(liste, seite).forEach(function (u) {   // eine gedrehte Gruppe wird als Ganzes aufgerichtet, sonst verliert jedes Objekt seine Drehung
        var th = u.length > 1 && O.logik.gruppenWinkel ? O.logik.gruppenWinkel(seite, u) : 0;
        if (th) O.logik.dreheGruppe(seite, u, -th); else u.forEach(function (r) { delete r.drehung; });
      });
    });
  } });

  /* ---------- Einträge (für Dialog und Rechtsklick) ---------- */
  var GRUPPEN = [
    ['Ausrichten', AUSRICHTEN.map(function (x) { return ['ausrichten.' + x[0], x[1]]; })],
    ['Verteilen', [['ausrichten.verteilen-h', 'Waagrecht verteilen'], ['ausrichten.verteilen-v', 'Senkrecht verteilen']]],
    ['Reihenfolge', [['objekt.vorn', 'Ganz nach vorn'], ['objekt.vor', 'Eine Ebene nach vorn'], ['objekt.zurueck', 'Eine Ebene nach hinten'], ['objekt.hinten', 'Ganz nach hinten']]],
    ['Grösse und Drehung', [['ausrichten.gleich-breite', 'Gleiche Breite'], ['ausrichten.gleich-hoehe', 'Gleiche Höhe'], ['ausrichten.gleich-groesse', 'Gleiche Grösse'],
      ['ausrichten.drehen90', 'Um 90° drehen'], ['ausrichten.drehung-null', 'Drehung zurücksetzen'],
      ['ausrichten.spiegeln-h', 'Waagrecht spiegeln'], ['ausrichten.spiegeln-v', 'Senkrecht spiegeln']]]
  ];
  function menueEintraege() {
    var out = [];
    GRUPPEN.forEach(function (g, i) {
      if (i) out.push('trenner');
      g[1].forEach(function (e) {
        var a = LW.befehlAktiv(e[0]);
        out.push({ text: e[1], gesperrt: a === true ? false : (a || 'Das geht gerade nicht.'), aktion: function () { LW.fuehreAus(e[0]); } });
      });
    });
    out.push('trenner');
    out.push({ text: 'Lage und Grösse …', gesperrt: (function () { var a = LW.befehlAktiv('objekt.lage'); return a === true ? false : a; })(), aktion: function () { LW.fuehreAus('objekt.lage'); } });
    return out;
  }
  A.menueEintraege = menueEintraege;

  document.addEventListener('contextmenu', function (e) { letzterKlick = { x: e.clientX, y: e.clientY }; }, true);
  O.kontext(function (liste) {
    return liste.length ? [{ text: 'Ausrichten …', aktion: function () {
      var p = letzterKlick || { x: 300, y: 200 };
      setTimeout(function () { ui.menu(p.x, p.y, menueEintraege()); }, 0);
    } }] : [];
  });

  /* ---------- Dialog ---------- */
  function zeigen() {
    var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var knoepfe = [], dlg;
    var hinweis = el('p', { class: 'lw-text-leise', role: 'status' });
    var segSeite = el('button', { type: 'button', 'data-bezug': 'seite', on: { click: function () { bezug = 'seite'; neuZeichnen(); } } }, 'Zur ' + seiteWort());
    var segWahl = el('button', { type: 'button', 'data-bezug': 'auswahl', on: { click: function () { if (anzahl() < 2) { ui.toast('Zum Ausrichten an der Auswahl wähle mindestens zwei Objekte.', 'hinweis'); return; } bezug = 'auswahl'; neuZeichnen(); } } }, 'Zur Auswahl');
    var seg = el('div', { class: 'lw-segment', role: 'group', 'aria-label': 'Woran ausrichten' }, [segSeite, segWahl]);
    var inhalt = el('div', { class: 'lw-aus-dialog' }, [hinweis, el('div', { class: 'lw-aus-gruppe' }, [el('h3', { text: 'Ausrichten an' }), seg])]);
    GRUPPEN.forEach(function (gr) {
      var reihe = el('div', { class: 'lw-aus-reihe' });
      gr[1].forEach(function (e) {
        var b = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein', 'data-befehl': e[0], text: e[1], on: { click: function () {
          if (b.getAttribute('aria-disabled') === 'true') { ui.toast(LW.befehlAktiv(e[0]), 'hinweis'); return; }
          LW.fuehreAus(e[0]); b.focus(); neuZeichnen();
        } } });
        knoepfe.push({ b: b, id: e[0] }); reihe.appendChild(b);
      });
      inhalt.appendChild(el('div', { class: 'lw-aus-gruppe' }, [el('h3', { text: gr[0] }), reihe]));
    });
    var lage = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein', 'data-befehl': 'objekt.lage', text: 'Lage und Grösse …', on: { click: function () {
      if (lage.getAttribute('aria-disabled') === 'true') { ui.toast(LW.befehlAktiv('objekt.lage'), 'hinweis'); return; }
      dlg.schliessen(); LW.fuehreAus('objekt.lage');
    } } });
    knoepfe.push({ b: lage, id: 'objekt.lage' });
    inhalt.appendChild(el('div', { class: 'lw-aus-gruppe' }, [el('h3', { text: 'Genau' }), el('div', { class: 'lw-aus-reihe' }, [lage])]));
    function neuZeichnen() {
      var n = anzahl(), b = A.bezug();
      hinweis.textContent = n ? (n === 1 ? 'Ein Objekt gewählt.' : n + ' Objekte gewählt.') + ' Das zuerst gewählte ist das Vorbild beim Angleichen der Grösse.'
        : 'Noch nichts gewählt. Klicke ein Objekt an, mehrere wählst du mit Umschalt+Klick.';
      segSeite.setAttribute('aria-pressed', b === 'seite' ? 'true' : 'false');
      segWahl.setAttribute('aria-pressed', b === 'auswahl' ? 'true' : 'false');
      segWahl.setAttribute('aria-disabled', n < 2 ? 'true' : 'false'); segWahl.title = n < 2 ? 'Dafür braucht es mindestens zwei gewählte Objekte.' : '';
      knoepfe.forEach(function (k) {
        var a = LW.befehlAktiv(k.id);
        if (a === true) { k.b.removeAttribute('aria-disabled'); k.b.title = ''; } else { k.b.setAttribute('aria-disabled', 'true'); k.b.title = typeof a === 'string' ? a : ''; }
      });
    }
    neuZeichnen(); auffrischen = neuZeichnen;
    dlg = ui.dialog({ titel: 'Ausrichten und anordnen', breite: 520, klasse: 'lw-dialog--ausrichten', inhalt: inhalt, knoepfe: [{ text: 'Schliessen', art: 'ghost' }], beimSchliessen: function () { auffrischen = null; } });
    return true;
  }
  LW.befehl('ausrichten.zeigen', { titel: 'Ausrichten, verteilen, anordnen', funktion: 'P8', aktiv: O.grund, ausfuehren: zeigen });
  LW.an('doc-geladen', function () { bezug = null; });
  LW.an('objekt-auswahl', function () { if (auffrischen) auffrischen(); });
  LW.funktionEcht('P8', 'ausrichten.zeigen');
})();
