/* == 53-verzeichnis.js: Inhalts-, Stichwort- und Abbildungsverzeichnis (W23): einfügen, ändern, entfernen, Hinweise. Besitzer: Paket B ==
   Der Block «verzeichnis» (Rechnen, Zeichnen, Nachführen) liegt im Kern (07-dossier.js). Hier stehen nur Befehle, Dialoge und Hinweise.
   Nicht drin (bewusst): Verzeichnis in Präsentationen, Verzeichnisse in Tabellenzellen. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, D = LW.dossier, el = LW.ui.el, ui = LW.ui;
  var ARTEN = ['inhalt', 'stichwort', 'abbildungen'];
  var EBENEN = { 1: 'Nur Überschrift 1', 2: 'Überschrift 1 und 2', 3: 'Überschrift 1 bis 3' };
  var ORTE = { marke: 'An der Schreibmarke (nach dem aktuellen Absatz)', anfang: 'Auf neuer Seite am Anfang' };
  var LEER = {
    inhalt: 'Es gibt noch keine Überschriften. Setze Überschriften mit den Formatvorlagen «Überschrift 1» bis «Überschrift 3», dann erscheinen sie hier von selbst.',
    stichwort: 'Es sind noch keine Stichworte markiert. Markiere Wörter im Text als Stichwort, dann erscheinen sie hier von selbst.',
    abbildungen: 'Es gibt noch keine beschrifteten Abbildungen. Gib einem Bild eine Beschriftung, dann erscheint es hier von selbst.'
  };

  /* ---------- Hilfen ---------- */
  function grund() {
    var doc = LW.zustand.doc;
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (doc.art !== 'dokument') return 'Verzeichnisse gibt es nur in Dokumenten, nicht in Präsentationen.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Verzeichnisse lassen sich nur im Modus «Bearbeiten» ändern.';
    if (doc.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen.';
    return true;
  }
  function bearbeitenOk() {
    var g = grund();
    if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    return true;
  }
  function textRahmen(r) { return r && r.typ === 'text' && Array.isArray(r.bloecke); }
  function alleVerzeichnisse(doc) {
    var out = [];
    ((doc && doc.seiten) || []).forEach(function (s, si) {
      (s.rahmen || []).forEach(function (r) {
        if (!textRahmen(r)) return;
        r.bloecke.forEach(function (b) { if (b && b.typ === 'verzeichnis') out.push({ block: b, seite: s, nr: si + 1, rahmen: r }); });
      });
    });
    return out;
  }
  function finde(doc, blockId) {
    var f = alleVerzeichnisse(doc);
    for (var i = 0; i < f.length; i++) if (f[i].block.id === blockId) return f[i];
    return null;
  }

  /* ---------- Dialog (neu und ändern) ---------- */
  function dialog(opt) {   // opt: { art, blockId (ändern), auswahl (einfügen) }
    if (!bearbeitenOk()) return false;
    var doc = LW.zustand.doc, alt = opt.blockId ? finde(doc, opt.blockId) : null;
    if (opt.blockId && !alt) { ui.toast('Dieses Verzeichnis gibt es nicht mehr.', 'hinweis'); return false; }
    var b = alt ? alt.block : null;
    var art0 = ARTEN.indexOf(b ? b.art : opt.art) >= 0 ? (b ? b.art : opt.art) : 'inhalt';
    var auswahl = opt.auswahl || { seitenId: LW.zustand.seitenId, rahmenId: null, blockIds: [] };

    var fArt = el('select', { class: 'lw-auswahl', 'aria-label': 'Art', 'data-feld': 'art' },
      ARTEN.map(function (a) { return el('option', { value: a, text: D.VERZEICHNISSE[a] }); }));
    fArt.value = art0;
    var fTitel = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '120', 'aria-label': 'Titel', 'data-feld': 'titel' });
    fTitel.value = b ? (b.titel || '') : D.VERZEICHNISSE[art0];
    var fEbenen = el('select', { class: 'lw-auswahl', 'aria-label': 'Ebenen', 'data-feld': 'ebenen' },
      [1, 2, 3].map(function (n) { return el('option', { value: String(n), text: EBENEN[n] }); }));
    fEbenen.value = String(Math.max(1, Math.min(3, b ? (+b.ebenen || 3) : 3)));
    var ebenenBox = el('label', { class: 'lw-vzd-zeile' }, [el('span', { text: 'Ebenen' }), fEbenen]);
    var fOrt = el('select', { class: 'lw-auswahl', 'aria-label': 'Ort', 'data-feld': 'ort' },
      Object.keys(ORTE).map(function (k) { return el('option', { value: k, text: ORTE[k] }); }));
    var ortBox = el('label', { class: 'lw-vzd-zeile' }, [el('span', { text: 'Ort' }), fOrt]);
    if (alt) ortBox.hidden = true;
    var vorschau = el('div', { class: 'lw-vzd-vorschau', role: 'region', 'aria-label': 'Vorschau der Einträge', 'data-feld': 'vorschau' });
    var letzteArt = art0;

    function probe() { return D.neuesVerzeichnis(fArt.value, fTitel.value, fEbenen.value); }
    function zeichneVorschau() {
      ebenenBox.hidden = fArt.value !== 'inhalt';
      var p = probe(), liste = D.verzeichnis(doc, p), max = 8;
      vorschau.textContent = '';
      if (!liste.length) { vorschau.appendChild((function () { var x = ui.leer ? ui.leer({ titel: 'Noch nichts zu verzeichnen', text: LEER[fArt.value], klein: true }) : el('p', { class: 'lw-vzd-leer', text: LEER[fArt.value] }); if (x.classList) x.classList.add('lw-vzd-leer'); return x; })()); return; }
      liste.slice(0, max).forEach(function (e) {
        vorschau.appendChild(el('div', { class: 'lw-vzd-eintrag', data: { ebene: String(e.ebene) } }, [
          el('span', { class: 'lw-vzd-text', text: e.text }), el('span', { class: 'lw-vzd-seite', text: e.seiten.join(', ') })
        ]));
      });
      vorschau.appendChild(el('p', { class: 'lw-vzd-zaehler', text: liste.length > max ? 'Das sind die ersten ' + max + ' von ' + liste.length + ' Einträgen.' : (liste.length === 1 ? '1 Eintrag' : liste.length + ' Einträge') }));
    }
    fArt.addEventListener('change', function () {
      // Der Vorgabetitel folgt der Art, solange du ihn nicht selbst geändert hast
      if (fTitel.value === D.VERZEICHNISSE[letzteArt]) fTitel.value = D.VERZEICHNISSE[fArt.value];
      letzteArt = fArt.value; zeichneVorschau();
    });
    fEbenen.addEventListener('change', zeichneVorschau);
    zeichneVorschau();

    var inhalt = el('div', { class: 'lw-feldgruppe lw-vzd' }, [
      el('label', { class: 'lw-vzd-zeile' }, [el('span', { text: 'Art' }), fArt]),
      el('label', { class: 'lw-vzd-zeile' }, [el('span', { text: 'Titel' }), fTitel]),
      el('p', { class: 'lw-text-leise', text: 'Lass den Titel leer, wenn das Verzeichnis ohne Titel erscheinen soll.' }),
      ebenenBox, ortBox,
      el('h3', { text: 'Vorschau' }), vorschau
    ]);
    var knoepfe = [];
    if (alt) knoepfe.push({ text: 'Entfernen', art: 'ghost', id: 'entfernen', aktion: function () {
      var ok = LW.aendern('Verzeichnis entfernen', function (d) { entferne(d, opt.blockId); });
      if (ok) (ui.geloescht ? ui.geloescht('Verzeichnis entfernt.') : ui.toast('Verzeichnis entfernt.', 'ok'));
      return ok || true;
    } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    knoepfe.push({ text: alt ? 'Übernehmen' : 'Einfügen', art: 'haupt', id: 'ok', aktion: function () {
      var art = fArt.value, titel = String(fTitel.value || '').replace(/[\r\n]+/g, ' ').trim(), ebenen = +fEbenen.value;
      if (alt) {
        return !!LW.aendern('Verzeichnis ändern', function (d) {
          var g = finde(d, opt.blockId); if (!g) throw new Error('Dieses Verzeichnis gibt es nicht mehr.');
          g.block.art = art; g.block.titel = titel; g.block.ebenen = Math.max(1, Math.min(3, ebenen || 3));
        });
      }
      return setzeEin(art, titel, ebenen, fOrt.value, auswahl);
    } });
    var dlg = ui.dialog({ eingabe: true, titel: alt ? 'Verzeichnis ändern' : 'Verzeichnis einfügen', breite: 560, klasse: 'lw-dialog--verzeichnis', inhalt: inhalt, knoepfe: knoepfe });
    return dlg;
  }

  function entferne(doc, blockId) {
    var f = finde(doc, blockId); if (!f) return;
    var nb = f.rahmen.bloecke.filter(function (b) { return b.id !== blockId; });
    if (!nb.length) nb.push(LW.neuerBlock(LW.rahmenVorlage(f.rahmen)));
    f.rahmen.bloecke = nb;   // Story-sicher
  }

  /* ---------- Einfügen: ein Rückgängig-Schritt ---------- */
  function setzeEin(art, titel, ebenen, ort, a) {
    var neuId = null, seitenId = a.seitenId || LW.zustand.seitenId;
    var ok = LW.aendern('Verzeichnis einfügen', function (doc) {
      var vz = D.neuesVerzeichnis(art, titel, ebenen);
      if (ort === 'anfang') {
        var neu = LW.neueSeite(doc, 'text'), r0 = null;
        neu.rahmen.forEach(function (r) { if (!r0 && textRahmen(r)) r0 = r; });
        if (!r0) throw new Error('Die neue Seite hat keinen Textrahmen.');
        r0.bloecke = [vz, LW.neuerBlock(LW.rahmenVorlage(r0))];
        doc.seiten.splice(0, 0, neu);
        neuId = vz.id; seitenId = neu.id;
        return;
      }
      var seite = null;
      doc.seiten.forEach(function (s) { if (s.id === seitenId) seite = s; });
      if (!seite) seite = doc.seiten[0];
      var rahmen = null;
      seite.rahmen.forEach(function (r) { if (textRahmen(r) && r.id === a.rahmenId) rahmen = r; });
      if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r) && r.rolle === 'haupt') rahmen = r; });
      if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r)) rahmen = r; });
      if (!rahmen) throw new Error('Auf dieser Seite gibt es keinen Textrahmen für das Verzeichnis.');
      var pos = rahmen.bloecke.length;
      if (a.rahmenId === rahmen.id && a.blockIds && a.blockIds.length) {
        var letzter = a.blockIds[a.blockIds.length - 1];
        rahmen.bloecke.forEach(function (b, i) { if (b.id === letzter) pos = i + 1; });
      }
      var nb = rahmen.bloecke.slice(); nb.splice(pos, 0, vz);
      var danach = nb[pos + 1];
      if (!danach || !LW.istTextblock(danach)) nb.splice(pos + 1, 0, LW.neuerBlock(LW.rahmenVorlage(rahmen)));   // Platz zum Weiterschreiben
      rahmen.bloecke = nb;   // Story-sicher
      neuId = vz.id; seitenId = seite.id;
    });
    if (!ok || !neuId) return false;
    setTimeout(function () { E.zeige(seitenId, neuId); }, 60);
    return true;
  }

  /* ---------- Befehle ---------- */
  function oeffne(art) {
    if (!bearbeitenOk()) return false;
    E.syncAusDom();
    var fest = E.festGewaehlt && E.festGewaehlt();
    if (!art && fest && finde(LW.zustand.doc, fest)) return dialog({ blockId: fest });
    return dialog({ art: art, auswahl: E.auswahl() });
  }
  LW.befehl('verzeichnis.zeigen', { titel: 'Inhaltsverzeichnis', funktion: 'W23', aktiv: grund, ausfuehren: function () { return oeffne(); } });
  LW.befehl('verzeichnis.einfuegen', { titel: 'Verzeichnis einfügen', aktiv: grund, ausfuehren: function (art) { return oeffne(art); } });

  LW.an('block-doppelklick', function (d) {
    if (d && d.typ === 'verzeichnis') dialog({ blockId: d.blockId });
  });
  E.kontext(function () {
    var id = E.festGewaehlt(); if (!id || !LW.zustand.doc) return [];
    if (!finde(LW.zustand.doc, id)) return [];
    return [
      'trenner',
      { text: 'Verzeichnis ändern …', aktion: function () { dialog({ blockId: id }); } },
      { text: 'Verzeichnis entfernen', aktion: function () { if (bearbeitenOk() && LW.aendern('Verzeichnis entfernen', function (d) { entferne(d, id); })) (ui.geloescht ? ui.geloescht('Verzeichnis entfernt.') : ui.toast('Verzeichnis entfernt.', 'ok')); } }
    ];
  });

  /* ---------- Hinweise: leeres Verzeichnis ---------- */
  var timer = null;
  function hinweise() {
    timer = null;
    var doc = LW.zustand.doc, liste = [];
    if (doc) alleVerzeichnisse(doc).forEach(function (v) {
      if (D.verzeichnis(doc, v.block).length) return;
      var art = ARTEN.indexOf(v.block.art) >= 0 ? v.block.art : 'inhalt';
      liste.push({ id: 'verzeichnis-leer-' + v.block.id, art: 'hinweis', text: 'Das ' + D.VERZEICHNISSE[art] + ' ist leer. ' + LEER[art], seitenId: v.seite.id, blockId: v.block.id });
    });
    LW.hinweise.melde('verzeichnis', liste);
  }
  function plane() { clearTimeout(timer); timer = setTimeout(hinweise, 200); }
  LW.an('doc-geladen', plane);
  LW.an('doc-geaendert', plane);

  LW.verzeichnis = { alle: alleVerzeichnisse, einfuegen: setzeEin, dialog: dialog, hinweise: hinweise };
  LW.funktionEcht('W23', 'verzeichnis.zeigen');
})();
