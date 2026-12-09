/* == 82-autotext.js: AutoText. Kürzel -> Text (Textkürzel), mit Tab (oder F3) an der Schreibmarke einfügen. ==
   Herkunft: Basic Skills Studio, web/funktionen/autotext.js (Regeln: Kürzel ohne Leerraum, «MFG» und «mfg» sind dasselbe Kürzel, Kürzel wird nie von
   selbst ersetzt, nur auf Tab; Wort vor der Schreibmarke ohne öffnende Anführungszeichen und Klammern; nur am Wortende) und web/ui/autotext.js
   (Verwaltung, Tab als Auslöser), Davids eigener Code. Angepasst: Katalog als reiner Text (Absätze), nicht als Studio-Textobjekt; kein ES-Modul;
   Einfügen als ein Schritt über E.domBefehl; keine mitgelieferten Beispiele (im Studio-Code stehen keine).
   Ablage: LW.ablage.wert('autotext') = { format: 'lw-autotext', v: 1, eintraege: [{ kuerzel, name, text }] }, dauerhaft über alle Dokumente.
   Vergebene Schlüssel der Ablage: eigene-woerter, autokorrektur, vorlesen, autotext, sonderzeichen.
   Schnittstelle: LW.autotext.liste(), setze(kuerzel, name, text, altesKuerzel?), loesche(kuerzel), finde(kuerzel), pruefe(kuerzel, name, text, alt?),
   fuegeEin(eintrag, bereich?), bereit (Versprechen). Befehle: autotext.zeigen, autotext.einfuegen (mit Argument = Kürzel; ohne: Auswahlmenü).
   Auslöser: Kürzel tippen und Tab oder F3. In einer Tabellenzelle gehört Tab der Tabelle (nächste Zelle); dort gilt F3 oder der Befehl. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  var T = LW.autotext = {};
  var KEY = 'autotext', MAX_EINTRAEGE = 300, MAX_TEXT = 20000, MAX_KUERZEL = 30;
  var katalog = [], geladen = false, kette = Promise.resolve();

  function schluessel(k) { return String(k).normalize('NFC').toLowerCase(); }
  function sauber(l) {
    var out = [], gesehen = {};
    (Array.isArray(l) ? l : (l && Array.isArray(l.eintraege) ? l.eintraege : [])).forEach(function (e) {
      if (!e || typeof e.kuerzel !== 'string' || typeof e.text !== 'string' || !e.kuerzel || /\s/u.test(e.kuerzel) || gesehen[schluessel(e.kuerzel)]) return;
      gesehen[schluessel(e.kuerzel)] = true;
      out.push({ kuerzel: e.kuerzel, name: typeof e.name === 'string' && e.name.trim() ? e.name : e.kuerzel, text: e.text });
    });
    return out;
  }
  T.bereit = LW.ablage.wert(KEY).then(function (x) { katalog = sauber(x); geladen = true; LW.melde('autotext'); }, function (e) { geladen = true; console.error('LW AutoText', e); });
  T.liste = function () { return katalog.map(function (e) { return { kuerzel: e.kuerzel, name: e.name, text: e.text }; }); };
  T.finde = function (kuerzel) { var s = schluessel(kuerzel); return katalog.filter(function (e) { return schluessel(e.kuerzel) === s; })[0] || null; };
  /* -> null (in Ordnung) oder ein Satz, der sagt, was nicht geht */
  T.pruefe = function (kuerzel, name, text, alt) {
    kuerzel = String(kuerzel || '').trim();
    if (!kuerzel) return 'Das Kürzel fehlt.';
    if (/\s/u.test(kuerzel)) return 'Ein Kürzel darf keine Leerzeichen enthalten.';
    if (kuerzel.length > MAX_KUERZEL) return 'Das Kürzel ist zu lang (höchstens ' + MAX_KUERZEL + ' Zeichen).';
    if (!String(name || '').trim()) return 'Der Name fehlt.';
    if (!String(text || '').trim()) return 'Das Textkürzel hat keinen Text.';
    if (String(text).length > MAX_TEXT) return 'Der Text ist zu lang (höchstens ' + MAX_TEXT + ' Zeichen).';
    var schon = T.finde(kuerzel);
    if (schon && (!alt || schluessel(alt) !== schluessel(kuerzel))) return 'Dieses Kürzel gibt es schon.';
    if (!alt && katalog.length >= MAX_EINTRAEGE) return 'Es gibt schon ' + MAX_EINTRAEGE + ' Textkürzel. Lösche zuerst eines.';
    return null;
  };
  function schreibe(neu) {
    var vorher = katalog; katalog = neu; LW.melde('autotext');
    kette = kette.then(function () { return LW.ablage.wertSetzen(KEY, { format: 'lw-autotext', v: 1, eintraege: neu }); }).catch(function (e) {
      katalog = vorher; LW.melde('autotext');
      if (ui.fehler) ui.fehler('Die Textkürzel liessen sich nicht speichern', e); else ui.toast('Die Textkürzel liessen sich nicht speichern. Versuche es noch einmal.', 'fehler');
    });
    return kette;
  }
  /* alt = bisheriges Kürzel beim Ändern. -> Versprechen (true/false) */
  T.setze = function (kuerzel, name, text, alt) {
    var f = T.pruefe(kuerzel, name, text, alt);
    if (f) { ui.toast(f, 'hinweis'); return Promise.resolve(false); }
    var neu = { kuerzel: String(kuerzel).trim(), name: String(name).trim(), text: String(text).replace(/\r\n?/g, '\n') };
    var l = katalog.filter(function (e) { return !alt || schluessel(e.kuerzel) !== schluessel(alt); });
    var i = alt ? katalog.map(function (e) { return schluessel(e.kuerzel); }).indexOf(schluessel(alt)) : -1;
    if (i >= 0) l.splice(i, 0, neu); else l.push(neu);
    return schreibe(l).then(function () { return true; });
  };
  T.loesche = function (kuerzel) {
    var s = schluessel(kuerzel);
    return schreibe(katalog.filter(function (e) { return schluessel(e.kuerzel) !== s; })).then(function () { return true; });
  };

  /* ---------- Einfügen ---------- */
  /* Das Kürzel vor der Schreibmarke: { eintrag, knoten, von, bis } oder null. Nur bei leerer Auswahl, am Wortende, in einem Textknoten. */
  function kuerzelVorMarke(a) {
    var r = a && a.range;
    if (!r || !r.collapsed || r.startContainer.nodeType !== 3) return null;
    var k = r.startContainer, off = r.startOffset, v = k.nodeValue;
    if (/[\p{L}\p{N}\p{M}]/u.test(v.charAt(off))) return null;
    var vor = v.slice(0, off), m = /\S+$/.exec(vor);
    if (!m) return null;
    var wort = m[0], von = off - wort.length, lead = /^[«‹"'([{]+/u.exec(wort);
    if (lead) { wort = wort.slice(lead[0].length); von += lead[0].length; }
    if (!wort) return null;
    var e = T.finde(wort);
    return e ? { eintrag: e, knoten: k, von: von, bis: off } : null;
  }
  /* Fügt den Text des Kürzels an der Schreibmarke ein (eine Markierung oder ein Bereich { knoten, von, bis } wird ersetzt). Ein Rückgängig-Schritt. */
  T.fuegeEin = function (eintrag, bereich) {
    var g = LW.gesperrt(); if (g) { ui.toast(g, 'hinweis'); return false; }
    if (!eintrag) return false;
    E.syncAusDom();
    var sel = window.getSelection();
    if (bereich) {
      var r = document.createRange(); r.setStart(bereich.knoten, bereich.von); r.setEnd(bereich.knoten, bereich.bis);
      sel.removeAllRanges(); sel.addRange(r);
    }
    var teile = String(eintrag.text).split('\n');
    return E.domBefehl('AutoText «' + eintrag.name + '» einfügen', function (a) {
      var inZelle = !!a.inTabelle;
      var p0 = a.range && a.range.startContainer, wurzel = p0 && (p0.nodeType === 1 ? p0 : p0.parentNode).closest('p[data-block], td, th');
      if (teile.length === 1) document.execCommand('insertText', false, teile[0]);
      else if (inZelle) document.execCommand('insertHTML', false, teile.map(LW.esc).join('<br>'));
      else {
        var p = a.range && a.range.startContainer, pe = p && (p.nodeType === 1 ? p : p.parentNode).closest('p[data-block]');
        var vorl = (pe && pe.getAttribute('data-vorlage')) || 'standard';
        document.execCommand('insertHTML', false, teile.map(function (h) { return '<p class="lw-b" data-vorlage="' + LW.esc(vorl) + '">' + (h ? LW.esc(h) : '<br>') + '</p>'; }).join(''));
      }
      /* Der Browser macht das Leerzeichen vor dem eingefügten Text gern zu einem geschützten; das hier zurück in ein normales setzen. */
      var gesamt = document.getElementById('lw-seiten'); if (wurzel && gesamt && teile[0]) { var w = document.createTreeWalker(gesamt, NodeFilter.SHOW_TEXT), n, vor = null; while ((n = w.nextNode())) { var x = n.nodeValue.indexOf('\u00a0' + teile[0]); if (x >= 0) { n.nodeValue = n.nodeValue.slice(0, x) + ' ' + n.nodeValue.slice(x + 1); break; } if (vor && n.nodeValue.indexOf(teile[0]) === 0 && /\u00a0$/.test(vor.nodeValue)) { vor.nodeValue = vor.nodeValue.slice(0, -1) + ' '; break; } vor = n; } }
    });
  };

  /* Tab oder F3 nach einem Kürzel (nur im Text; in Tabellenzellen hat die Tabelle Tab schon). */
  E.taste(function (ev, a) {
    var tab = ev.key === 'Tab' && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !ev.altKey, f3 = ev.key === 'F3' && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !ev.altKey;
    if (!tab && !f3) return false;
    if (LW.gesperrt() || ev.isComposing) return false;
    var k = kuerzelVorMarke(a);
    if (!k) { if (f3) { ev.preventDefault(); ui.toast('Vor der Schreibmarke steht kein Textkürzel.', 'hinweis'); return true; } return false; }
    ev.preventDefault();
    T.fuegeEin(k.eintrag, k);
    return true;
  });

  LW.befehl('autotext.einfuegen', {
    titel: 'AutoText einfügen', kuerzel: 'F3',
    aktiv: function () { return LW.gesperrt() || (LW.zustand.ansicht === 'editor' ? true : 'Öffne zuerst ein Dokument.'); },
    ausfuehren: function (arg) {
      E.syncAusDom();
      var a = E.auswahl();
      if (!a.rahmenId) { ui.toast('Setze zuerst die Schreibmarke in einen Text.', 'hinweis'); return false; }
      if (typeof arg === 'string') {
        var e = T.finde(arg); if (!e) { ui.toast('Dieses Kürzel gibt es nicht.', 'hinweis'); return false; }
        return T.fuegeEin(e, kuerzelVorMarke(a) && kuerzelVorMarke(a).eintrag === e ? kuerzelVorMarke(a) : null);
      }
      var k = kuerzelVorMarke(a);
      if (k) return T.fuegeEin(k.eintrag, k);
      if (!katalog.length) { ui.toast('Es gibt noch kein Textkürzel. Lege welche an unter «AutoText verwalten».', 'hinweis'); return false; }
      var merk = E.merkeAuswahl();
      var r = a.range && a.range.getBoundingClientRect(), x = r && r.left ? r.left : 400, y = r && r.bottom ? r.bottom + 4 : 300;
      ui.menu(x, y, katalog.map(function (e) {
        return { text: e.kuerzel + ' · ' + e.name, aktion: function () { if (merk) E.setzeAuswahl(merk); T.fuegeEin(e); } };
      }));
      return true;
    }
  });

  /* ---------- Verwaltung ---------- */
  LW.befehl('autotext.zeigen', {
    titel: 'AutoText verwalten', auchGeschuetzt: true,
    aktiv: function () { return LW.zustand.modus === 'lernende' ? 'Nur im Modus «Bearbeiten» möglich.' : true; },
    ausfuehren: function () {
      var auswahlText = '';
      try { auswahlText = E.auswahl().text || ''; } catch (e) { auswahlText = ''; }
      var halter = el('div', { class: 'lw-feldgruppe', 'data-autotext': 'liste' });
      var iK = el('input', { class: 'lw-eingabe lw-eingabe--klein', type: 'text', 'aria-label': 'Kürzel', placeholder: 'Kürzel, zum Beispiel mfg', 'data-autotext': 'kuerzel', maxlength: String(MAX_KUERZEL) });
      var iN = el('input', { class: 'lw-eingabe lw-eingabe--klein', type: 'text', 'aria-label': 'Name des Textkürzels', placeholder: 'Name', 'data-autotext': 'name', maxlength: '80' });
      var iT = el('textarea', { class: 'lw-eingabe', rows: '5', 'aria-label': 'Text des Textkürzels', placeholder: 'Text. Eine neue Zeile ist ein neuer Absatz.', 'data-autotext': 'text' });
      var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', 'data-autotext': 'fehler' });
      var alt = null;
      if (auswahlText.trim()) iT.value = auswahlText;
      var speichern = ui.knopf('Speichern', 'klein', function () {
        var f = T.pruefe(iK.value, iN.value, iT.value, alt);
        fehler.textContent = f || '';
        iK.setAttribute('aria-invalid', f && /Kürzel/.test(f) ? 'true' : 'false');
        if (f) return;
        var name = iN.value.trim();
        T.setze(iK.value, iN.value, iT.value, alt).then(function (ok) {
          if (!ok) return;
          alt = null; iK.value = ''; iN.value = ''; iT.value = ''; speichern.textContent = 'Speichern';
          ui.toast('Textkürzel «' + name + '» gespeichert.', 'ok'); zeichne(); iK.focus();
        });
      });
      speichern.setAttribute('data-autotext', 'speichern');
      function zeichne() {
        halter.textContent = '';
        var l = T.liste();
        if (!l.length) halter.appendChild(ui.leer ? ui.leer({ klein: true, titel: 'Noch keine Textkürzel', text: 'Lege unten das erste an.' }) : el('p', { class: 'lw-text-leise', text: 'Noch keine Textkürzel. Lege unten das erste an.' }));
        l.forEach(function (e) {
          halter.appendChild(el('div', { class: 'lw-such-zeile', 'data-autotext': 'eintrag', 'data-kuerzel': e.kuerzel }, [
            el('strong', { text: e.kuerzel }), el('span', { text: e.name }),
            el('span', { class: 'lw-text-leise', text: e.text.replace(/\n/g, ' ¶ ').slice(0, 60) + (e.text.length > 60 ? ' …' : '') }),
            ui.knopf('Ändern', 'klein', function () { alt = e.kuerzel; iK.value = e.kuerzel; iN.value = e.name; iT.value = e.text; speichern.textContent = 'Änderung speichern'; fehler.textContent = ''; iK.focus(); }),
            ui.knopf('Löschen', 'klein', function () {
              ui.frage('Textkürzel löschen', 'Das Textkürzel «' + e.name + '» (' + e.kuerzel + ') wird gelöscht. Text im Dokument bleibt unberührt.', 'Löschen', 'sperre').then(function (ja) {
                if (ja) T.loesche(e.kuerzel).then(zeichne);
              });
            })
          ]));
        });
      }
      [iK, iN].forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); speichern.click(); } }); });
      T.bereit.then(zeichne);
      ui.dialog({ titel: 'AutoText', breite: 640,
        inhalt: el('div', { class: 'lw-feldgruppe' }, [
          el('p', { class: 'lw-text-leise', text: 'Tippe ein Kürzel und drücke Tab (oder F3): Der Text ersetzt das Kürzel. Gross- und Kleinschreibung spielt beim Kürzel keine Rolle. Die Textkürzel gehören dir und gelten in allen Dokumenten.' }),
          halter, el('h3', { text: 'Textkürzel anlegen oder ändern' }), iK, iN, iT, fehler, speichern]),
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
      return true;
    }
  });
})();
