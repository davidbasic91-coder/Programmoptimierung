/* == 59-kasten.js: Baustein «Kasten» (Merken, Schritte, Kacheln, …) als ein fester Blocktyp «kasten». Besitzer: Paket Kasten-Kern ==
   Verbindliche Spezifikation: docs/KASTEN-SPEZ.md. Die Arten stehen als Tabelle in 59-kasten-daten.js (LW.kastenDaten), hier ist kein Code je Art.
   Block = { id, typ:'kasten', art, titel?, text, eintraege? [{ titel, text }], loesung?, fassung? }   (optionale Felder nie leer gespeichert)
   Schnittstelle für Editor UND Exporte:  LW.kasten.arten() / art(id) / neu(artId) / teile(block, { fassung }) / klartext(block, { loesung })
   DOM: <div class="lw-b lw-fest lw-kasten" data-block data-typ="kasten" data-art data-farbe data-liste> Kopf, Text, Einträge, Lösung (nur Lehrfassung).
   Befehle: kasten.einfuegen (Argument = Art-Id, ohne Argument ein Menü), kasten.bearbeiten (Argument = Block-Id oder der gewählte Block).
   Kopieren: kasten.kopieren / kasten.ausschneiden / kasten.einfuegen-kopie und Strg/Cmd+C, X, V auf dem gewählten Baustein (eigene interne Ablage;
   in die System-Zwischenablage geht nur der Klartext ohne Lösung). Einfügen: nach dem gewählten Block, sonst an der Schreibmarke, neue Id.
   Bedienung: Doppelklick oder Enter auf den gewählten Block öffnet den Dialog. Abweichung von Word/Studio: Der Text wird im Dialog bearbeitet,
   nicht direkt auf der Seite (feste Blöcke sind im Editor nicht beschreibbar).
   Lösung: nie in Lernenden-Ausgaben. Dafür umhüllt dieses Modul LW.fassung.filtere und LW.fassung.fuerExport (entfernt nur block.loesung). */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var K = LW.kasten = {};
  var ERSATZ = { id: 'hinweis', name: 'Hinweis', beschriftung: 'Hinweis', symbol: 'warnung', farbe: 'hinweis',
    teile: { text: true, liste: null, loesung: true }, start: { text: '', eintraege: [] }, studio: 'hinweis' };
  var FARBEN = { akzent: 1, hinweis: 1, ok: 1, auswahl: 1, fokus: 1 };   // Farbgruppen aus 00-werte.css
  var TITEL_LISTEN = { kacheln: 1, agenda: 1, skala: 1, felder: 1 };   // nur hier hat ein Eintrag eine eigene Überschrift

  /* ---------- Hilfen ---------- */
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }
  /* Nur <b> <i> <u> <br>: LW.saeubern, dann alles andere aufgelöst */
  function rein(html) {
    var s = LW.saeubern(String(html == null ? '' : html));
    if (!/<(?!\/?(b|i|u|br)\b)/i.test(s)) return s;
    var t = document.createElement('template'); t.innerHTML = s;
    Array.prototype.slice.call(t.content.querySelectorAll('*')).forEach(function (n) {
      if (/^(B|I|U|BR)$/.test(n.nodeName)) return;
      while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n);
      n.remove();
    });
    var d = document.createElement('div'); d.appendChild(t.content); return d.innerHTML;
  }
  function nurText(html) {
    var t = document.createElement('template'); t.innerHTML = String(html == null ? '' : html);
    Array.prototype.slice.call(t.content.querySelectorAll('br')).forEach(function (b) { b.replaceWith(document.createTextNode(' ')); });
    return (t.content.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function artenListe() { return (LW.kastenDaten && Array.isArray(LW.kastenDaten.arten)) ? LW.kastenDaten.arten : []; }
  K.arten = function () { return artenListe().slice(); };
  K.art = function (id) {
    var a = artenListe();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  };
  function artOderErsatz(id) { return K.art(id) || K.art('hinweis') || ERSATZ; }
  function hatListe(a) { return !!(a.teile && a.teile.liste); }

  K.neu = function (artId) {
    var a = artOderErsatz(artId), st = a.start || {};
    var b = { id: LW.neueId('b'), typ: 'kasten', art: a.id, text: String(st.text || '') };
    if (hatListe(a)) b.eintraege = kopie(Array.isArray(st.eintraege) ? st.eintraege : []);
    return b;
  };

  K.teile = function (block, opt) {
    opt = opt || {};
    block = block || {};
    var a = artOderErsatz(block.art), t = a.teile || {};
    var liste = t.liste || null;
    var titel = typeof block.titel === 'string' && nurText(block.titel) ? nurText(block.titel) : a.beschriftung;
    var eintraege = [];
    if (liste && Array.isArray(block.eintraege)) {
      block.eintraege.forEach(function (e, i) {
        e = e || {};
        eintraege.push({ nr: i + 1, titel: nurText(e.titel), text: rein(e.text) });
      });
    }
    var loes = null;
    if (opt.fassung !== 'lern' && t.loesung !== false && typeof block.loesung === 'string' && nurText(block.loesung)) loes = rein(block.loesung);
    return { art: a.id, titel: titel, farbe: FARBEN[a.farbe] ? a.farbe : 'hinweis', symbol: a.symbol || 'warnung', liste: liste,
      text: t.text === false ? '' : rein(block.text), eintraege: eintraege, loesung: loes };
  };

  K.klartext = function (block, opt) {
    var p = K.teile(block, { fassung: opt && opt.loesung ? 'lehr' : 'lern' }), z = [p.titel];
    if (nurText(p.text)) z.push(nurText(p.text));
    p.eintraege.forEach(function (e) {
      var t = nurText(e.text), s = e.titel && t ? e.titel + ': ' + t : (e.titel || t);
      if (s) z.push(s);
    });
    if (p.loesung && opt && opt.loesung) z.push('Lösung: ' + nurText(p.loesung));
    return z.join('\n');
  };

  /* ---------- Darstellung ---------- */
  function htmlInto(e, html) { e.innerHTML = html; }
  LW.blocktyp('kasten', {
    name: 'Baustein',
    zeichne: function (block) {
      var lern = LW.zustand.modus === 'lernende';
      var p = K.teile(block, { fassung: lern ? 'lern' : 'lehr' });
      var d = el('div', { class: 'lw-kasten', 'data-art': p.art, 'data-farbe': p.farbe });
      if (p.liste) d.setAttribute('data-liste', p.liste);
      d.appendChild(el('div', { class: 'lw-kasten-kopf' }, [ui.sym(p.symbol), el('span', { class: 'lw-kasten-name', text: p.titel })]));
      var a = artOderErsatz(block.art);
      if (!a.teile || a.teile.text !== false) {
        var t = el('div', { class: 'lw-kasten-text' });
        htmlInto(t, p.text);
        if (!nurText(p.text)) { t.setAttribute('data-leer', 'true'); t.setAttribute('data-platzhalter', 'Text im Dialog eingeben (Enter oder Doppelklick)'); }
        d.appendChild(t);
      }
      if (p.liste) {
        var ul = el('div', { class: 'lw-kasten-liste', role: 'list', 'data-liste': p.liste });
        if (!p.eintraege.length) { ul.setAttribute('data-leer', 'true'); ul.setAttribute('data-platzhalter', 'Noch keine Einträge'); }
        p.eintraege.forEach(function (e) {
          var li = el('div', { class: 'lw-kasten-eintrag', role: 'listitem' });
          li.appendChild(el('span', { class: 'lw-kasten-nr', 'data-nr': String(e.nr), 'aria-hidden': 'true' }));
          var inh = el('div', { class: 'lw-kasten-eintrag-inhalt' });
          if (e.titel) inh.appendChild(el('div', { class: 'lw-kasten-eintrag-titel', text: e.titel + (p.liste === 'felder' ? ': ' : '') }));
          var et = el('div', { class: 'lw-kasten-eintrag-text' }); htmlInto(et, e.text); inh.appendChild(et);
          li.appendChild(inh); ul.appendChild(li);
        });
        d.appendChild(ul);
      }
      if (p.loesung) {
        var l = el('div', { class: 'lw-kasten-loesung', 'data-lehr': 'true' }, [el('span', { class: 'lw-kasten-loesung-name', text: 'Lösung' })]);
        var lt = el('span', { class: 'lw-kasten-loesung-text' }); htmlInto(lt, p.loesung); l.appendChild(lt);
        d.appendChild(l);
      }
      var sonder = a.sonder && LW.kastenSonder && LW.kastenSonder[a.sonder];   // Sonderdarstellung (59-sonderbausteine.js), nur zusätzlich zum DOM oben
      if (sonder) { d.setAttribute('data-sonder', a.sonder); sonder(d, p, block); }
      d.setAttribute('role', 'group');
      d.setAttribute('aria-label', p.titel + (nurText(p.text) ? ': ' + nurText(p.text) : ''));
      return d;
    },
    text: function (block) { return K.klartext(block, { loesung: false }); }
  });

  /* ---------- Lösung nie in Lernenden-Ausgaben (Umhüllung der Fassungsfilter aus 07-dossier.js) ---------- */
  /* K1 (NEU-01): Blöcke in Stories UND in den Rahmen (eine Kopie trägt die Blöcke verketteter Rahmen zusätzlich als eigenes Feld) */
  function beiBloecken(doc, fn) {
    if (!doc || !doc.seiten) return;
    LW.dossier.jederBlockAlle(doc, fn);
    LW.dossier.jederBlock(doc, fn);
  }
  function ohneLoesung(doc) {
    var n = 0;
    beiBloecken(doc, function (b) { if (b && b.typ === 'kasten' && 'loesung' in b) { delete b.loesung; n += 1; } });
    return n;
  }
  function hatLoesung(doc) {
    var ja = false;
    beiBloecken(doc, function (b) { if (b && b.typ === 'kasten' && b.loesung) ja = true; });
    return ja;
  }
  var F = LW.fassung;
  if (F && F.filtere && F.fuerExport) {
    var filtere0 = F.filtere, export0 = F.fuerExport;
    F.filtere = function (doc, welche) {
      var k = filtere0.apply(this, arguments);
      if (welche === 'lern' && k !== doc) ohneLoesung(k);
      return k;
    };
    /* Eine Lösung ist Fassungsinhalt: Ohne diese Zeile hielte das Werkzeug ein Dokument, das nur Kasten-Lösungen enthält, für «ohne Fassung» und böte «Lernende» nicht an. */
    var hat0 = F.hat;
    F.hat = function (doc) { return hat0.apply(this, arguments) || hatLoesung(doc); };
    F.fuerExport = function (doc) {
      var k = export0.apply(this, arguments);
      if (F.wahl() !== 'lehr' && hatLoesung(k)) { if (k === doc) k = LW.kopieDokument(doc); ohneLoesung(k); }
      return k;
    };
  }

  /* ---------- Einfügen ---------- */
  function textRahmen(r) { return r && r.typ === 'text' && Array.isArray(r.bloecke); }
  function finde(doc, id) {
    var out = null;
    ((doc && doc.seiten) || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) { if (textRahmen(r)) r.bloecke.forEach(function (b, i) { if (b.id === id) out = { block: b, rahmen: r, seite: s, index: i }; }); }); });
    return out;
  }
  function sperre() { var g = LW.gesperrt(); return g || true; }
  function einfuegen(artId) {
    var g = LW.gesperrt();
    if (g) { ui.toast(g, 'hinweis'); return false; }
    if (!K.art(artId) && artId !== 'hinweis') { ui.toast('Diesen Baustein gibt es nicht.', 'hinweis'); return false; }
    return setzeEin(function () { return K.neu(artId); }, 'Baustein einfügen');
  }
  /* Setzt einen Block (aus erzeuge()) nach dem gewählten festen Block, sonst nach dem Block mit der Schreibmarke; ein Rückgängig-Schritt */
  function setzeEin(erzeuge, schritt, nachId) {
    var a = E.auswahl(), neuId = null, seitenId = a.seitenId || LW.zustand.seitenId;
    var fest = nachId || E.festGewaehlt();
    var ok = LW.aendern(schritt, function (doc) {
      if (fest) { var ff = finde(doc, fest); if (ff) { seitenId = ff.seite.id; a = { rahmenId: ff.rahmen.id, blockIds: [fest], seitenId: seitenId }; } }
      var seite = null, rahmen = null;
      doc.seiten.forEach(function (s) { if (s.id === seitenId) seite = s; });
      if (!seite) seite = doc.seiten[0];
      seite.rahmen.forEach(function (r) { if (textRahmen(r) && r.id === a.rahmenId) rahmen = r; });
      ['haupt', 'inhalt'].forEach(function (rolle) { if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r) && r.rolle === rolle) rahmen = r; }); });
      if (!rahmen) seite.rahmen.forEach(function (r) { if (!rahmen && textRahmen(r)) rahmen = r; });
      if (!rahmen) throw new Error('Auf dieser Seite gibt es keinen Textrahmen für den Baustein.');
      var pos = rahmen.bloecke.length;
      if (a.rahmenId === rahmen.id && a.blockIds && a.blockIds.length) {
        var letzter = a.blockIds[a.blockIds.length - 1];
        rahmen.bloecke.forEach(function (b, i) { if (b.id === letzter) pos = i + 1; });
      }
      var b = erzeuge();
      var nb = rahmen.bloecke.slice();   // Story-sicher: auf Kopie ändern, dann zuweisen
      nb.splice(pos, 0, b);
      var danach = nb[pos + 1];
      if (!danach || !LW.istTextblock(danach)) nb.splice(pos + 1, 0, LW.neuerBlock(LW.rahmenVorlage(rahmen)));   // Platz zum Weiterschreiben
      rahmen.bloecke = nb;
      neuId = b.id;
    });
    return neuId && ok ? neuId : false;
  }
  function artMenue() {
    var g = LW.gesperrt();
    if (g) { ui.toast(g, 'hinweis'); return false; }
    var x = 200, y = 120, f = document.activeElement;
    if (f && f.getBoundingClientRect && f !== document.body) { var r = f.getBoundingClientRect(); x = r.left + 20; y = r.top + 20; }
    ui.menu(x, y, K.arten().map(function (a) { return { text: a.name, aktion: function () { einfuegen(a.id); } }; }));
    return true;
  }
  LW.befehl('kasten.einfuegen', {
    titel: 'Baustein einfügen',
    aktiv: sperre,
    ausfuehren: function (artId) { return typeof artId === 'string' && artId ? einfuegen(artId) : artMenue(); }
  });

  /* ---------- Dialog ---------- */
  function reichFeld(html, beschriftung, hoch) {
    var f = el('div', { class: 'lw-kd-feld', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': beschriftung });
    if (hoch) f.style.minHeight = '5em';
    f.innerHTML = rein(html);
    f.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.stopPropagation(); if (!e.shiftKey || true) { e.preventDefault(); document.execCommand('insertLineBreak'); } }
      if (e.key === 'Escape') return;
    });
    f.addEventListener('paste', function (e) {
      e.preventDefault();
      var t = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
      document.execCommand('insertText', false, t.replace(/\r?\n/g, ' '));
    });
    f.holeHtml = function () { return rein(f.innerHTML); };
    return f;
  }
  function werkzeug(feld) {
    function kn(text, titel, cmd) {
      var b = el('button', { type: 'button', class: 'lw-knopf lw-knopf--klein', title: titel, 'aria-label': titel, text: text });
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { feld.focus(); document.execCommand(cmd); });
      return b;
    }
    return el('div', { class: 'lw-kd-werkzeug', role: 'group', 'aria-label': 'Textstil' }, [kn('F', 'Fett', 'bold'), kn('K', 'Kursiv', 'italic'), kn('U', 'Unterstrichen', 'underline')]);
  }
  /* Nach dem Schliessen ist der Kasten wieder als Ganzes gewählt (Enter öffnet ihn gleich wieder), der Fokus steht im Rahmen */
  function waehleWieder(id) {
    setTimeout(function () {
      var e = document.querySelector('#lw-seiten [data-block="' + id + '"]');
      if (!e || !e.parentNode || ui.dialogOffen()) return;
      var i = Array.prototype.indexOf.call(e.parentNode.childNodes, e), r = document.createRange();
      r.setStart(e.parentNode, i); r.setEnd(e.parentNode, i + 1);
      if (e.parentNode.focus) e.parentNode.focus({ preventScroll: true });
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    }, 60);
  }
  function dialog(blockId) {
    var g = LW.gesperrt();
    if (g) { ui.toast(g, 'hinweis'); return null; }
    var f = finde(LW.zustand.doc, blockId);
    if (!f || f.block.typ !== 'kasten') { ui.toast('Diesen Baustein gibt es nicht mehr.', 'hinweis'); return null; }
    if (!LW.kasten.art(f.block.art)) { ui.toast('Diese Art von Baustein kennt diese Version nicht. Sie bleibt unverändert; zum Ändern brauchst du die neuere Version.', 'hinweis'); return null; }
    var b = f.block, a = artOderErsatz(b.art), t = a.teile || {}, liste = t.liste || null;
    var fTitel = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '120', value: typeof b.titel === 'string' ? b.titel : '', placeholder: a.beschriftung, 'aria-label': 'Beschriftung', 'data-feld': 'titel' });
    var teile = [el('label', {}, [el('span', { text: 'Beschriftung (leer: «' + a.beschriftung + '»)' }), fTitel])];
    var fText = null, fLoes = null, zeilen = [];
    if (t.text !== false) {
      fText = reichFeld(b.text, 'Text'); fText.setAttribute('data-feld', 'text');
      teile.push(el('div', {}, [el('span', { class: 'lw-text-leise', text: 'Text' }), werkzeug(fText), fText]));
    }
    var box = null;
    function zeile(e) {
      var kopf = el('div', { class: 'lw-kd-eintrag-kopf' });
      var nr = el('span', { class: 'lw-kd-nr' });
      var ti = TITEL_LISTEN[liste] ? el('input', { class: 'lw-eingabe', type: 'text', maxlength: '120', value: e.titel || '', 'aria-label': 'Überschrift des Eintrags', 'data-feld': 'eintrag-titel' }) : null;
      var tx = reichFeld(e.text, 'Text des Eintrags'); tx.setAttribute('data-feld', 'eintrag-text');
      var r = el('div', { class: 'lw-kd-eintrag', 'data-eintrag': '1' }, [kopf, tx]);
      r.holeTitel = function () { return ti ? String(ti.value || '').replace(/\s+/g, ' ').trim() : ''; };
      r.holeText = function () { return tx.holeHtml(); };
      r.nummer = function () { var i = Array.prototype.indexOf.call(box.children, r) + 1; nr.textContent = 'Nr. ' + i; [hoch, runter, weg].forEach(function (k) { k.setAttribute('aria-label', k.getAttribute('data-was') + ' (Eintrag ' + i + ')'); }); };
      var hoch = ui.symbolknopf('hoch', 'Nach oben', function () { var v = r.previousElementSibling; if (v) { box.insertBefore(r, v); nummeriere(); hoch.focus(); } });
      var runter = ui.symbolknopf('runter', 'Nach unten', function () { var n = r.nextElementSibling; if (n) { box.insertBefore(n, r); nummeriere(); runter.focus(); } });
      var weg = ui.symbolknopf('papierkorb', 'Eintrag löschen', function () { var n = r.nextElementSibling || r.previousElementSibling; r.remove(); nummeriere(); if (n) n.querySelector('[contenteditable]').focus(); });
      hoch.setAttribute('data-was', 'Nach oben'); runter.setAttribute('data-was', 'Nach unten'); weg.setAttribute('data-was', 'Eintrag löschen');
      hoch.setAttribute('data-knopf', 'hoch'); runter.setAttribute('data-knopf', 'runter'); weg.setAttribute('data-knopf', 'weg');
      [nr, ti, hoch, runter, weg].forEach(function (x) { if (x) kopf.appendChild(x); });
      if (!ti) kopf.appendChild(el('span', { class: 'lw-kd-werkzeug' }, [werkzeug(tx)]));
      return r;
    }
    function nummeriere() { Array.prototype.forEach.call(box.children, function (r) { r.nummer(); }); }
    if (liste) {
      box = el('div', { class: 'lw-kd-eintraege', role: 'list', 'aria-label': 'Einträge' });
      (Array.isArray(b.eintraege) ? b.eintraege : []).forEach(function (e) { box.appendChild(zeile(e || {})); });
      nummeriere();
      var neuKnopf = ui.knopf('Eintrag hinzufügen', 'ghost', function () { var r = zeile({}); box.appendChild(r); nummeriere(); r.querySelector('[contenteditable]').focus(); }, 'plus');
      neuKnopf.setAttribute('data-knopf', 'eintrag-neu');
      teile.push(el('div', {}, [el('span', { class: 'lw-text-leise', text: 'Einträge' }), box, neuKnopf]));
    }
    if (t.loesung !== false) {
      fLoes = reichFeld(b.loesung, 'Lösung (nur für die Lehrperson)'); fLoes.setAttribute('data-feld', 'loesung');
      teile.push(el('div', {}, [el('span', { class: 'lw-text-leise', text: 'Lösung (nur in der Lehrfassung, nie bei den Lernenden)' }), werkzeug(fLoes), fLoes]));
    }
    var dlg = ui.dialog({ eingabe: true,
      titel: a.name + ' bearbeiten', breite: 560, klasse: 'lw-dialog--kasten', ohneEnter: true, beimSchliessen: function () { waehleWieder(blockId); },
      inhalt: el('div', { class: 'lw-kd' }, teile),
      knoepfe: [
        { text: 'Baustein löschen', art: 'ghost', id: 'loeschen', aktion: function () { var ok = LW.aendern('Baustein löschen', function (d) { entferne(d, blockId); }); if (ok) (ui.geloescht ? ui.geloescht('Baustein gelöscht.') : ui.toast('Baustein gelöscht.', 'ok')); return ok || true; } },
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
          var tt = String(fTitel.value || '').replace(/\s+/g, ' ').trim();
          var ntext = fText ? fText.holeHtml() : null, nloes = fLoes ? fLoes.holeHtml() : null;
          var ein = box ? Array.prototype.map.call(box.children, function (r) { return { titel: r.holeTitel(), text: r.holeText() }; }) : null;
          LW.aendern('Baustein ändern', function (d) {
            var h = finde(d, blockId); if (!h) throw new Error('Diesen Baustein gibt es nicht mehr.');
            var x = h.block;
            if (tt && tt !== a.beschriftung) x.titel = tt; else delete x.titel;
            if (ntext != null) x.text = ntext;
            if (ein) x.eintraege = ein.map(function (e) { var o = {}; o.titel = TITEL_LISTEN[liste] ? e.titel : ''; o.text = e.text; return o; }); else delete x.eintraege;
            if (nloes != null) { if (nurText(nloes)) x.loesung = nloes; else delete x.loesung; }
          });
          return true;
        } }
      ]
    });
    return dlg;
  }
  function entferne(doc, id) {
    var f = finde(doc, id); if (!f) return;
    var nb = f.rahmen.bloecke.filter(function (b) { return b.id !== id; });
    if (!nb.length) nb.push(LW.neuerBlock(LW.rahmenVorlage(f.rahmen)));
    f.rahmen.bloecke = nb;
  }
  /* ---------- Kopieren, Ausschneiden, Einfügen (eigene interne Zwischenablage) ----------
     Die Lösung geht nie in die System-Zwischenablage: dorthin nur der Klartext ohne Lösung. Einfügen holt den Block aus der internen Ablage. */
  var ablage = null, sysText = null;
  K.zwischenablage = function () { return ablage ? kopie(ablage) : null; };
  function gewaehlterKasten() { var id = E.festGewaehlt(); return istKasten(id) ? id : null; }
  function kopiere(id) {
    var g = LW.gesperrt();
    if (g) { ui.toast(g, 'hinweis'); return false; }
    var f = finde(LW.zustand.doc, id); if (!f || f.block.typ !== 'kasten') return false;
    ablage = kopie(f.block); delete ablage.id;
    sysText = K.klartext(f.block, { loesung: false });
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(sysText).then(null, function () {}); } catch (e) {}
    return true;
  }
  function neueKopie() { var b = kopie(ablage); b.id = LW.neueId('b'); return b; }
  function fuegeAusAblageEin() {
    var g = LW.gesperrt();
    if (g) { ui.toast(g, 'hinweis'); return false; }
    if (!ablage) { ui.toast('Es ist noch kein Baustein kopiert.', 'hinweis'); return false; }
    var neu = setzeEin(neueKopie, 'Baustein einfügen');
    if (neu) ui.toast('Baustein eingefügt', 'ok');
    return !!neu;
  }
  function kopierenBefehl(id) {
    id = typeof id === 'string' ? id : gewaehlterKasten();
    if (!id) { ui.toast('Wähle zuerst einen Baustein (ein Klick darauf).', 'hinweis'); return false; }
    if (!kopiere(id)) return false;
    ui.toast('Baustein kopiert', 'ok'); return true;
  }
  function ausschneidenBefehl(id) {
    id = typeof id === 'string' ? id : gewaehlterKasten();
    if (!id) { ui.toast('Wähle zuerst einen Baustein (ein Klick darauf).', 'hinweis'); return false; }
    if (!kopiere(id)) return false;
    var ok = LW.aendern('Baustein ausschneiden', function (d) { entferne(d, id); });
    if (ok) ui.toast('Baustein ausgeschnitten', 'ok');
    return !!ok;
  }
  LW.befehl('kasten.kopieren', { titel: 'Baustein kopieren', aktiv: sperre, ausfuehren: kopierenBefehl });
  LW.befehl('kasten.ausschneiden', { titel: 'Baustein ausschneiden', aktiv: sperre, ausfuehren: ausschneidenBefehl });
  LW.befehl('kasten.einfuegen-kopie', { titel: 'Kopierten Baustein einfügen', aktiv: function () { var g = LW.gesperrt(); return g || (ablage ? true : 'Es ist noch kein Baustein kopiert.'); }, ausfuehren: fuegeAusAblageEin });
  E.taste(function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return false;
    var k = String(e.key).toLowerCase();
    if (k !== 'c' && k !== 'x' && k !== 'v') return false;
    if (k === 'v') {
      if (!ablage || !gewaehlterKasten()) return false;     // sonst entscheidet das Einfüge-Ereignis unten
      e.preventDefault(); fuegeAusAblageEin(); return true;
    }
    var id = gewaehlterKasten(); if (!id) return false;
    e.preventDefault(); if (k === 'c') kopierenBefehl(id); else ausschneidenBefehl(id);
    return true;
  });
  /* Strg+C mit Auswahl über mehrere Blöcke: die Lösung der Lehrperson geht nie in die Zwischenablage (weder als Text noch als HTML) */
  document.addEventListener('copy', function (e) {
    var sel = window.getSelection && window.getSelection();
    if (!sel || sel.rangeCount < 1 || sel.isCollapsed || !e.clipboardData || e.defaultPrevented) return;
    var r = sel.getRangeAt(0), host = document.createElement('div');
    host.appendChild(r.cloneContents());
    var loes = host.querySelectorAll('.lw-kasten-loesung');
    if (!loes.length) return;
    Array.prototype.forEach.call(loes, function (n) { n.remove(); });
    var vis = document.createElement('div'); vis.style.cssText = 'position:fixed;left:-9999px;top:0;width:800px'; vis.innerHTML = host.innerHTML; document.body.appendChild(vis);
    var text = vis.innerText; vis.remove();
    e.clipboardData.setData('text/plain', text);
    e.clipboardData.setData('text/html', host.innerHTML);
    e.preventDefault();
  });
  /* Strg+V an der Schreibmarke: stammt der Text aus unserem Kopieren, kommt der ganze Baustein */
  document.addEventListener('paste', function (e) {
    if (!ablage || sysText == null || LW.gesperrt() || e.defaultPrevented) return;
    var t = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
    if (!t || t !== sysText || (e.clipboardData.getData('text/html') || '')) return;
    var r = e.target && e.target.closest ? e.target.closest('#lw-seiten') : null; if (!r) return;
    e.preventDefault(); e.stopPropagation(); fuegeAusAblageEin();
  }, true);

  LW.befehl('kasten.bearbeiten', {
    titel: 'Baustein bearbeiten',
    aktiv: sperre,
    ausfuehren: function (id) { id = typeof id === 'string' ? id : E.festGewaehlt(); if (!id) { ui.toast('Wähle zuerst einen Baustein (ein Klick darauf).', 'hinweis'); return false; } return !!dialog(id); }
  });

  /* ---------- Tastatur, Doppelklick, Rechtsklick ---------- */
  function istKasten(id) { var f = id && LW.zustand.doc ? finde(LW.zustand.doc, id) : null; return !!(f && f.block.typ === 'kasten'); }
  LW.an('block-doppelklick', function (d) { if (d && d.typ === 'kasten') dialog(d.blockId); });
  E.taste(function (e) {
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return false;
    var id = E.festGewaehlt();
    if (!istKasten(id)) return false;
    e.preventDefault(); dialog(id);
    return true;
  });
  E.kontext(function () {
    var id = E.festGewaehlt(); if (!istKasten(id)) return [];
    var g = LW.gesperrt();
    return ['trenner',
      { text: 'Baustein bearbeiten …', gesperrt: g || false, aktion: function () { dialog(id); } },
      { text: 'Baustein kopieren', kuerzel: '⌘C', gesperrt: g || false, aktion: function () { kopierenBefehl(id); } },
      { text: 'Baustein ausschneiden', kuerzel: '⌘X', gesperrt: g || false, aktion: function () { ausschneidenBefehl(id); } },
      { text: 'Kopierten Baustein einfügen', kuerzel: '⌘V', gesperrt: g || (ablage ? false : 'Es ist noch kein Baustein kopiert.'), aktion: function () { fuegeAusAblageEin(); } },
      { text: 'Baustein löschen', gesperrt: g || false, aktion: function () { if (LW.aendern('Baustein löschen', function (d) { entferne(d, id); })) (ui.geloescht ? ui.geloescht('Baustein gelöscht.') : ui.toast('Baustein gelöscht.', 'ok')); } }];
  });
})();
