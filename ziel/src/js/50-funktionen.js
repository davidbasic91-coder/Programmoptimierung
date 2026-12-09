/* == 50-funktionen.js: Ansicht «Funktionen» (sichtbar: «Funktionsverzeichnis», erreichbar über das Hilfe-Menü und ⌘K): 68 Funktionen und 568 DesignCraft-Befehle, mit Suche und Filter. Besitzer: Verzeichnisse == */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui;

  var zust = { modus: 'funktionen', suche: '', stand: 'alle', etappe: 'alle' };
  var refs = {};

  function sektion() { return document.getElementById('ansicht-funktionen'); }
  function ziel(f) { return f.mergedInto || f.id; }
  function istEcht(f) { return !!LW.echt[ziel(f)]; }
  function etappeNr(nr) { return LW.etappe(nr); }
  function etappeText(nr) { var e = etappeNr(nr); return e ? e + ' · ' + LW.ETAPPEN[e] : '–'; }
  function woerter(t) { return String(t).toLowerCase().split(/\s+/).filter(Boolean); }
  function passt(heu, suche) {
    var h = String(heu).toLowerCase(), w = woerter(suche);
    for (var i = 0; i < w.length; i++) { if (h.indexOf(w[i]) < 0) return false; }
    return true;
  }
  function menuText(b) { return b.menu && b.menu.length ? b.menu.join(' › ') : '–'; }

  /* ---------- Zeilen ---------- */
  function funktionsZeile(f) {
    var z = ziel(f), echt = !!LW.echt[z];
    var namenZelle = el('td', {}, [
      el('button', { type: 'button', class: 'lw-knopf lw-knopf--leise', text: f.name }),
      f.mergedInto ? el('div', { class: 'lw-text-leise', text: 'zusammengelegt mit ' + f.mergedInto }) : null
    ]);
    var stand = el('td', {}, [echt
      ? el('span', { class: 'lw-marke-stand lw-marke-stand--echt', text: 'echt' })
      : el('span', { class: 'lw-marke-stand lw-marke-stand--gespielt', text: 'noch nicht verfügbar' })]);
    return el('tr', { data: { funktion: f.id }, on: { click: function () { LW.auskunft(z); } } }, [
      el('td', { class: 'lw-spalte-id', text: f.id }),
      namenZelle,
      el('td', { class: 'lw-fn-etappe', text: etappeText(f.id) }),
      stand,
      el('td', {}, LW.standChip(f.designcraft)),
      el('td', {}, LW.standChip(f.wordcraft)),
      el('td', {}, LW.standChip(f.deckcraft))
    ]);
  }
  function befehlsZeile(b) {
    return el('tr', { data: { befehl: b.id } }, [
      el('td', { class: 'lw-spalte-id', text: b.id }),
      el('td', { text: b.label }),
      el('td', { text: menuText(b) })
    ]);
  }

  /* ---------- Aktualisieren: Filter anwenden, Tabelle und Zähler füllen ---------- */
  function aktualisiere() {
    if (!refs.koerper) return;
    zust.suche = refs.suche.value;
    var fn = zust.modus === 'funktionen', zeilen = [], gesamt = 0;
    if (fn) {
      zust.stand = refs.stand.value; zust.etappe = refs.etappe.value;
      gesamt = LW.FUNKTIONEN.length;
      LW.FUNKTIONEN.forEach(function (f) {
        if (zust.stand === 'echt' && !istEcht(f)) return;
        if (zust.stand === 'gespielt' && istEcht(f)) return;
        if (zust.etappe !== 'alle' && String(etappeNr(f.id)) !== zust.etappe) return;
        if (!passt([f.id, f.name, LW.ETAPPEN[etappeNr(f.id)] || ''].join(' '), zust.suche)) return;
        zeilen.push(funktionsZeile(f));
      });
    } else {
      gesamt = LW.DC_BEFEHLE.length;
      LW.DC_BEFEHLE.forEach(function (b) {
        if (!passt([b.id, b.label, menuText(b)].join(' '), zust.suche)) return;
        zeilen.push(befehlsZeile(b));
      });
    }
    refs.koerper.textContent = '';
    zeilen.forEach(function (z) { refs.koerper.appendChild(z); });
    refs.zahl.textContent = zeilen.length + ' von ' + gesamt;
    refs.rahmen.hidden = zeilen.length === 0;
    refs.leer.hidden = zeilen.length > 0;
  }

  /* ---------- Tabelle: Kopfzeile und Körper für die gewählte Liste (der Kopf der Ansicht bleibt stehen) ---------- */
  function zeichneTabelle(mitBewegung) {
    var fn = zust.modus === 'funktionen';
    var kopfzeile = fn
      ? ['Nr.', 'Funktion', 'Etappe', 'Stand hier', 'DesignCraft', 'WordCraft', 'DeckCraft']
      : ['Befehl', 'Name', 'Menü'];
    refs.koerper = el('tbody');
    refs.tabelle = el('table', { class: 'lw-tabelle-ui' }, [
      el('thead', {}, el('tr', {}, kopfzeile.map(function (t, i) { return el('th', { scope: 'col', class: i === 0 ? 'lw-spalte-id' : null, text: t }); }))),
      refs.koerper
    ]);
    refs.rahmen.textContent = '';
    refs.rahmen.appendChild(refs.tabelle);
    refs.rahmen.scrollTop = 0;
    refs.filter.forEach(function (f) { f.hidden = !fn; });
    refs.fuss.hidden = !fn;
    if (mitBewegung) { refs.rahmen.classList.remove('lw-herein'); void refs.rahmen.offsetWidth; refs.rahmen.classList.add('lw-herein'); }
    aktualisiere();
  }

  /* ---------- Gerüst zeichnen ---------- */
  function zeichne() {
    var s = sektion(); if (!s) return;
    s.textContent = '';

    function umschalter(wert, text) {
      return el('button', { type: 'button', 'aria-pressed': zust.modus === wert ? 'true' : 'false', text: text, data: { liste: wert },
        on: { click: function () {
          if (zust.modus === wert) return;
          zust.modus = wert; zust.suche = ''; refs.suche.value = '';
          Array.prototype.forEach.call(refs.segment.children, function (k) { if (k.getAttribute('data-liste')) k.setAttribute('aria-pressed', k.getAttribute('data-liste') === wert ? 'true' : 'false'); });
          zeichneTabelle(true);
        } } });
    }
    function paar(wort, feld) { return el('label', { class: 'lw-an-paar' }, [el('span', { text: wort }), feld]); }
    refs.suche = el('input', { type: 'search', 'aria-label': 'Suchen', placeholder: 'Suchen', value: zust.suche,
      on: { input: aktualisiere } });
    refs.zahl = el('span', { id: 'lw-fn-zahl', class: 'lw-text-leise', 'aria-live': 'polite' });
    var stände = [['alle', 'Alle'], ['echt', 'echt'], ['gespielt', 'noch nicht verfügbar']];
    refs.stand = el('select', { class: 'lw-auswahl', 'aria-label': 'Stand', on: { change: aktualisiere } },
      stände.map(function (x) { return el('option', { value: x[0], text: x[1] }); }));
    refs.stand.value = zust.stand;
    var etappen = [el('option', { value: 'alle', text: 'Alle' })];
    [1, 2, 3, 4, 5, 6].forEach(function (n) { etappen.push(el('option', { value: String(n), text: n + ' · ' + LW.ETAPPEN[n] })); });
    refs.etappe = el('select', { class: 'lw-auswahl', 'aria-label': 'Etappe', on: { change: aktualisiere } }, etappen);
    refs.etappe.value = zust.etappe;
    refs.filter = [paar('Stand', refs.stand), paar('Etappe', refs.etappe)];
    refs.segment = el('div', { class: 'lw-segment', role: 'group', 'aria-label': 'Liste wählen' }, [
      umschalter('funktionen', 'Funktionen (' + LW.FUNKTIONEN.length + ')'),
      umschalter('befehle', 'DesignCraft-Befehle (' + LW.DC_BEFEHLE.length + ')')
    ]);
    /* Ein Hauptknopf je Ansicht: von hier zurück an die Arbeit. Mit offenem Dokument in den Editor, sonst ein neues Dokument anlegen.
       Steht im Kopf der Anwendung schon ein Hauptknopf, bleibt dieser hier ein gewöhnlicher Knopf. */
    var doc = LW.zustand.doc;
    var obenHaupt = Array.prototype.some.call(document.querySelectorAll('#lw-kopf .lw-knopf--haupt'), function (k) { return k.getClientRects().length > 0; });
    refs.haupt = ui.knopf(doc ? 'Im Editor ausprobieren' : 'Neues Dokument', obenHaupt ? 'ghost' : 'haupt',
      function () { if (LW.zustand.doc) LW.zeigeAnsicht('editor'); else LW.fuehreAus('dokument.neu'); }, doc ? 'editor' : 'plus');
    refs.haupt.id = 'lw-fn-haupt';
    /* zwei ruhige Zeilen: oben Titel, Liste wählen und der Hauptknopf; darunter Suche, Filter und der Zähler */
    var kopf = el('div', { class: 'lw-fn-kopf' }, [
      el('div', { class: 'lw-fn-zeile' }, [el('h1', { text: 'Funktionsverzeichnis', tabindex: '-1' }), refs.segment, refs.haupt]),
      el('div', { class: 'lw-fn-zeile' }, [el('label', { class: 'lw-suche' }, [ui.sym('suche'), refs.suche])].concat(refs.filter, [refs.zahl]))
    ]);

    refs.rahmen = el('div', { class: 'lw-tabelle-rahmen', tabindex: '0', role: 'region', 'aria-label': 'Liste' });
    refs.leer = el('p', { class: 'lw-fn-leer', text: 'Nichts gefunden.' });
    refs.leer.hidden = true;
    refs.fuss = el('p', { class: 'lw-text-leise lw-fn-fuss', text: 'Stand der drei Programme: aus Befehlsliste und Code-Lesen, nicht getestet.' });

    s.appendChild(kopf);
    s.appendChild(refs.rahmen);
    s.appendChild(refs.leer);
    s.appendChild(refs.fuss);
    zeichneTabelle(false);
  }

  LW.an('ansicht', function (name) { if (name === 'funktionen') zeichne(); });
  LW.an('funktion-echt', function () { if (LW.zustand.ansicht === 'funktionen') zeichne(); });
})();
