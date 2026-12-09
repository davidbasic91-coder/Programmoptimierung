/* == 55-verweise.js: Links und Sprünge (W26), Querverweise, Stichworte, Bildbeschriftung (W27). Besitzer: Paket C (Etappe 3) ==
   Der Kern rechnet und zeichnet (07-dossier.js, 10-editor.js): span[data-lw-ref], span[data-lw-ix], a[href], bildblock.beschriftung.
   Dieses Modul bringt Befehle, Dialoge und Hinweise. Alles nur im Modus «Bearbeiten». Nicht drin (bewusst): Links auf andere Dokumente,
   Stichworte mit Unterbegriffen, Verweise auf Fussnoten. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui, D = LW.dossier;
  var ERLAUBT = ['http:', 'https:', 'mailto:'];

  /* ---------- Hilfen ---------- */
  function grund() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Das geht nur im Modus «Bearbeiten».';
    if (LW.zustand.doc.nurLesen) return 'Dieses Dokument ist nur zum Lesen offen.';
    return true;
  }
  function bearbeitenOk() { var g = grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; } return true; }
  function wort(doc) { return doc && doc.art === 'praesentation' ? 'Folie' : 'Seite'; }
  function tplEl(html) { var h = document.createElement('div'); var t = document.createElement('template'); t.innerHTML = LW.saeubern(html); h.appendChild(t.content); return h; }
  function eng(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function entpacke(e) { while (e.firstChild) e.parentNode.insertBefore(e.firstChild, e); e.remove(); }
  function blockVon(n) {   // Absatz oder Tabellenzelle, in der ein Knoten liegt
    if (!n) return null;
    n = n.nodeType === 3 ? n.parentNode : n;
    return n.closest ? n.closest('.lw-rahmen p[data-block], .lw-rahmen td, .lw-rahmen th') : null;
  }
  function meldeFehlerIn(box) {
    return function (t, feld) {
      box.textContent = t; box.hidden = false;
      if (feld) { feld.setAttribute('aria-invalid', 'true'); feld.focus(); }
      return false;
    };
  }
  /* Auswahl herstellen (Dialoge nehmen den Fokus weg) */
  function stelleHer(merk) { if (merk) E.setzeAuswahl(merk); }
  function setzeNach(elm) {   // Schreibmarke direkt hinter ein Element (für domBefehl)
    var rEl = elm.closest('.lw-rahmen');
    if (rEl && document.activeElement !== rEl) rEl.focus({ preventScroll: true });
    var r = document.createRange(); r.setStartAfter(elm); r.collapse(true);
    var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  function stelleName(z, doc) {
    var t = z.art === 'abbildung' ? 'Abbildung ' + z.nr + ': ' + z.text : z.text;
    return new Array(z.art === 'abbildung' ? 1 : Math.max(1, z.ebene)).join('  ') + t + ' (' + wort(doc) + ' ' + z.seite + ')';
  }

  /* ---------- Adresse prüfen ---------- */
  /* -> { ok: true, href } | { ok: false, fehler } */
  function pruefeAdresse(roh) {
    var t = String(roh || '').trim();
    if (!t) return { ok: false, fehler: 'Gib eine Adresse ein, zum Beispiel https://www.beispiel.ch.' };
    if (/\s/.test(t)) return { ok: false, fehler: 'Eine Adresse darf keine Leerzeichen enthalten.' };
    if (t.length > 2000) return { ok: false, fehler: 'Die Adresse ist zu lang (über 2000 Zeichen).' };
    if (/^[^\s@:\/]+@[^\s@:\/]+\.[^\s@:\/]+$/.test(t)) t = 'mailto:' + t;
    var schema = /^([a-z][a-z0-9+.\-]*):(?!\d)/i.exec(t);
    if (schema) {
      if (ERLAUBT.indexOf(schema[1].toLowerCase() + ':') < 0) return { ok: false, fehler: 'Diese Adresse ist nicht erlaubt. Erlaubt sind nur Adressen mit https://, http:// oder mailto:.' };
    } else if (t.charAt(0) === '#' || t.charAt(0) === '/' || t.charAt(0) === '\\') {
      return { ok: false, fehler: 'Das ist keine Adresse im Netz. Für eine Stelle im Dokument wähle «Stelle im Dokument».' };
    } else t = 'https://' + t;
    var u;
    try { u = new URL(t); } catch (e) { return { ok: false, fehler: 'Diese Adresse ist nicht gültig. Ein Beispiel: https://www.beispiel.ch' }; }
    if (ERLAUBT.indexOf(u.protocol) < 0) return { ok: false, fehler: 'Diese Adresse ist nicht erlaubt. Erlaubt sind nur Adressen mit https://, http:// oder mailto:.' };
    if (u.protocol !== 'mailto:' && (!u.hostname || u.hostname.indexOf('.') < 0 && u.hostname !== 'localhost')) return { ok: false, fehler: 'Diese Adresse ist nicht gültig. Ein Beispiel: https://www.beispiel.ch' };
    if (u.protocol === 'mailto:' && !/@/.test(t)) return { ok: false, fehler: 'Diese E-Mail-Adresse ist nicht gültig.' };
    return { ok: true, href: t };
  }

  /* ---------- Zielwahl (Überschriften und beschriftete Abbildungen) ---------- */
  function zielWahl(doc, vorId, beiAenderung) {
    var alle = D.ziele(doc);
    var such = el('input', { class: 'lw-eingabe', type: 'search', placeholder: 'Ziel suchen …', 'aria-label': 'Ziel suchen', 'data-feld': 'ziel-suche' });
    var liste = el('select', { class: 'lw-auswahl lw-vw-liste', size: '7', 'aria-label': 'Ziel', 'data-feld': 'ziel' });
    function fuelle() {
      var q = such.value.trim().toLowerCase(), alt = liste.value || vorId, n = 0, gefunden = false;
      liste.textContent = '';
      alle.forEach(function (z) {
        var t = stelleName(z, doc);
        if (q && t.toLowerCase().indexOf(q) < 0) return;
        var o = el('option', { value: z.blockId, text: t }); liste.appendChild(o); n++;
        if (z.blockId === alt) gefunden = true;
      });
      if (n) liste.value = gefunden ? alt : liste.options[0].value;
      if (beiAenderung) beiAenderung();
    }
    such.addEventListener('input', fuelle);
    liste.addEventListener('change', function () { if (beiAenderung) beiAenderung(); });
    such.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' && liste.options.length) { e.preventDefault(); liste.focus(); } });
    fuelle();
    return { el: el('div', { class: 'lw-vw-wahl' }, [such, liste]), wert: function () { return liste.value || null; }, ziele: alle, fuelle: fuelle };
  }
  function keineZiele(titel) {
    ui.dialog({
      titel: titel, breite: 480,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('p', { text: 'In diesem Dokument gibt es noch keine Stelle, auf die du verweisen kannst.' }),
        el('p', { class: 'lw-text-leise', text: 'Ziele sind Überschriften (Formatvorlage «Überschrift 1» bis «Überschrift 3») und Bilder mit einer Beschriftung. Gib zuerst einer Zeile eine Überschrift oder beschrifte ein Bild, dann kannst du hierher zurückkommen.' })
      ]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }]
    });
  }

  /* ---------- Auswahl prüfen: eine zusammenhängende Markierung in einem Absatz oder einer Zelle ---------- */
  function markierung(was) {   // -> { a, range } | null (mit Meldung)
    var a = E.auswahl();
    if (!a.rahmenId || !a.range) { ui.toast('Markiere zuerst Text in einem Absatz.', 'hinweis'); return null; }
    var r = a.range;
    if (r.collapsed || !a.text.trim()) { ui.toast('Markiere zuerst den Text, ' + (was || 'der angeklickt werden soll') + '.', 'hinweis'); return null; }
    var b1 = blockVon(r.startContainer), b2 = blockVon(r.endContainer);
    if (!b1 || b1 !== b2) { ui.toast('Die Markierung muss in einem einzigen Absatz oder in einer einzigen Tabellenzelle liegen.', 'hinweis'); return null; }
    var f = r.cloneContents();
    if (f.querySelector('span[data-lw-fn], span[data-lw-ref]')) { ui.toast('In der Markierung steht eine Fussnote oder ein Verweis. Markiere nur gewöhnlichen Text.', 'hinweis'); return null; }
    return { a: a, range: r, block: b1 };
  }
  function umschliesse(range, elm) {
    var frag = range.extractContents();
    elm.appendChild(frag);
    range.insertNode(elm);
    var r = document.createRange(); r.selectNodeContents(elm);
    var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  function vonSchreibmarke(sel) {   // Element mit diesem Selektor an der Schreibmarke/Markierung
    var a = E.auswahl(); if (!a.range) return null;
    var n = a.range.startContainer; n = n.nodeType === 3 ? n.parentNode : n;
    var e = n.closest ? n.closest(sel) : null;
    return e && e.closest('.lw-rahmen') ? e : null;
  }

  /* ========== Links ========== */
  function linkDialog(merk) {
    if (!bearbeitenOk()) return false;
    stelleHer(merk);
    var doc = LW.zustand.doc, vorhanden = vonSchreibmarke('a[href]'), mk = null;
    if (!vorhanden) {
      mk = markierung('der zum Link werden soll');
      if (!mk) return false;
      if (mk.range.cloneContents().querySelector('a')) { ui.toast('Die Markierung enthält schon einen Link. Setze die Schreibmarke in den Link, um ihn zu ändern.', 'hinweis'); return false; }
    }
    var gemerkt = merk || E.merkeAuswahl();
    var href0 = vorhanden ? vorhanden.getAttribute('href') : '';
    var modus = href0.charAt(0) === '#' ? 'stelle' : 'netz';
    var ziele = D.ziele(doc);
    var feldAdr = el('input', { class: 'lw-eingabe', type: 'text', value: modus === 'netz' ? href0 : '', placeholder: 'https://www.beispiel.ch', 'aria-label': 'Adresse im Netz', 'data-feld': 'adresse', autocomplete: 'off', spellcheck: 'false' });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' }), melde = meldeFehlerIn(fehler);
    var wahl = zielWahl(doc, href0.charAt(0) === '#' ? href0.slice(1) : null);
    var paneNetz = el('div', { class: 'lw-vw-pane', data: { pane: 'netz' } }, [
      el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Adresse im Netz' }), feldAdr]),
      el('p', { class: 'lw-text-leise', text: 'Erlaubt sind https://, http:// und mailto:. Fehlt der Anfang, ergänze ich https://.' })
    ]);
    var leerZiele = !ziele.length;
    var paneStelle = el('div', { class: 'lw-vw-pane', data: { pane: 'stelle' } }, leerZiele
      ? [el('p', { class: 'lw-text-leise', text: 'Es gibt noch keine Überschriften oder beschrifteten Bilder, zu denen der Link springen könnte.' })]
      : [el('p', { class: 'lw-text-leise', text: 'Wähle die Stelle, zu der der Link springt:' }), wahl.el]);
    var bNetz = el('button', { type: 'button', 'data-modus': 'netz', 'aria-pressed': 'false', text: 'Adresse im Netz' });
    var bStelle = el('button', { type: 'button', 'data-modus': 'stelle', 'aria-pressed': 'false', text: 'Stelle im Dokument' });
    function zeigeModus() {
      bNetz.setAttribute('aria-pressed', String(modus === 'netz')); bStelle.setAttribute('aria-pressed', String(modus === 'stelle'));
      paneNetz.hidden = modus !== 'netz'; paneStelle.hidden = modus !== 'stelle'; fehler.hidden = true;
    }
    bNetz.addEventListener('click', function () { modus = 'netz'; zeigeModus(); feldAdr.focus(); });
    bStelle.addEventListener('click', function () { modus = 'stelle'; zeigeModus(); });
    zeigeModus();
    var knoepfe = [];
    if (vorhanden) knoepfe.push({ text: 'Link entfernen', art: 'ghost', id: 'entfernen', aktion: function () {
      stelleHer(gemerkt);
      var e = vonSchreibmarke('a[href]');
      if (!e) { ui.toast('Der Link ist nicht mehr da.', 'hinweis'); return true; }
      E.domBefehl('Link entfernen', function () { var r = document.createRange(); r.selectNodeContents(e); entpacke(e); });
      return true;
    } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    knoepfe.push({ text: vorhanden ? 'Link ändern' : 'Link setzen', art: 'haupt', id: 'ok', aktion: function () {
      var href;
      if (modus === 'netz') {
        var p = pruefeAdresse(feldAdr.value);
        if (!p.ok) return melde(p.fehler, feldAdr);
        href = p.href;
      } else {
        var z = wahl.wert();
        if (!z) return melde(leerZiele ? 'Es gibt noch kein Ziel im Dokument. Nimm eine Adresse im Netz oder lege zuerst eine Überschrift an.' : 'Wähle eine Stelle aus der Liste.');
        href = '#' + z;
      }
      stelleHer(gemerkt);
      if (vorhanden) {
        var e = vonSchreibmarke('a[href]');
        if (!e) { ui.toast('Der Link ist nicht mehr da.', 'hinweis'); return true; }
        E.domBefehl('Link ändern', function () { e.setAttribute('href', href); });
      } else {
        var m2 = markierung('der zum Link werden soll'); if (!m2) return true;
        E.domBefehl('Link einfügen', function (a) {
          var an = document.createElement('a'); an.setAttribute('href', href);
          umschliesse(a.range, an);
        });
      }
      return true;
    } });
    ui.dialog({ eingabe: true,
      titel: vorhanden ? 'Link ändern' : 'Link einfügen', breite: 520, klasse: 'lw-dialog--link',
      inhalt: el('div', { class: 'lw-feldgruppe lw-ff' }, [
        mk ? el('p', { class: 'lw-text-leise' }, ['Markierter Text: «' + eng(mk.a.text).slice(0, 80) + '»']) : el('p', { class: 'lw-text-leise' }, ['Text des Links: «' + eng(vorhanden.textContent).slice(0, 80) + '»']),
        el('div', { class: 'lw-segment', role: 'group', 'aria-label': 'Art des Links' }, [bNetz, bStelle]),
        paneNetz, paneStelle, fehler
      ]),
      knoepfe: knoepfe
    });
    setTimeout(function () { (modus === 'netz' ? feldAdr : wahl.el.querySelector('input')).focus(); }, 10);
    return true;
  }

  /* Link anklicken (⌘/Ctrl+Klick im Bearbeiten, Klick im Modus Lernende): Adresse zeigen und kopieren. Links gehen im Artefakt nie von selbst auf. */
  function zeigeAdresse(href) {
    href = String(href || '');
    if (href.charAt(0) === '#') return false;
    var ok = /^(https?:|mailto:)/i.test(href);
    var feld = el('input', { class: 'lw-eingabe', type: 'text', value: href, readonly: '', 'aria-label': 'Adresse des Links', 'data-feld': 'link-adresse' });
    var hilfe = el('p', { class: 'lw-text-leise', role: 'status', hidden: '' });
    function kopiere() {
      feld.focus(); feld.select();
      var fertig = function (gut) {
        hilfe.hidden = false;
        hilfe.textContent = gut ? 'Die Adresse ist kopiert.' : 'Das Kopieren ging hier nicht von selbst. Die Adresse ist markiert: Kopiere sie mit ⌘C (Windows: Strg+C).';
        feld.select();
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(href).then(function () { fertig(true); }, function () { fertig(false); });
        else fertig(false);
      } catch (e) { fertig(false); }
    }
    var oeffnen = ok ? el('a', { class: 'lw-knopf lw-knopf--leise', href: href, target: '_blank', rel: 'noopener noreferrer', 'data-knopf': 'link-oeffnen',
      text: href.slice(0, 7).toLowerCase() === 'mailto:' ? 'E-Mail-Programm öffnen' : 'Im Browser öffnen' }) : null;
    var dlg = ui.dialog({
      titel: 'Link', breite: 520,
      inhalt: el('div', { class: 'lw-feldgruppe lw-ff' }, [
        el('p', { text: 'Dieser Link führt zu:' }), feld, hilfe,
        el('p', { class: 'lw-text-leise', text: 'Hier im Werkzeug öffnet sich der Link nicht von selbst. Kopiere die Adresse und füge sie im Browser ein. Im exportierten PDF und in Word kannst du den Link direkt anklicken.' }),
        oeffnen ? el('p', { class: 'lw-text-leise' }, [oeffnen, ' (je nach Gerät klappt das nicht überall)']) : null
      ]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }, { text: 'Adresse kopieren', art: 'haupt', id: 'kopieren', aktion: function () { kopiere(); return false; } }]
    });
    setTimeout(function () { feld.focus(); feld.select(); }, 10);
    return dlg;
  }
  LW.an('link-klick', function (d) { if (d && d.href && d.href.charAt(0) !== '#') zeigeAdresse(d.href); });

  /* ========== Querverweise ========== */
  function verweisDialog(merk, vorhanden) {
    if (!bearbeitenOk()) return false;
    var doc = LW.zustand.doc;
    var a0 = null;
    if (!vorhanden) {
      stelleHer(merk);
      a0 = E.auswahl();
      if (!a0.rahmenId || !a0.range || !blockVon(a0.range.startContainer)) { ui.toast('Setze die Schreibmarke an die Stelle im Text, wo der Verweis stehen soll.', 'hinweis'); return false; }
    }
    if (!D.ziele(doc).length && !vorhanden) { keineZiele('Querverweis einfügen'); return false; }
    var gemerkt = merk || E.merkeAuswahl();
    var form = vorhanden ? (vorhanden.getAttribute('data-lw-form') || 'seite') : 'beides';
    if (D.FORMEN.indexOf(form) < 0) form = 'seite';
    var vorId = vorhanden ? vorhanden.getAttribute('data-lw-ref') : null;
    var vorschau = el('p', { class: 'lw-vw-vorschau', 'data-feld': 'vorschau', 'aria-live': 'polite' });
    var FN = { seite: 'Nur Seite', text: 'Nur Text', beides: 'Text und Seite' };
    var knopfForm = {};
    var wahl = zielWahl(doc, vorId, aktualisiere);
    function aktualisiere() {
      Object.keys(knopfForm).forEach(function (k) { knopfForm[k].setAttribute('aria-pressed', String(k === form)); });
      if (!wahl) return;
      var z = wahl.wert(), t = z ? D.verweisText(doc, z, form) : null;
      vorschau.textContent = z ? 'Vorschau: «' + (t || D.FEHLT) + '»' : (vorId ? 'Das Ziel gibt es nicht mehr. Wähle ein neues.' : 'Kein Ziel gewählt.');
    }
    var segment = el('div', { class: 'lw-segment', role: 'group', 'aria-label': 'Form des Verweises' }, D.FORMEN.map(function (k) {
      var b = el('button', { type: 'button', 'data-form': k, 'aria-pressed': 'false', text: FN[k] || k, on: { click: function () { form = k; aktualisiere(); } } });
      knopfForm[k] = b; return b;
    }));
    aktualisiere();
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' }), melde = meldeFehlerIn(fehler);
    var knoepfe = [];
    if (vorhanden) knoepfe.push({ text: 'Verweis entfernen', art: 'ghost', id: 'entfernen', aktion: function () {
      var e = finde(vorhanden, vorId); if (!e) { ui.toast('Der Verweis ist nicht mehr da.', 'hinweis'); return true; }
      setzeNach(e);
      E.domBefehl('Querverweis entfernen', function () { e.replaceWith(document.createTextNode(e.textContent)); });
      return true;
    } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    knoepfe.push({ text: vorhanden ? 'Übernehmen' : 'Verweis einfügen', art: 'haupt', id: 'ok', aktion: function () {
      var z = wahl.wert(); if (!z) return melde('Wähle ein Ziel aus der Liste.');
      var t = D.verweisText(doc, z, form) || D.FEHLT;
      if (vorhanden) {
        var e = finde(vorhanden, vorId); if (!e) { ui.toast('Der Verweis ist nicht mehr da.', 'hinweis'); return true; }
        setzeNach(e);
        E.domBefehl('Querverweis ändern', function () { e.setAttribute('data-lw-ref', z); e.setAttribute('data-lw-form', form); e.removeAttribute('data-fehlt'); e.textContent = t; });
      } else {
        stelleHer(gemerkt);
        E.domBefehl('Querverweis einfügen', function (a) {
          var r = a.range.cloneRange(); r.collapse(false);
          var sp = document.createElement('span');
          sp.setAttribute('data-lw-ref', z); sp.setAttribute('data-lw-form', form); sp.setAttribute('contenteditable', 'false');
          sp.textContent = t;
          r.insertNode(sp);
          // Hinter einem nicht beschreibbaren Element kann der Browser die Schreibmarke nur in einen Text setzen: ein Leerzeichen als Anker
          var nx = sp.nextSibling, tn;
          if (nx && nx.nodeType === 3 && /^[\s]/.test(nx.nodeValue)) tn = nx;
          else if (nx && nx.nodeType === 3 && /^[.,;:!?)»]/.test(nx.nodeValue)) tn = null;
          else { tn = document.createTextNode('\u00a0'); sp.parentNode.insertBefore(tn, nx); }
          if (!tn) { setzeNach(sp); return; }
          var rEl = sp.closest('.lw-rahmen'); if (rEl && document.activeElement !== rEl) rEl.focus({ preventScroll: true });
          var r2 = document.createRange(); r2.setStart(tn, 1); r2.collapse(true);
          var se = window.getSelection(); se.removeAllRanges(); se.addRange(r2);
        });
      }
      return true;
    } });
    ui.dialog({ eingabe: true,
      titel: vorhanden ? 'Querverweis ändern' : 'Querverweis einfügen', breite: 540, klasse: 'lw-dialog--verweis',
      inhalt: el('div', { class: 'lw-feldgruppe lw-ff' }, [
        el('p', { class: 'lw-text-leise', text: 'Ein Querverweis zeigt die Seite oder den Titel einer Stelle und führt sich selbst nach, wenn sich die Stelle verschiebt oder umbenannt wird.' }),
        wahl.ziele.length ? wahl.el : el('p', { class: 'lw-text-leise', text: 'Es gibt keine Ziele mehr im Dokument.' }),
        el('div', { class: 'lw-ff-zeile' }, [el('span', { text: 'Form' }), segment]), vorschau, fehler
      ]),
      knoepfe: knoepfe
    });
    return true;
  }
  function finde(elm, id) {   // das Element wiederfinden, falls die Seite inzwischen neu gezeichnet wurde
    if (elm && document.contains(elm)) return elm;
    var alle = document.querySelectorAll('#lw-seiten .lw-rahmen span[data-lw-ref="' + String(id).replace(/"/g, '') + '"]');
    return alle.length === 1 ? alle[0] : null;
  }
  LW.an('verweis-doppelklick', function (d) {
    if (!d || !d.element || LW.zustand.modus !== 'bearbeiten') return;
    verweisDialog(null, d.element);
  });

  /* ========== Stichworte ========== */
  function stichwortDialog(merk, vorhanden) {
    if (!bearbeitenOk()) return false;
    var mk = null;
    if (!vorhanden) {
      stelleHer(merk);
      vorhanden = vonSchreibmarke('span[data-lw-ix]');
    }
    if (!vorhanden) {
      mk = markierung('der als Stichwort dienen soll');
      if (!mk) return false;
      if (mk.range.cloneContents().querySelector('span[data-lw-ix]')) { ui.toast('Die Markierung enthält schon ein Stichwort. Setze die Schreibmarke dorthin, um es zu ändern.', 'hinweis'); return false; }
    }
    var gemerkt = merk || E.merkeAuswahl();
    var vor = vorhanden ? eng(vorhanden.getAttribute('data-lw-ix') || vorhanden.textContent) : eng(mk.a.text).slice(0, 100);
    var feld = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '100', value: vor, 'aria-label': 'Stichwort', 'data-feld': 'begriff' });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' }), melde = meldeFehlerIn(fehler);
    var knoepfe = [];
    if (vorhanden) knoepfe.push({ text: 'Stichwort entfernen', art: 'ghost', id: 'entfernen', aktion: function () {
      var e = finde2(vorhanden); if (!e) { ui.toast('Das Stichwort ist nicht mehr da.', 'hinweis'); return true; }
      setzeNach(e);
      E.domBefehl('Stichwort entfernen', function () { entpacke(e); });
      return true;
    } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    knoepfe.push({ text: vorhanden ? 'Übernehmen' : 'Stichwort setzen', art: 'haupt', id: 'ok', aktion: function () {
      var b = eng(feld.value);
      if (!b) return melde('Das Stichwort darf nicht leer sein.', feld);
      if (vorhanden) {
        var e = finde2(vorhanden); if (!e) { ui.toast('Das Stichwort ist nicht mehr da.', 'hinweis'); return true; }
        setzeNach(e);
        E.domBefehl('Stichwort ändern', function () { e.setAttribute('data-lw-ix', b); });
      } else {
        stelleHer(gemerkt);
        if (!markierung()) return true;
        E.domBefehl('Stichwort setzen', function (a) {
          var sp = document.createElement('span'); sp.setAttribute('data-lw-ix', b);
          umschliesse(a.range, sp);
        });
      }
      return true;
    } });
    ui.dialog({ eingabe: true,
      titel: vorhanden ? 'Stichwort ändern' : 'Stichwort setzen', breite: 480, klasse: 'lw-dialog--stichwort',
      inhalt: el('div', { class: 'lw-feldgruppe lw-ff' }, [
        mk ? el('p', { class: 'lw-text-leise', text: 'Markierter Text: «' + eng(mk.a.text).slice(0, 80) + '»' }) : el('p', { class: 'lw-text-leise', text: 'Stelle im Text: «' + eng(vorhanden.textContent).slice(0, 80) + '»' }),
        el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Stichwort im Verzeichnis' }), feld]),
        el('p', { class: 'lw-text-leise', text: 'Der Begriff darf anders lauten als der Text, zum Beispiel «Bindung» für «die Bindung zwischen Kind und Eltern». Im Stichwortverzeichnis stehen alle Stellen mit demselben Begriff beisammen.' }),
        fehler
      ]),
      knoepfe: knoepfe
    });
    return true;
  }
  function finde2(elm) { return elm && document.contains(elm) ? elm : null; }
  LW.an('stichwort-doppelklick', function (d) {
    if (!d || !d.element || LW.zustand.modus !== 'bearbeiten') return;
    stichwortDialog(null, d.element);
  });

  /* Stichwort an allen Stellen umbenennen (neu = Text) oder entfernen (neu = null) */
  function aendereStichwort(alt, neu) {
    E.syncAusDom();
    var anzahl = 0;
    var ok = LW.aendern(neu == null ? 'Stichwort entfernen' : 'Stichwort umbenennen', function (doc) {
      D.jederBlock(doc, function (b) {
        D.htmlStellen(b).forEach(function (st) {
          if (st.html.indexOf('data-lw-ix') < 0) return;
          var h = tplEl(st.html), geaendert = false;
          Array.prototype.forEach.call(h.querySelectorAll('span[data-lw-ix]'), function (sp) {
            if (eng(sp.getAttribute('data-lw-ix') || sp.textContent) !== alt) return;
            geaendert = true; anzahl++;
            if (neu == null) entpacke(sp); else sp.setAttribute('data-lw-ix', neu);
          });
          if (geaendert) st.setze(h.innerHTML);
        });
      });
    });
    return ok ? anzahl : 0;
  }

  function stichwortListe(merk) {
    var doc = LW.zustand.modus === 'lernende' ? E.gezeigtesDoc() : LW.zustand.doc;   // Lernende sehen nur ihre Fassung
    if (!doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    var dlg = null;
    function neuOeffnen() { if (dlg) dlg.schliessen(); setTimeout(function () { stichwortListe(merk); }, 0); }
    var liste = D.stichworte(doc), w = wort(doc);
    var kannAendern = grund() === true;
    var inhalt;
    if (!liste.length) inhalt = ui.leer ? ui.leer({ titel: 'Noch keine Stichworte', text: 'Markiere einen Begriff im Text und wähle «Stichwort setzen».', klein: true }) : el('p', { class: 'lw-text-leise', text: 'In diesem Dokument gibt es noch keine Stichworte. Markiere einen Begriff im Text und wähle «Stichwort setzen».' });
    else inhalt = el('div', { class: 'lw-ff-liste' }, [el('table', { class: 'lw-tabelle-ui lw-ff-tabelle', 'data-tabelle': 'stichworte' }, [
      el('thead', {}, el('tr', {}, [el('th', { text: 'Stichwort' }), el('th', { text: w === 'Folie' ? 'Folien' : 'Seiten' }), el('th', { text: '' })])),
      el('tbody', {}, liste.map(function (s) {
        var knopfe = [ui.knopf('Zeigen', 'klein', function () {
          var z = s.ziele[0], sd = doc.seiten[z.si];
          if (dlg) dlg.schliessen();
          setTimeout(function () { if (sd) E.zeige(sd.id, z.blockId); }, 0);
        })];
        if (kannAendern) {
          knopfe.push(ui.knopf('Umbenennen', 'klein', function () { umbenennen(s.begriff); }));
          knopfe.push(ui.knopf('Entfernen', 'klein', function () {
            var n = aendereStichwort(s.begriff, null);
            ui.toast(n ? 'Stichwort «' + s.begriff + '» ist entfernt (' + n + (n === 1 ? ' Stelle' : ' Stellen') + '). Der Text bleibt stehen.' : 'Das ging nicht.', n ? 'ok' : 'hinweis');
            neuOeffnen();
          }));
        }
        return el('tr', { data: { begriff: s.begriff } }, [el('td', { text: s.begriff }), el('td', { text: s.seiten.join(', ') }), el('td', { class: 'lw-vw-knoepfe' }, knopfe)]);
      }))
    ])]);
    function umbenennen(alt) {
      var f = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '100', value: alt, 'aria-label': 'Neues Stichwort', 'data-feld': 'neuer-begriff' });
      var fe = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' }), m = meldeFehlerIn(fe);
      ui.dialog({ eingabe: true,
        titel: 'Stichwort umbenennen', breite: 420,
        inhalt: el('div', { class: 'lw-feldgruppe lw-ff' }, [
          el('p', { class: 'lw-text-leise', text: 'Der neue Begriff gilt an allen Stellen. Der Text im Dokument bleibt, wie er ist.' }),
          el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Neues Stichwort' }), f]), fe
        ]),
        knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: 'Umbenennen', art: 'haupt', id: 'ok', aktion: function () {
          var n = eng(f.value); if (!n) return m('Das Stichwort darf nicht leer sein.', f);
          if (n !== alt) aendereStichwort(alt, n);
          neuOeffnen(); return true;
        } }]
      });
    }
    var vz = LW.befehle['verzeichnis.einfuegen'];
    var vzKnopf = vz && kannAendern ? ui.knopf('Stichwortverzeichnis einfügen', 'ghost', function () {
      if (dlg) dlg.schliessen();
      setTimeout(function () { stelleHer(merk); LW.fuehreAus('verzeichnis.einfuegen', 'stichwort'); }, 0);
    }) : null;
    if (vzKnopf) vzKnopf.setAttribute('data-knopf', 'stichwortverzeichnis');
    dlg = ui.dialog({
      titel: 'Stichworte (' + liste.length + ')', breite: 600, klasse: 'lw-dialog--stichworte',
      inhalt: el('div', { class: 'lw-feldgruppe lw-ff' }, [inhalt, vzKnopf ? el('div', { class: 'lw-ff-knoepfe' }, [vzKnopf]) : null]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }]
    });
    return true;
  }

  /* ========== Menü der Funktion «Verweise und Links» ========== */
  function verweiseZeigen() {
    var doc = LW.zustand.doc;
    if (!doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    E.syncAusDom();
    var merk = E.merkeAuswahl(), dlg = null;
    var g = grund(), anzahl = D.stichworte(doc).length;
    function los(fn) { return function () { if (dlg) dlg.schliessen(); setTimeout(function () { fn(merk); }, 0); }; }
    function k(text, art, fn, id, sperre) {
      var b = ui.knopf(text, sperre ? 'sperre' : art, sperre ? function () { ui.toast(sperre, 'hinweis'); } : los(fn));
      b.setAttribute('data-knopf', id); if (sperre) { b.setAttribute('aria-disabled', 'true'); b.title = sperre; }
      return b;
    }
    var sp = g !== true ? g : null;
    var vz = LW.befehle['verzeichnis.einfuegen'];
    dlg = ui.dialog({
      titel: 'Verweise und Links', breite: 560, klasse: 'lw-dialog--verweise',
      inhalt: el('div', { class: 'lw-feldgruppe lw-ff' }, [
        el('p', { text: 'Markiere im Text ein Wort und mach daraus einen Link oder ein Stichwort. Für einen Querverweis setzt du die Schreibmarke an die Stelle, wo er stehen soll.' }),
        el('h3', { text: 'Im Text einfügen' }),
        el('div', { class: 'lw-ff-knoepfe' }, [
          k('Link einfügen …', 'ghost', linkDialog, 'link', sp),
          k('Querverweis einfügen …', 'ghost', function (m) { verweisDialog(m); }, 'verweis', sp),
          k('Stichwort setzen …', 'ghost', function (m) { stichwortDialog(m); }, 'stichwort', sp)
        ]),
        el('h3', { text: 'Stichworte im Dokument (' + anzahl + ')' }),
        el('div', { class: 'lw-ff-knoepfe' }, [
          k('Liste der Stichworte', 'ghost', stichwortListe, 'liste', null),
          vz ? k('Stichwortverzeichnis einfügen', 'ghost', function (m) { stelleHer(m); LW.fuehreAus('verzeichnis.einfuegen', 'stichwort'); }, 'verzeichnis', sp) : null
        ]),
        el('p', { class: 'lw-text-leise', text: 'Links gehen hier im Werkzeug nicht von selbst auf: Mit ⌘-Klick (Windows: Strg+Klick) siehst du die Adresse und kannst sie kopieren. Im exportierten PDF und in Word sind sie anklickbar.' })
      ]),
      knoepfe: [{ text: 'Schliessen', art: 'ghost' }]
    });
    return true;
  }

  LW.befehl('verweise.zeigen', { titel: 'Verweise und Links', funktion: 'W26', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }, ausfuehren: verweiseZeigen });
  LW.befehl('link.einfuegen', { titel: 'Link einfügen oder ändern', aktiv: grund, ausfuehren: function () { E.syncAusDom(); return linkDialog(null); } });
  LW.befehl('verweis.einfuegen', { titel: 'Querverweis einfügen', aktiv: grund, ausfuehren: function () { E.syncAusDom(); return verweisDialog(null); } });
  LW.befehl('stichwort.setzen', { titel: 'Stichwort setzen', aktiv: grund, ausfuehren: function () { E.syncAusDom(); return stichwortDialog(null); } });
  LW.befehl('stichworte.zeigen', { titel: 'Liste der Stichworte', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }, ausfuehren: function () { return stichwortListe(E.merkeAuswahl()); } });
  LW.funktionEcht('W26', 'verweise.zeigen');

  /* ========== Bildbeschriftung ========== */
  function findeBlock(doc, id) {
    var r = null;
    D.jederBlock(doc, function (b) { if (b.id === id) r = b; });
    return r;
  }
  function abbildungNr(doc, blockId, text) {   // welche Nummer bekäme das Bild mit dieser Beschriftung?
    var k = LW.story.kopie(doc), b = findeBlock(k, blockId);   // Story-sicher (06b-story.js)
    if (!b) return null;
    if (text) b.beschriftung = text; else delete b.beschriftung;
    var z = D.index(k, true).ziel[blockId];
    D.vergiss();
    return z && z.art === 'abbildung' ? z.nr : null;
  }
  /* Das Befehlsfeld (⌘K) stellt eine als Ganzes gewählte Abbildung nicht wieder her: Wir merken sie uns beim Öffnen des Befehlsfelds. */
  var merkBild = null;
  (function () {
    var bf = LW.befehle['befehlsfeld']; if (!bf || !bf.ausfuehren) return;
    var alt = bf.ausfuehren;
    bf.ausfuehren = function () { var id = E.festGewaehlt(); merkBild = id ? { id: id, zeit: Date.now() } : null; return alt.apply(this, arguments); };
  })();
  function beschriftungDialog(blockId) {
    if (!bearbeitenOk()) return false;
    var doc = LW.zustand.doc;
    var id = typeof blockId === 'string' ? blockId : E.festGewaehlt();
    if (!id && merkBild && Date.now() - merkBild.zeit < 20000) id = merkBild.id;   // ⌘K hat die Auswahl des festen Blocks nicht zurückgegeben
    merkBild = null;
    var b = id ? findeBlock(doc, id) : null;
    if (!b || b.typ !== 'bild') {
      ui.toast('Klicke zuerst auf das Bild, das du beschriften willst. Bilder holst du über ⌘K «Bild einfügen» oder aus Word oder PowerPoint.', 'hinweis', { dauer: 7000 });
      return false;
    }
    var hat = typeof b.beschriftung === 'string' && b.beschriftung.trim();
    var feld = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '200', value: hat ? b.beschriftung : '', 'aria-label': 'Beschriftung', 'data-feld': 'beschriftung', placeholder: 'Zum Beispiel: Der Wasserkreislauf' });
    var vorschau = el('p', { class: 'lw-vw-vorschau', 'data-feld': 'vorschau', 'aria-live': 'polite' });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' }), melde = meldeFehlerIn(fehler);
    function rein() { return String(feld.value || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim(); }
    function aktualisiere() {
      var t = rein();
      if (!t) { vorschau.textContent = 'Vorschau: noch keine Beschriftung.'; return; }
      var n = abbildungNr(doc, id, t);
      vorschau.textContent = 'Vorschau: «Abbildung ' + (n || '?') + ': ' + t + '»';
    }
    feld.addEventListener('input', aktualisiere); aktualisiere();
    var vz = LW.befehle['verzeichnis.einfuegen'], dlg = null;
    var vzKnopf = vz ? ui.knopf('Abbildungsverzeichnis einfügen', 'ghost', function () {
      if (dlg) dlg.schliessen();
      setTimeout(function () { LW.fuehreAus('verzeichnis.einfuegen', 'abbildungen'); }, 0);
    }) : null;
    if (vzKnopf) vzKnopf.setAttribute('data-knopf', 'abbildungsverzeichnis');
    var knoepfe = [];
    if (hat) knoepfe.push({ text: 'Beschriftung entfernen', art: 'ghost', id: 'entfernen', aktion: function () {
      LW.aendern('Bildbeschriftung entfernen', function (d) { var x = findeBlock(d, id); if (!x) throw new Error('Das Bild gibt es nicht mehr.'); delete x.beschriftung; });
      return true;
    } });
    knoepfe.push({ text: 'Abbrechen', art: 'ghost', id: 'abbrechen' });
    knoepfe.push({ text: 'Beschriftung setzen', art: 'haupt', id: 'ok', aktion: function () {
      var t = rein();
      if (!t) return melde('Schreibe einen Text, zum Beispiel «Der Wasserkreislauf». Zum Löschen wähle «Beschriftung entfernen».', feld);
      if (t.length > 200) return melde('Die Beschriftung darf höchstens 200 Zeichen lang sein.', feld);
      LW.aendern('Bildbeschriftung', function (d) { var x = findeBlock(d, id); if (!x) throw new Error('Das Bild gibt es nicht mehr.'); x.beschriftung = t; });
      return true;
    } });
    dlg = ui.dialog({ eingabe: true,
      titel: 'Bildbeschriftung', breite: 520, klasse: 'lw-dialog--beschriftung',
      inhalt: el('div', { class: 'lw-feldgruppe lw-ff' }, [
        el('label', { class: 'lw-ff-zeile' }, [el('span', { text: 'Text unter dem Bild (höchstens 200 Zeichen)' }), feld]), vorschau,
        el('p', { class: 'lw-text-leise', text: 'Die Nummer wird von selbst gezählt und ändert sich, wenn du Bilder davor einfügst oder löschst. Auf eine beschriftete Abbildung kannst du mit einem Querverweis zeigen.' }),
        vzKnopf ? el('div', { class: 'lw-ff-knoepfe' }, [vzKnopf]) : null, fehler
      ]),
      knoepfe: knoepfe
    });
    return true;
  }
  LW.befehl('bild.beschriftung', { titel: 'Bildbeschriftung', funktion: 'W27', aktiv: grund, ausfuehren: function (blockId) { return beschriftungDialog(blockId); } });
  LW.funktionEcht('W27', 'bild.beschriftung');
  E.kontext(function () {
    var id = E.festGewaehlt(); if (!id || !LW.zustand.doc) return [];
    var b = findeBlock(LW.zustand.doc, id);
    if (!b || b.typ !== 'bild') return [];
    return ['trenner', { text: 'Bildbeschriftung …', aktion: function () { LW.fuehreAus('bild.beschriftung', id); } }];
  });

  /* ========== Hinweise: Verweise und Sprünge ohne Ziel ========== */
  var timer = null;
  function hinweise() {
    timer = null;
    var doc = LW.zustand.doc, liste = [];
    if (doc) {
      var ixL = null;
      if (LW.fassung && LW.fassung.hat(doc)) { var c = D.index(LW.fassung.filtere(doc, 'lern'), true); ixL = { seiteVon: c.seiteVon }; D.vergiss(); }
      var ix = D.index(doc);
      D.jederBlock(doc, function (b, o) {
        D.htmlStellen(b).forEach(function (st) {
          if (st.html.indexOf('data-lw-ref') < 0 && st.html.indexOf('href="#') < 0) return;
          var h = tplEl(st.html);
          Array.prototype.forEach.call(h.querySelectorAll('span[data-lw-ref]'), function (sp, i) {
            var zid = sp.getAttribute('data-lw-ref'), fo = sp.getAttribute('data-lw-form');
            if (ix.seiteVon[zid] && !ix.ziel[zid] && fo !== 'seite') liste.push({ id: 'verweis-' + b.id + '-k' + liste.length, art: 'hinweis', text: 'Ein Querverweis auf Seite ' + (o.si + 1) + ' zeigt auf eine Stelle, die keine Überschrift und keine beschriftete Abbildung mehr ist. Er zeigt darum nur noch die Seitenzahl. Wähle ein neues Ziel (Doppelklick).', seitenId: o.seite.id, blockId: b.id });
            if (ixL && ix.seiteVon[zid] && !ixL.seiteVon[zid] && ixL.seiteVon[b.id]) liste.push({ id: 'verweis-' + b.id + '-l' + liste.length, art: 'hinweis', text: 'Ein Querverweis auf Seite ' + (o.si + 1) + ' zeigt auf eine Stelle, die nur die Lehrperson sieht. In der Lernendenfassung steht dort «' + D.FEHLT + '».', seitenId: o.seite && o.seite.id, blockId: b.id });
            if (!ix.seiteVon[zid]) liste.push({ id: 'verweis-' + b.id + '-r' + liste.length, art: 'hinweis', text: 'Ein Querverweis auf Seite ' + (o.si + 1) + ' zeigt auf eine Stelle, die es nicht mehr gibt («' + D.FEHLT + '»). Wähle ein neues Ziel (Doppelklick) oder entferne den Verweis.', seitenId: o.seite.id, blockId: b.id });
          });
          Array.prototype.forEach.call(h.querySelectorAll('a[href^="#"]'), function (a) {
            if (!ix.seiteVon[a.getAttribute('href').slice(1)]) liste.push({ id: 'verweis-' + b.id + '-s' + liste.length, art: 'hinweis', text: 'Der Link «' + eng(a.textContent).slice(0, 40) + '» springt zu einer Stelle, die es nicht mehr gibt. Ändere den Link oder entferne ihn.', seitenId: o.seite.id, blockId: b.id });
          });
        });
      });
    }
    LW.hinweise.melde('verweise', liste);
  }
  function plane() { clearTimeout(timer); timer = setTimeout(hinweise, 200); }
  LW.an('doc-geladen', plane);
  LW.an('doc-geaendert', plane);

  LW.verweise = { pruefeAdresse: pruefeAdresse, hinweise: hinweise, stichwortAendern: aendereStichwort };
})();
