/* == 52-fussnoten.js: Fussnoten (W25): einfügen, Text ändern, löschen, Liste, Hinweise. Besitzer: Paket A (Etappe 3) ==
   Gezeichnet, gezählt und unten auf die Seite gesetzt wird im Kern (07-dossier.js). Hier: Befehle, Dialoge, Hinweise.
   Ablauf beim Einfügen (bewusst anders als «erst einfügen, dann fragen»): Erst fragt der Dialog nach dem Text, dann entstehen Ziffer
   und Text in EINEM Rückgängig-Schritt. Wer abbricht, hinterlässt nichts, auch keinen Eintrag im Verlauf.
   Nicht drin: Endnoten, fett/kursiv im Fussnotentext (der Text ist reiner Text). */
(function () {
  'use strict';
  var LW = window.LW, D = LW.dossier, E = LW.editor, ui = LW.ui, el = ui.el;

  /* ---------- Hilfen ---------- */
  function sperrGrund() {
    var doc = LW.zustand.doc;
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (doc.art !== 'dokument') return 'Fussnoten gibt es nur in Dokumenten. In Präsentationen setzt du Quellen direkt auf die Folie.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Fussnoten lassen sich nur im Modus «Bearbeiten» ändern.';
    if (doc.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen.';
    return true;
  }
  function textZuHtml(t) {
    return LW.saeubern(String(t == null ? '' : t).replace(/\r\n?/g, '\n').trim().split('\n').map(LW.esc).join('<br>'));
  }
  function htmlZuText(h) {
    var t = document.createElement('template'); t.innerHTML = LW.saeubern(h || '');
    Array.prototype.forEach.call(t.content.querySelectorAll('br'), function (b) { b.replaceWith(document.createTextNode('\n')); });
    return t.content.textContent || '';
  }
  function nurText(h) { return htmlZuText(h).replace(/\s+/g, ' ').trim(); }
  function alle() { return D.index(LW.zustand.doc, true).fussnoten; }
  function finde(id) { var l = alle(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function zuerst(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* Ziffer samt Text aus dem Modell entfernen (nur in LW.aendern) */
  function entferne(doc, id) {
    D.jederBlock(doc, function (b) {
      D.htmlStellen(b).forEach(function (st) {
        if (st.html.indexOf('data-lw-fn="' + id + '"') < 0) return;
        var t = document.createElement('template'); t.innerHTML = LW.saeubern(st.html);
        Array.prototype.forEach.call(t.content.querySelectorAll('span[data-lw-fn]'), function (s) { if (s.getAttribute('data-lw-fn') === id) s.remove(); });
        st.setze(t.innerHTML);
      });
    });
    if (doc.fussnoten) delete doc.fussnoten[id];
    D.raeumeFussnoten(doc);
  }

  /* ---------- Einfügen ---------- */
  function einfuegen() {
    var g = sperrGrund();
    if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    var a = E.auswahl();
    if (!a.rahmenId || !a.range) { ui.toast('Setze zuerst die Schreibmarke an die Stelle im Text, wo die Fussnote hin soll.', 'hinweis'); return false; }
    var merk = E.merkeAuswahl();
    if (!merk) { ui.toast('Setze zuerst die Schreibmarke an die Stelle im Text, wo die Fussnote hin soll.', 'hinweis'); return false; }
    textDialog({ neu: true, merk: merk });
    return true;
  }
  /* Ziffer an die gemerkte Stelle setzen (bei Markierung: an deren Ende) und Text ablegen: ein Rückgängig-Schritt */
  function einsetzen(merk, html) {
    if (sperrGrund() !== true) return false;
    E.syncAusDom();
    if (!E.setzeAuswahl(merk)) { ui.toast('Die Stelle im Text gibt es nicht mehr. Setze die Schreibmarke neu.', 'hinweis'); return false; }
    var a = E.auswahl(), elm;
    if (!a.range || !a.rahmenEl) return false;
    var r = a.range.cloneRange(); r.collapse(false);
    elm = r.endContainer.nodeType === 3 ? r.endContainer.parentNode : r.endContainer;
    var zelle = elm.closest('td,th'), beh = zelle || elm.closest('p');
    if (!beh || !a.rahmenEl.contains(beh) || elm.closest('.lw-fest')) { ui.toast('Hier lässt sich keine Fussnote setzen. Setze die Schreibmarke in einen Absatz oder eine Tabellenzelle.', 'hinweis'); return false; }
    var bEl = beh.closest('[data-block]'), blockId = bEl && bEl.getAttribute('data-block');
    if (!blockId) return false;
    var id = LW.neueId('f'), sp = document.createElement('span');
    sp.setAttribute('data-lw-fn', id); sp.textContent = '1';
    r.insertNode(sp);
    var neuHtml = LW.saeubern(beh.innerHTML);
    sp.remove(); beh.normalize();   // das DOM bleibt wie das Modell, bis LW.aendern neu zeichnet
    var zeile = zelle ? zelle.parentNode.rowIndex : -1, spalte = zelle ? zelle.cellIndex : -1, seitenId = a.seitenId;
    var ok = LW.aendern('Fussnote einfügen', function (d) {
      var ziel = null;
      D.jederBlock(d, function (b) { if (b.id === blockId) ziel = b; });
      if (!ziel) throw new Error('Der Absatz ist nicht mehr da.');
      if (ziel.typ === 'tabelle') {
        var n = -1, gesetzt = false;
        ((ziel.zeilen || [])[zeile] || []).forEach(function (c) { if (c && !c.weg) { n++; if (n === spalte) { c.html = neuHtml; gesetzt = true; } } });
        if (!gesetzt) throw new Error('Die Tabellenzelle ist nicht mehr da.');
      } else if (ziel.typ === 'absatz' || !ziel.typ) ziel.html = neuHtml;
      else throw new Error('Hier lässt sich keine Fussnote setzen.');
      if (!d.fussnoten) d.fussnoten = {};
      d.fussnoten[id] = { html: html };
      D.raeumeFussnoten(d);
    });
    if (!ok) return false;
    setzeMarke(seitenId, id);
    setTimeout(function () { var rEl = document.activeElement; if (!rEl || !rEl.closest || !rEl.closest('.lw-rahmen')) setzeMarke(seitenId, id); }, 60);
    return id;
  }
  /* Schreibmarke hinter die Ziffer setzen, damit man dort weiterschreiben kann */
  function setzeMarke(seitenId, id) {
    var sEl = E.seiteEl(seitenId), sp = sEl && sEl.querySelector('span[data-lw-fn="' + id + '"]');
    if (!sp) return false;
    var rEl = sp.closest('.lw-rahmen'); if (rEl && rEl.isContentEditable) rEl.focus({ preventScroll: true });
    var rg = document.createRange(); rg.setStartAfter(sp); rg.collapse(true);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg);
    return true;
  }

  /* ---------- Dialog für den Text ---------- */
  function textDialog(opt) {
    var neu = !!opt.neu, fn = neu ? null : finde(opt.id);
    if (!neu && !fn) { ui.toast('Diese Fussnote gibt es nicht mehr.', 'hinweis'); return false; }
    var start = neu ? '' : htmlZuText(fn.html);
    var feld = el('textarea', { class: 'lw-eingabe lw-fnd-text', rows: '6', maxlength: '2000', 'aria-label': 'Text der Fussnote', 'data-feld': 'text' });
    feld.value = start;
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    var knoepfe = [];
    if (!neu) knoepfe.push({ text: 'Fussnote löschen', art: 'ghost', id: 'loeschen', aktion: function () {
      var ok = LW.aendern('Fussnote löschen', function (d) { entferne(d, opt.id); });
      if (ok) (ui.geloescht ? ui.geloescht('Fussnote gelöscht.') : ui.toast('Fussnote gelöscht.', 'ok'));
      return ok || true;
    } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    knoepfe.push({ text: neu ? 'Einfügen' : 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
      var wert = feld.value;
      if (neu) return einsetzen(opt.merk, textZuHtml(wert)) !== false;
      if (wert === start) return true;   // nichts geändert: der gespeicherte Text (auch mit Formatierung) bleibt, wie er ist
      return LW.aendern('Fussnote ändern', function (d) {
        if (!d.fussnoten) d.fussnoten = {};
        var o = d.fussnoten[opt.id] || {}; o.html = textZuHtml(wert); d.fussnoten[opt.id] = o;
      }) || true;
    } });
    var kopf = neu ? 'Schreibe den Text, der unten auf der Seite stehen soll. Die Ziffer setzt das Werkzeug an die Schreibmarke und zählt alle Fussnoten von selbst.'
      : 'Fussnote ' + fn.nr + ' auf Seite ' + fn.seite + '. Ändere den Text oder lösche die Fussnote samt Ziffer.';
    var dlg = ui.dialog({ eingabe: true,
      titel: neu ? 'Neue Fussnote' : 'Fussnote bearbeiten', breite: 520, klasse: 'lw-dialog--fussnote',
      inhalt: el('div', { class: 'lw-fnd' }, [el('p', { class: 'lw-text-leise', text: kopf }), el('label', { class: 'lw-fnd-zeile' }, [el('span', { text: 'Text der Fussnote' }), feld]),
        el('p', { class: 'lw-text-leise', text: 'Tipp: Mit ⌘ oder Strg und Enter übernimmst du den Text.' }), fehler]),
      knoepfe: knoepfe
    });
    feld.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); var h = dlg.fuss.querySelector('.lw-knopf--haupt'); if (h) h.click(); }
    });
    setTimeout(function () { if (document.contains(feld)) { feld.focus(); feld.setSelectionRange(feld.value.length, feld.value.length); } }, 20);
    return dlg;
  }
  function bearbeiten(id) {
    var g = sperrGrund();
    if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    if (id && typeof id === 'object') id = id.id || id.fnId;
    return textDialog({ neu: false, id: id });
  }

  /* ---------- Liste ---------- */
  function zeigen() {
    var g = sperrGrund();
    if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var dlg = null, behaelter = el('div', { class: 'lw-fnl' });
    function schliesseUnd(fn) { if (dlg) dlg.schliessen(); setTimeout(fn, 0); }
    function fuelle() {
      behaelter.textContent = '';
      var liste = alle();
      if (!liste.length) {
        behaelter.appendChild((function () { var x = ui.leer ? ui.leer({ titel: 'Noch keine Fussnoten', text: 'Setze die Schreibmarke an eine Stelle im Text und füge dort eine Fussnote ein.', klein: true }) : el('p', { class: 'lw-fnl-leer', text: 'Setze die Schreibmarke an eine Stelle im Text und füge dort eine Fussnote ein.' }); if (x.classList) x.classList.add('lw-fnl-leer'); return x; })());
        behaelter.appendChild(el('p', { class: 'lw-text-leise', text: 'So fügst du eine ein: Setze die Schreibmarke im Text hinter das Wort, zu dem die Fussnote gehört. Klicke dann im Band unter «Verweise» auf «Fussnoten», schreibe den Text und bestätige. Unten auf der Seite erscheint die Fussnote mit ihrer Nummer.' }));
        return;
      }
      behaelter.appendChild(el('table', { class: 'lw-tabelle-ui lw-fnl-tabelle' }, [
        el('thead', {}, el('tr', {}, [el('th', { text: 'Nr.', class: 'lw-spalte-zahl' }), el('th', { text: 'Seite', class: 'lw-spalte-zahl' }), el('th', { text: 'Text' }), el('th', { text: '' })])),
        el('tbody', {}, liste.map(function (f) {
          var t = nurText(f.html);
          var aktionen = el('td', { class: 'lw-fnl-aktionen' }, [
            ui.knopf('Zeigen', 'klein', function () { schliesseUnd(function () { E.springeZu(f.blockId); }); }),
            ui.knopf('Bearbeiten', 'klein', function () { schliesseUnd(function () { bearbeiten(f.id); }); }),
            ui.knopf('Löschen', 'klein', function () {
              if (LW.aendern('Fussnote löschen', function (d) { entferne(d, f.id); })) { (ui.geloescht ? ui.geloescht('Fussnote gelöscht.') : ui.toast('Fussnote gelöscht.', 'ok')); fuelle(); }
            })
          ]);
          return el('tr', { data: { fn: f.id } }, [
            el('td', { class: 'lw-spalte-zahl', text: String(f.nr) }), el('td', { class: 'lw-spalte-zahl', text: String(f.seite) }),
            el('td', { class: t ? '' : 'lw-text-leise', text: t ? zuerst(t, 70) : '(noch ohne Text)' }), aktionen
          ]);
        }))
      ]));
    }
    fuelle();
    dlg = ui.dialog({ titel: 'Fussnoten', breite: 640, klasse: 'lw-dialog--fussnoten', inhalt: behaelter, knoepfe: [{ text: 'Schliessen', art: 'ghost', id: 'schliessen' }] });
    return true;
  }

  /* ---------- Befehle ---------- */
  LW.befehl('fussnote.einfuegen', { titel: 'Fussnote einfügen', aktiv: sperrGrund, ausfuehren: function () { return einfuegen(); } });
  LW.befehl('fussnote.bearbeiten', { titel: 'Fussnote bearbeiten', versteckt: true, aktiv: sperrGrund, ausfuehren: function (id) { return bearbeiten(id); } });
  LW.befehl('fussnoten.zeigen', { titel: 'Fussnoten anzeigen', aktiv: sperrGrund, ausfuehren: function () { return zeigen(); } });
  /* Band-Knopf «Fussnoten»: Steht die Schreibmarke im Text, fügt er eine Fussnote ein (das ist, was man meistens will).
     Sonst zeigt er die Liste, damit der Knopf nie ins Leere läuft. */
  LW.befehl('fussnote.band', { titel: 'Fussnote einfügen oder Liste zeigen', versteckt: true, aktiv: sperrGrund, ausfuehren: function () {
    var a = E.auswahl();
    return a.rahmenId && a.range ? einfuegen() : zeigen();
  } });
  LW.funktionEcht('W25', 'fussnote.band');

  LW.an('fussnote-doppelklick', function (d) {
    if (LW.zustand.modus !== 'bearbeiten' || !d || !d.id) return;
    LW.fuehreAus('fussnote.bearbeiten', d.id);
  });

  /* ---------- Hinweis: Fussnote ohne Text ---------- */
  var timer = null;
  function hinweise() {
    timer = null;
    var doc = LW.zustand.doc, liste = [];
    if (doc && doc.art === 'dokument') {
      D.index(doc, true).fussnoten.forEach(function (f) {
        if (!nurText(f.html)) liste.push({ id: 'fussnote-leer-' + f.id, art: 'hinweis', text: 'Fussnote ' + f.nr + ' auf Seite ' + f.seite + ' hat noch keinen Text. Doppelklick auf die Ziffer öffnet sie.', seitenId: f.seitenId, blockId: f.blockId });
      });
    }
    LW.hinweise.melde('fussnoten', liste);
  }
  function plane() { clearTimeout(timer); timer = setTimeout(hinweise, 250); }
  LW.an('doc-geladen', plane);
  LW.an('doc-geaendert', plane);

  LW.fussnotenModul = { einfuegen: einfuegen, bearbeiten: bearbeiten, zeigen: zeigen, hinweise: hinweise };
})();
