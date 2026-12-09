/* == 36-felder.js: Ausfüllfelder (W29): einfügen, bearbeiten, Übersicht, Hinweise. Besitzer: Paket «Ausfüllfelder und Seriendruck» ==
   Der Blocktyp «feld» (Darstellung) liegt im Kern (09-feld.js). Das PDF-Formular baut das Paket PDF (Befehl export.pdf-formular).
   Nicht drin (bewusst): Lücken mitten im Satz, Felder in Tabellenzellen, Auswahllisten. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var ARTEN = ['text', 'mehrzeilig', 'ankreuz', 'auswahl'];
  var KURZ = { text: 'Textfeld', mehrzeilig: 'Textfeld mit mehreren Zeilen', ankreuz: 'Ankreuzfeld', auswahl: 'Auswahlfeld (Radio)' };

  /* ---------- Hilfen ---------- */
  function bearbeitenOk() {
    if (!LW.zustand.doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (LW.zustand.modus !== 'bearbeiten') { ui.toast('Felder lassen sich nur im Modus «Bearbeiten» ändern.', 'hinweis'); return false; }
    if (LW.zustand.doc.nurLesen) { ui.toast('Dieses Dokument ist nur zum Lesen offen.', 'hinweis'); return false; }
    return true;
  }
  function textRahmen(r) { return r && r.typ === 'text' && Array.isArray(r.bloecke); }
  /* alle Feldblöcke des Dokuments in Lesereihenfolge */
  function alleFelder(doc) {
    var out = [];
    ((doc && doc.seiten) || []).forEach(function (s, si) {
      (s.rahmen || []).forEach(function (r) {
        if (!textRahmen(r)) return;
        r.bloecke.forEach(function (b) { if (b && b.typ === 'feld') out.push({ block: b, seite: s, nr: si + 1, rahmen: r }); });
      });
    });
    return out;
  }
  function finde(doc, blockId) {
    var f = alleFelder(doc);
    for (var i = 0; i < f.length; i++) if (f[i].block.id === blockId) return f[i];
    return null;
  }
  function artText(a) { return KURZ[a] || KURZ.text; }

  /* ---------- Einfügen ---------- */
  function einfuegen(art) {
    if (!bearbeitenOk()) return false;
    art = ARTEN.indexOf(art) >= 0 ? art : 'text';
    var a = E.auswahl(), neuId = null;
    var seitenId = a.seitenId || LW.zustand.seitenId;
    var ok = LW.aendern('Ausfüllfeld einfügen', function (doc) {
      var seite = null;
      doc.seiten.forEach(function (s) { if (s.id === seitenId) seite = s; });
      if (!seite) seite = doc.seiten[0];
      var rahmen = null;
      seite.rahmen.forEach(function (r) { if (textRahmen(r) && r.id === a.rahmenId) rahmen = r; });
      if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r) && r.rolle === 'haupt') rahmen = r; });
      if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r) && r.rolle === 'inhalt') rahmen = r; });
      if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r)) rahmen = r; });
      if (!rahmen) throw new Error('Auf dieser Seite gibt es keinen Textrahmen für das Feld.');
      var pos = rahmen.bloecke.length;
      if (a.rahmenId === rahmen.id && a.blockIds && a.blockIds.length) {
        var letzter = a.blockIds[a.blockIds.length - 1];
        rahmen.bloecke.forEach(function (b, i) { if (b.id === letzter) pos = i + 1; });
      }
      var feld = LW.neuesFeld(art, '', doc);
      var nb = rahmen.bloecke.slice(); nb.splice(pos, 0, feld);
      var danach = nb[pos + 1];
      if (!danach || !LW.istTextblock(danach)) nb.splice(pos + 1, 0, LW.neuerBlock(LW.rahmenVorlage(rahmen)));   // Platz zum Weiterschreiben
      rahmen.bloecke = nb;   // Story-sicher
      neuId = feld.id;
    });
    if (!ok || !neuId) return false;
    dialogFeld(neuId, true);
    return true;
  }

  /* ---------- Bearbeiten-Dialog ---------- */
  function dialogFeld(blockId, neu) {
    if (!bearbeitenOk()) return false;
    var doc = LW.zustand.doc, f = finde(doc, blockId);
    if (!f) { ui.toast('Dieses Feld gibt es nicht mehr.', 'hinweis'); return false; }
    var b = f.block;
    var folgtName = !b.name || b.name === LW.feldName(doc, b.beschriftung || b.art, b.id);
    var fBeschr = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '200', value: b.beschriftung || '', 'aria-label': 'Beschriftung', 'data-feld': 'beschriftung' });
    var fArt = el('select', { class: 'lw-auswahl', 'aria-label': 'Art', 'data-feld': 'art' }, ARTEN.map(function (a) { return el('option', { value: a, text: artText(a) }); }));
    fArt.value = ARTEN.indexOf(b.art) >= 0 ? b.art : 'text';
    var fZeilen = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '2', max: '12', step: '1', value: String(Math.max(2, Math.min(12, +b.zeilen || 3))), 'aria-label': 'Anzahl Zeilen', 'data-feld': 'zeilen' });
    var fPflicht = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'pflicht' });
    fPflicht.checked = !!b.pflicht;
    var fName = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '40', value: b.name || '', 'aria-label': 'Feldname', 'data-feld': 'name' });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    var zeilenBox = el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Anzahl Zeilen (2 bis 12)' }), fZeilen]);
    // Auswahlfeld (Radio): Gruppe, Wert, vorausgewählt (Runde 6)
    var istAuswahl = b.art === 'auswahl';
    var fGruppe = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '40', value: istAuswahl ? (b.gruppe || '') : '', 'aria-label': 'Gruppe', 'data-feld': 'gruppe' });
    var fWert = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '40', value: istAuswahl && b.wert != null ? String(b.wert) : '', 'aria-label': 'Wert dieser Option', 'data-feld': 'wert' });
    var fGewaehlt = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'gewaehlt' });
    fGewaehlt.checked = istAuswahl && b.gewaehlt === true;
    var auswahlBox = el('div', { class: 'lw-feldgruppe' }, [
      el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Gruppe (Auswahlfelder mit gleicher Gruppe gehören zusammen, es lässt sich nur eines wählen)' }), fGruppe]),
      el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Wert dieser Option (in der Gruppe einmalig)' }), fWert]),
      el('label', { class: 'lw-schalter-zeile' }, [fGewaehlt, 'Vorausgewählt'])
    ]);
    function zeigeZeilen() {
      zeilenBox.hidden = fArt.value !== 'mehrzeilig'; auswahlBox.hidden = fArt.value !== 'auswahl';
      if (fArt.value === 'auswahl') {
        if (!fGruppe.value) fGruppe.value = 'auswahl';
        if (!fWert.value) fWert.value = LW.feldWertFrei(doc, fGruppe.value, b.id);
      }
    }
    zeigeZeilen();
    fArt.addEventListener('change', zeigeZeilen);
    fBeschr.addEventListener('input', function () { if (folgtName) fName.value = LW.feldName(doc, fBeschr.value || fArt.value, b.id); });
    fName.addEventListener('input', function () { folgtName = false; });
    function meldeFehler(t, feld) {
      fehler.textContent = t; fehler.hidden = false;
      [fName, fZeilen, fGruppe, fWert].forEach(function (x) { x.removeAttribute('aria-invalid'); });
      if (feld) feld.setAttribute('aria-invalid', 'true');
      if (feld) feld.focus();
      return false;
    }
    var inhalt = el('div', { class: 'lw-feldgruppe lw-ff' }, [
      el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Beschriftung' }), fBeschr]),
      el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Art' }), fArt]),
      zeilenBox, auswahlBox,
      el('label', { class: 'lw-schalter-zeile' }, [fPflicht, 'Pflichtfeld (muss ausgefüllt werden)']),
      el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Feldname' }), fName]),
      el('p', { class: 'lw-text-leise', text: 'Der Feldname ist die interne Bezeichnung im ausfüllbaren PDF. Er ist pro Dokument einmalig und besteht nur aus kleinen Buchstaben a bis z, Ziffern und Unterstrich.' }),
      fehler
    ]);
    var dlg = ui.dialog({
      titel: neu ? 'Ausfüllfeld einrichten' : 'Ausfüllfeld bearbeiten', breite: 520, klasse: 'lw-dialog--feld', inhalt: inhalt, eingabe: true,
      knoepfe: [
        { text: 'Feld löschen', art: 'ghost', id: 'loeschen', aktion: function () {
          var okF = LW.aendern('Ausfüllfeld löschen', function (d) { loesche(d, blockId); });
          if (okF && ui.geloescht) ui.geloescht('Ausfüllfeld gelöscht.');
          return okF || true;
        } },
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
          var name = String(fName.value || '').trim();
          if (!name) return meldeFehler('Der Feldname darf nicht leer sein.', fName);
          if (!/^[a-z0-9_]+$/.test(name)) return meldeFehler('Der Feldname darf nur kleine Buchstaben a bis z, Ziffern und Unterstrich enthalten (keine Umlaute, keine Leerzeichen).', fName);
          var doppelt = alleFelder(LW.zustand.doc).some(function (x) { return x.block.id !== blockId && x.block.name === name; });
          if (doppelt) return meldeFehler('Diesen Feldnamen gibt es schon. Wähle einen anderen, zum Beispiel «' + LW.feldName(LW.zustand.doc, name, blockId) + '».', fName);
          var z = parseInt(fZeilen.value, 10);
          if (fArt.value === 'mehrzeilig' && !(z >= 2 && z <= 12)) return meldeFehler('Die Anzahl Zeilen muss zwischen 2 und 12 liegen.', fZeilen);
          var beschr = String(fBeschr.value || '').replace(/[\r\n]+/g, ' ').trim(), gruppe = '', wert = '';
          if (fArt.value === 'auswahl') {
            gruppe = String(fGruppe.value || '').trim(); wert = String(fWert.value || '').trim();
            if (!/^[a-z0-9_]+$/.test(gruppe)) return meldeFehler('Der Gruppenname darf nur kleine Buchstaben a bis z, Ziffern und Unterstrich enthalten.', fGruppe);
            if (!/^[A-Za-z0-9_-]+$/.test(wert)) return meldeFehler('Der Wert der Option darf nur Buchstaben, Ziffern, Unterstrich und Bindestrich enthalten (keine Umlaute, keine Leerzeichen).', fWert);
            var wertDoppelt = alleFelder(LW.zustand.doc).some(function (x) { return x.block.id !== blockId && x.block.art === 'auswahl' && x.block.gruppe === gruppe && String(x.block.wert) === wert; });
            if (wertDoppelt) return meldeFehler('In dieser Gruppe gibt es den Wert «' + wert + '» schon. Nimm zum Beispiel «' + LW.feldWertFrei(LW.zustand.doc, gruppe, blockId) + '».', fWert);
          }
          LW.aendern('Ausfüllfeld ändern', function (d) {
            var g = finde(d, blockId); if (!g) throw new Error('Dieses Feld gibt es nicht mehr.');
            var warAuswahl = g.block.art === 'auswahl';
            g.block.beschriftung = beschr; g.block.art = fArt.value; g.block.name = name; g.block.pflicht = !!fPflicht.checked;
            g.block.zeilen = fArt.value === 'mehrzeilig' ? z : 1;
            if (fArt.value === 'auswahl') { g.block.gruppe = gruppe; g.block.wert = wert; g.block.gewaehlt = !!fGewaehlt.checked; }
            else if (warAuswahl) { delete g.block.gruppe; delete g.block.wert; delete g.block.gewaehlt; }   // «wert» hiess hier Optionswert, nicht Ausgefülltes
          });
          return true;
        } }
      ]
    });
    return dlg;
  }
  function loesche(doc, blockId) {
    var f = finde(doc, blockId); if (!f) return;
    var nb = f.rahmen.bloecke.filter(function (b) { return b.id !== blockId; });
    if (!nb.length) nb.push(LW.neuerBlock(LW.rahmenVorlage(f.rahmen)));
    f.rahmen.bloecke = nb;   // Story-sicher
  }

  LW.an('block-doppelklick', function (d) {
    if (d && d.typ === 'feld') dialogFeld(d.blockId, false);
  });
  E.kontext(function () {
    var id = E.festGewaehlt(); if (!id || !LW.zustand.doc) return [];
    var f = finde(LW.zustand.doc, id); if (!f) return [];
    return [
      'trenner',
      { text: 'Ausfüllfeld bearbeiten …', aktion: function () { dialogFeld(id, false); } },
      { text: 'Ausfüllfeld löschen', aktion: function () { if (bearbeitenOk() && LW.aendern('Ausfüllfeld löschen', function (d) { loesche(d, id); }) && ui.geloescht) ui.geloescht('Ausfüllfeld gelöscht.'); } }
    ];
  });

  /* ---------- Übersicht ---------- */
  function zeigen() {
    var doc = LW.zustand.doc;
    if (!doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    var dlg = null;
    function schliesseUnd(fn) { if (dlg) dlg.schliessen(); setTimeout(fn, 0); }
    var knoepfe = el('div', { class: 'lw-ff-knoepfe' }, ARTEN.map(function (a) {
      return ui.knopf(KURZ[a] + ' einfügen', 'ghost', function () { schliesseUnd(function () { einfuegen(a); }); });
    }));
    var felder = alleFelder(doc);
    var liste;
    if (!felder.length) liste = ui.leer ? ui.leer({ text: 'In diesem Dokument gibt es noch keine Ausfüllfelder.', klein: true }) : el('p', { class: 'lw-text-leise lw-leer--klein', text: 'In diesem Dokument gibt es noch keine Ausfüllfelder.' });
    else {
      var folie = doc.art === 'praesentation';
      liste = el('div', { class: 'lw-ff-liste' }, [el('table', { class: 'lw-tabelle-ui lw-ff-tabelle' }, [
        el('thead', {}, el('tr', {}, [el('th', { text: folie ? 'Folie' : 'Seite', class: 'lw-spalte-zahl' }), el('th', { text: 'Art' }), el('th', { text: 'Beschriftung' }), el('th', { text: '' })])),
        el('tbody', {}, felder.map(function (f) {
          return el('tr', { data: { blockId: f.block.id } }, [
            el('td', { class: 'lw-spalte-zahl', text: String(f.nr) }),
            el('td', { text: artText(f.block.art) }),
            el('td', { text: f.block.beschriftung || '(ohne Beschriftung)' }),
            el('td', {}, ui.knopf('Zeigen', 'klein', function () { schliesseUnd(function () { E.zeige(f.seite.id, f.block.id); }); }))
          ]);
        }))
      ])]);
    }
    var pdf = LW.befehle['export.pdf-formular'];
    var grund = !pdf ? 'Das ausfüllbare PDF ist noch nicht verfügbar.' : (LW.befehlAktiv('export.pdf-formular') !== true ? LW.befehlAktiv('export.pdf-formular') : '');
    if (!felder.length && !grund) grund = 'Setze zuerst mindestens ein Feld.';
    var pdfKnopf = ui.knopf('Ausfüllbares PDF speichern', grund ? 'sperre' : 'haupt', function () {
      if (grund) { ui.toast(grund, 'hinweis'); return; }
      schliesseUnd(function () { LW.fuehreAus('export.pdf-formular'); });
    });
    pdfKnopf.setAttribute('data-knopf', 'pdf-formular');
    if (grund) { pdfKnopf.setAttribute('aria-disabled', 'true'); pdfKnopf.title = grund; }
    dlg = ui.dialog({
      titel: 'Ausfüllfelder', breite: 640, klasse: 'lw-dialog--felder',
      inhalt: el('div', { class: 'lw-feldgruppe lw-ff' }, [
        el('p', { text: 'Mit Ausfüllfeldern können Lernende dein Arbeitsblatt am Gerät ausfüllen. Du setzt ein Feld an die Stelle der Schreibmarke, gibst ihm eine Beschriftung und speicherst das Blatt als ausfüllbares PDF. Die Lernenden tippen ihre Antworten direkt ins PDF oder kreuzen Kästchen an.' }),
        el('h3', { text: 'Feld einfügen' }), knoepfe,
        el('h3', { text: 'Felder in diesem Dokument (' + felder.length + ')' }), liste,
        el('h3', { text: 'Weitergeben' }), el('div', { class: 'lw-ff-knoepfe' }, [pdfKnopf]),
        grund ? el('p', { class: 'lw-text-leise', text: grund }) : null
      ]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }]
    });
    return true;
  }

  /* ---------- Befehle ---------- */
  var aktivDoc = function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; };
  LW.befehl('felder.zeigen', { titel: 'Ausfüllfelder', funktion: 'W29', aktiv: aktivDoc, ausfuehren: zeigen });
  LW.befehl('felder.einfuegen', { titel: 'Ausfüllfeld einfügen', aktiv: aktivDoc, ausfuehren: function (art) { return einfuegen(art); } });
  ARTEN.forEach(function (a) {
    LW.befehl('felder.einfuegen.' + a, { titel: KURZ[a] + ' einfügen', aktiv: aktivDoc, ausfuehren: function () { return einfuegen(a); } });
  });

  /* ---------- Hinweise ---------- */
  var timer = null;
  function hinweise() {
    timer = null;
    var doc = LW.zustand.doc, liste = [];
    if (doc) {
      var felder = alleFelder(doc), namen = {};
      felder.forEach(function (f) {
        if (!String(f.block.beschriftung || '').trim()) {
          liste.push({ id: 'feld-leer-' + f.block.id, art: 'hinweis', text: 'Ein Ausfüllfeld hat keine Beschriftung. Lernende wissen dann nicht, was sie eintragen sollen.', seitenId: f.seite.id, blockId: f.block.id });
        }
        (namen[f.block.name] = namen[f.block.name] || []).push(f);
      });
      Object.keys(namen).forEach(function (n) {
        if (namen[n].length > 1) namen[n].slice(1).forEach(function (f) {
          liste.push({ id: 'feld-name-' + f.block.id, art: 'hinweis', text: 'Zwei Ausfüllfelder haben denselben Feldnamen («' + n + '»). Gib einem der beiden einen anderen Namen.', seitenId: f.seite.id, blockId: f.block.id });
        });
      });
    }
    LW.hinweise.melde('felder', liste);
  }
  function plane() { clearTimeout(timer); timer = setTimeout(hinweise, 150); }
  LW.an('doc-geladen', plane);
  LW.an('doc-geaendert', plane);

  LW.felder = { alle: alleFelder, einfuegen: einfuegen, bearbeiten: dialogFeld, hinweise: hinweise };

  /* «Echt» nur mit dem ausfüllbaren PDF: ohne den PDF-Befehl ist die Funktion nicht ganz */
  function pdfPruefen() { if (LW.befehle['export.pdf-formular'] && LW.echt.W29 !== 'felder.zeigen') LW.funktionEcht('W29', 'felder.zeigen'); }
  LW.an('start', pdfPruefen);
  LW.an('befehl-neu', function (d) { if (d && d.id === 'export.pdf-formular') pdfPruefen(); });
})();
