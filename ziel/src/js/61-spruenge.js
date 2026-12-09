/* == 61-spruenge.js: Links und Sprungknöpfe (P15): Link/Sprung an einem Objekt, Sprungknöpfe, Liste aller Links und Sprünge. Besitzer: Paket A ==
   Im Kern fertig: Feld `link` am Rahmen, data-link, Klick folgt (im Bearbeiten mit ⌘/Ctrl+Klick), LW.objekte.folgeLink, LW.objekte.SPRUENGE.
   Links im Fliesstext macht link.einfuegen (55-verweise.js); es wird hier nur im Menü angeboten.
   Linkziele: 'https://…' | 'http://…' | 'mailto:…' | '#blockId' | '@seitenId' | 'naechste' | 'vorherige' | 'erste' | 'letzte'. */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, O = LW.objekte, el = LW.ui.el, ui = LW.ui;
  var S = LW.spruenge = {};
  var NACHBAR = ['naechste', 'vorherige', 'erste', 'letzte'];
  var STANDARDKNOEPFE = [['naechste', 'Weiter', false], ['vorherige', 'Zurück', true], ['erste', 'Zum Anfang', true], ['letzte', 'Zum Schluss', false]];

  /* ---------- Hilfen ---------- */
  function ortWort(doc) { return doc && doc.art === 'praesentation' ? 'Folie' : 'Seite'; }
  function kurz(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  /* Titeltext einer Folie/Seite: erster Text im Titelrahmen, sonst im ersten Textrahmen mit Text */
  S.seiteTitel = function (s) {
    var rs = (s.rahmen || []).filter(function (r) { return r.typ === 'text' && Array.isArray(r.bloecke); });
    function ersterText(r) { var t = ''; r.bloecke.forEach(function (b) { if (!t && b.typ === 'absatz') t = LW.textAus(b.html).trim(); }); return t; }
    var t = '';
    rs.filter(function (r) { return r.rolle === 'titel'; }).concat(rs).forEach(function (r) { if (!t) t = ersterText(r); });
    return kurz(t, 60);
  };
  function folienListe(doc) { return doc.seiten.map(function (s, i) { var t = S.seiteTitel(s); return { id: s.id, nr: i + 1, text: ortWort(doc) + ' ' + (i + 1) + (t ? ': ' + t : ' (ohne Titel)') }; }); }
  function nachbarName(doc, art) { return (LW.objekte.SPRUENGE[art] || '').replace('Folie', ortWort(doc)); }
  function istWeb(l) { return /^https?:\/\//i.test(l); }
  /* Beschreibt ein Linkziel in Worten. -> { text, fehlt, art } */
  S.beschreibe = function (link, doc) {
    doc = doc || LW.zustand.doc; link = String(link || '');
    if (!link) return { text: 'kein Link', fehlt: false, art: 'keiner' };
    if (NACHBAR.indexOf(link) >= 0) return { text: nachbarName(doc, link), fehlt: false, art: link };
    if (link.charAt(0) === '@') {
      var si = -1; doc.seiten.forEach(function (s, i) { if (s.id === link.slice(1)) si = i; });
      return si < 0 ? { text: ortWort(doc) + ' fehlt (gelöscht)', fehlt: true, art: 'folie' } : { text: folienListe(doc)[si].text, fehlt: false, art: 'folie' };
    }
    if (link.charAt(0) === '#') {
      var id = link.slice(1), ix = LW.dossier.index(doc), z = ix.ziel[id];
      if (!ix.seiteVon[id]) return { text: 'Überschrift fehlt (gelöscht)', fehlt: true, art: 'ueberschrift' };
      return { text: (z ? (z.art === 'abbildung' ? 'Abbildung ' + z.nr : '«' + kurz(z.text, 50) + '»') : 'Textstelle') + ' (Seite ' + ix.seiteVon[id] + ')', fehlt: false, art: 'ueberschrift' };
    }
    if (/^mailto:/i.test(link)) return { text: 'E-Mail an ' + link.slice(7), fehlt: false, art: 'mail' };
    if (istWeb(link)) return { text: link, fehlt: false, art: 'web' };
    return { text: 'Unbekanntes Ziel: ' + kurz(link, 40), fehlt: false, art: 'unbekannt' };
  };
  /* Webadresse prüfen: nur http und https; ohne Angabe wird https:// ergänzt. -> Adresse | null */
  S.webAdresse = function (t) {
    t = String(t || '').trim(); if (!t || /\s/.test(t)) return null;
    if (!/^[a-z][a-z0-9+.\-]*:/i.test(t)) t = 'https://' + t;
    else if (!/^https?:\/\//i.test(t)) return null;
    try { var u = new URL(t); if (!/^https?:$/.test(u.protocol)) return null; if (!/^([^.\s]+\.)+[^.\s]+$|^localhost$/.test(u.hostname)) return null; } catch (e) { return null; }
    return t;
  };
  S.mailAdresse = function (t) {
    t = String(t || '').trim().replace(/^mailto:/i, '');
    return /^[^\s@<>,;:]+@[^\s@<>,;:]+\.[^\s@<>,;:]+$/.test(t) ? 'mailto:' + t : null;
  };
  function name(r) {
    var def = LW.rahmentypen[r.typ], n = r.typ === 'text' ? 'Textrahmen' : (def && def.name) || 'Objekt', t = '';
    if (r.typ === 'text') (r.bloecke || []).forEach(function (b) { if (!t && b.typ === 'absatz') t = LW.textAus(b.html).trim(); });
    else if (def && def.text) { try { t = def.text(r) || ''; } catch (e) { t = ''; } }
    return n + (t ? ' «' + kurz(t, 30) + '»' : '');
  }
  function pruefeBearbeiten() { var g = O.grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; } return true; }
  /* Enter in einem Auswahlfeld löst den Hauptknopf aus (der Dialog des Kerns tut das nur bei Eingabefeldern) */
  function enterAufAuswahl(dlg) {
    Array.prototype.forEach.call(dlg.el.querySelectorAll('select'), function (sel) {
      sel.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { var h = dlg.fuss.querySelector('.lw-knopf--haupt'); if (h) { e.preventDefault(); h.click(); } } });
    });
  }
  function option(wert, text) { return el('option', { value: wert, text: text }); }

  /* ---------- Link an einem Objekt: Dialog ---------- */
  function linkDialog(arg) {
    if (!pruefeBearbeiten()) return false;
    if (E.syncAusDom) E.syncAusDom();
    var doc = LW.zustand.doc, ids = arg && arg.rahmenId ? [arg.rahmenId] : typeof arg === 'string' ? [arg] : O.gewaehlt();
    var liste = ids.map(function (id) { var f = O.finde(id); return f && f.rahmen; }).filter(Boolean);
    if (!liste.length) { ui.toast('Wähle zuerst ein Objekt: Klicke es an (bei einem Textrahmen: Esc drücken). Für ein Wort im Text nimm «Link im Text».', 'hinweis'); return false; }
    ids = liste.map(function (r) { return r.id; });
    var aktuell = liste[0].link || '', gleich = liste.every(function (r) { return (r.link || '') === aktuell; });
    var info = aktuell ? S.beschreibe(aktuell, doc) : null, wort = ortWort(doc);
    var art = el('select', { class: 'lw-auswahl', 'aria-label': 'Art des Links', data: { feld: 'art' } });
    [['web', 'Webadresse'], ['mail', 'E-Mail-Adresse'], ['folie', 'Zu einer ' + wort], ['naechste', nachbarName(doc, 'naechste')], ['vorherige', nachbarName(doc, 'vorherige')],
     ['erste', nachbarName(doc, 'erste')], ['letzte', nachbarName(doc, 'letzte')]].forEach(function (a) { art.appendChild(option(a[0], a[1])); });
    LW.dossier.index(doc, true);
    var ueber = LW.dossier.ziele(doc);
    if (ueber.length) art.appendChild(option('ueberschrift', 'Zu einer Überschrift'));
    art.appendChild(option('keiner', 'Kein Link (entfernen)'));
    var web = el('input', { class: 'lw-eingabe', type: 'text', placeholder: 'https://…', 'aria-label': 'Webadresse', data: { feld: 'web' } });
    var mail = el('input', { class: 'lw-eingabe', type: 'text', placeholder: 'name@beispiel.ch', 'aria-label': 'E-Mail-Adresse', data: { feld: 'mail' } });
    var folie = el('select', { class: 'lw-auswahl', 'aria-label': 'Ziel ' + wort, data: { feld: 'folie' } });
    folie.appendChild(option('', '– Ziel wählen –'));
    folienListe(doc).forEach(function (f) { folie.appendChild(option(f.id, f.text)); });
    var kopf = el('select', { class: 'lw-auswahl', 'aria-label': 'Ziel Überschrift', data: { feld: 'ueberschrift' } });
    kopf.appendChild(option('', '– Ziel wählen –'));
    ueber.forEach(function (z) { kopf.appendChild(option(z.blockId, (z.art === 'abbildung' ? 'Abbildung ' + z.nr + ': ' : '') + kurz(z.text, 60) + ' (Seite ' + z.seite + ')')); });
    var zeile = {
      web: el('label', { class: 'lw-feld' }, [el('span', { text: 'Webadresse (http oder https)' }), web]),
      mail: el('label', { class: 'lw-feld' }, [el('span', { text: 'E-Mail-Adresse' }), mail]),
      folie: el('label', { class: 'lw-feld' }, [el('span', { text: wort + ', zu der gesprungen wird' }), folie]),
      ueberschrift: el('label', { class: 'lw-feld' }, [el('span', { text: 'Überschrift, zu der gesprungen wird' }), kopf])
    };
    var meld = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: true });
    var fehlt = info && info.fehlt ? el('p', { class: 'lw-fehlertext', role: 'status', data: { feld: 'ziel-fehlt' }, text: 'Das bisherige Ziel gibt es nicht mehr (' + info.text + '). Wähle unten ein neues Ziel oder entferne den Link.' }) : null;
    // Vorbelegung aus dem bisherigen Link
    var start = 'web';
    if (aktuell) {
      if (info.art === 'web') { start = 'web'; web.value = aktuell; }
      else if (info.art === 'mail') { start = 'mail'; mail.value = aktuell.slice(7); }
      else if (info.art === 'folie') { start = 'folie'; folie.value = aktuell.slice(1); }
      else if (info.art === 'ueberschrift') { start = ueber.length ? 'ueberschrift' : 'web'; kopf.value = aktuell.slice(1); }
      else if (NACHBAR.indexOf(aktuell) >= 0) start = aktuell;
    }
    art.value = start;
    function zeige() {
      Object.keys(zeile).forEach(function (k) { zeile[k].hidden = art.value !== k; });
      meld.hidden = true;
    }
    art.addEventListener('change', zeige); zeige();
    var inhalt = el('div', { class: 'lw-feldgruppe lw-sp' }, [
      el('p', { class: 'lw-text-leise', data: { feld: 'aktuell' }, text: liste.length > 1 ? 'Die Wahl gilt für alle ' + liste.length + ' gewählten Objekte.' + (gleich ? '' : ' Sie haben im Moment verschiedene Links.') : 'Objekt: ' + name(liste[0]) + '.' }),
      el('p', { data: { feld: 'aktueller-link' }, text: 'Aktueller Link: ' + (gleich ? (aktuell ? info.text : 'keiner') : 'verschieden') }),
      fehlt,
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Wohin soll der Klick führen?' }), art]),
      zeile.web, zeile.mail, zeile.folie, zeile.ueberschrift,
      el('p', { class: 'lw-text-leise', text: 'Im Modus «Bearbeiten» folgt der Link nur mit gedrückter ⌘- oder Ctrl-Taste. Lernende und das Vorführen folgen ihm mit einem Klick.' }),
      meld
    ]);
    var dl = ui.dialog({ eingabe: true, titel: 'Link oder Sprung', inhalt: inhalt, breite: 520, klasse: 'lw-dialog--sprung', knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', id: 'uebernehmen', aktion: function () {
        function nein(t, f) { meld.textContent = t; meld.hidden = false; if (f) { f.setAttribute('aria-invalid', 'true'); f.focus(); } return false; }
        [web, mail, folie, kopf].forEach(function (f) { f.removeAttribute('aria-invalid'); });
        var neu = null, k = art.value;
        if (k === 'web') {
          neu = S.webAdresse(web.value);
          if (!neu) return nein(/^\s*(mailto|javascript|ftp|file|data):/i.test(web.value) ? 'Erlaubt sind nur Adressen mit http oder https. Für E-Mail wähle «E-Mail-Adresse».' : 'Das ist keine gültige Webadresse. Beispiel: https://www.beispiel.ch', web);
        } else if (k === 'mail') {
          neu = S.mailAdresse(mail.value);
          if (!neu) return nein('Das ist keine gültige E-Mail-Adresse. Beispiel: name@beispiel.ch', mail);
        } else if (k === 'folie') {
          if (!folie.value) return nein('Wähle die ' + wort + ', zu der gesprungen werden soll.', folie);
          neu = '@' + folie.value;
        } else if (k === 'ueberschrift') {
          if (!kopf.value) return nein('Wähle die Überschrift, zu der gesprungen werden soll.', kopf);
          neu = '#' + kopf.value;
        } else if (NACHBAR.indexOf(k) >= 0) neu = k;
        return !!S.setzeLink(ids, neu);
      } }
    ] });
    enterAufAuswahl(dl);
    return true;
  }
  /* link = null/'' entfernt den Link. -> true | false */
  S.setzeLink = function (ids, link) {
    ids = ids || O.gewaehlt();
    var ok = O.aendere(link ? 'Link setzen' : 'Link entfernen', function (liste) {
      liste.forEach(function (r) { if (link) r.link = link; else delete r.link; });
    }, ids);
    if (ok) ui.toast(link ? 'Link gesetzt: ' + S.beschreibe(link).text + '.' : 'Link entfernt.', 'ok');
    else ui.toast(link ? 'Der Link war schon so gesetzt.' : 'Dieses Objekt hatte keinen Link.', 'hinweis');
    return ok;
  };

  /* ---------- Sprungknöpfe ---------- */
  S.knopfRahmen = function (doc, seite, link, text, links) {
    var fmt = doc.format, b = Math.max(28, Math.min(70, Math.round(String(text).length * 3.4 + 14))), h = 11, x = links ? 8 : fmt.b - b - 8, y = fmt.h - h - 8, n = 0;
    function belegt() { return (seite.rahmen || []).some(function (r) { return r.link && r.x < x + b && r.x + r.b > x && r.y < y + h && r.y + r.h > y; }); }
    while (belegt() && n < 8) { y -= h + 3; n += 1; }
    var r;
    if (LW.rahmentypen.form) {
      r = { id: LW.neueId('r'), typ: 'form', platzhalter: null, rolle: 'frei', bloecke: [], x: x, y: y, b: b, h: h, form: 'rund-rechteck', fuellung: '@akzent', linie: null, linienbreite: 0,
        text: text, textfarbe: hellOderDunkel(LW.farbe(LW.zustand.doc, '@akzent', '#9A4A22')), textgroesse: 14, fett: true };
    } else {
      var bl = LW.neuerBlock('standard', '<b>' + LW.esc(text) + '</b>'); bl.ausrichtung = 'mitte';
      r = LW.neuerRahmen(x, y, b, h, [bl]);
    }
    r.link = link; r.alt = 'Knopf «' + text + '»';
    return r;
  };
  /* link: 'naechste' | … | '@seitenId'; text: Beschriftung. -> Rahmen-ID | false */
  S.sprungknopf = function (link, text, links) {
    if (!pruefeBearbeiten()) return false;
    text = String(text || '').replace(/\s+/g, ' ').trim();
    if (!text) { ui.toast('Der Knopf braucht eine Beschriftung.', 'hinweis'); return false; }
    var doc = LW.zustand.doc, seite = LW.seite(LW.zustand.seitenId) || doc.seiten[0];
    if (links == null) { var std = STANDARDKNOEPFE.filter(function (k) { return k[0] === link; })[0]; links = std ? std[2] : false; }
    var r = S.knopfRahmen(doc, seite, link, text, links);
    var id = O.einfuegen(r, { titel: 'Sprungknopf einfügen', seitenId: seite.id });
    if (id) ui.toast('Sprungknopf «' + text + '» eingefügt (unten ' + (links ? 'links' : 'rechts') + '). Im Modus «Lernende» führt der Klick zum Ziel.' + (LW.rahmentypen.form ? '' : ' Er ist hier ein freier Textrahmen mit Link.'), 'ok');
    return id;
  };
  /* Weiss oder dunkel, je nachdem, was auf der Füllfarbe besser lesbar ist (WCAG-Kontrast) */
  function hellOderDunkel(hex) {
    function lum(h) { var k = [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; }
    var l = lum(hex); return (1.05) / (l + 0.05) >= (l + 0.05) / (lum('#2C100E') + 0.05) ? '#FFFFFF' : '#2C100E';
  }
  function sprungknopfDialog(arg) {
    if (!pruefeBearbeiten()) return false;
    if (arg && typeof arg === 'object' && arg.ziel) return !!S.sprungknopf(arg.ziel, arg.text || (STANDARDKNOEPFE.filter(function (k) { return k[0] === arg.ziel; })[0] || [0, 'Weiter'])[1], arg.links);
    var doc = LW.zustand.doc, wort = ortWort(doc);
    var wahl = el('select', { class: 'lw-auswahl', 'aria-label': 'Art des Knopfes', data: { feld: 'art' } });
    STANDARDKNOEPFE.forEach(function (k) { wahl.appendChild(option(k[0], k[1] + ' (' + nachbarName(doc, k[0]) + ')')); });
    wahl.appendChild(option('folie', 'Zu ' + wort + ' …'));
    var folie = el('select', { class: 'lw-auswahl', 'aria-label': 'Ziel ' + wort, data: { feld: 'folie' } });
    folie.appendChild(option('', '– Ziel wählen –'));
    folienListe(doc).forEach(function (f) { folie.appendChild(option(f.id, f.text)); });
    var zFolie = el('label', { class: 'lw-feld', hidden: true }, [el('span', { text: wort + ', zu der gesprungen wird' }), folie]);
    var text = el('input', { class: 'lw-eingabe', type: 'text', maxlength: '40', 'aria-label': 'Beschriftung', value: 'Weiter', data: { feld: 'text' } });
    var meld = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: true });
    var vonHand = false;
    function vorschlag() { return (STANDARDKNOEPFE.filter(function (k) { return k[0] === wahl.value; })[0] || [0, ''])[1] || (folie.value ? 'Zu ' + wort + ' ' + (folienListe(doc).filter(function (f) { return f.id === folie.value; })[0] || { nr: '' }).nr : 'Zu ' + wort + ' …'); }
    function zeige() { zFolie.hidden = wahl.value !== 'folie'; if (!vonHand) text.value = vorschlag(); meld.hidden = true; }
    text.addEventListener('input', function () { vonHand = true; });
    wahl.addEventListener('change', zeige); folie.addEventListener('change', function () { meld.hidden = true; if (!vonHand) text.value = vorschlag(); });
    var inhalt = el('div', { class: 'lw-feldgruppe lw-sp' }, [
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Welcher Knopf?' }), wahl]), zFolie,
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Beschriftung' }), text]),
      el('p', { class: 'lw-text-leise', text: 'Der Knopf kommt unten auf die aktuelle ' + wort + ': «Zurück» und «Zum Anfang» links, die anderen rechts. Du kannst ihn danach verschieben.' }),
      meld
    ]);
    var ds = ui.dialog({ eingabe: true, titel: 'Sprungknopf einfügen', inhalt: inhalt, breite: 480, klasse: 'lw-dialog--sprung', knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Einfügen', art: 'haupt', id: 'einfuegen', aktion: function () {
        var link = wahl.value;
        if (link === 'folie') {
          if (!folie.value) { meld.textContent = 'Wähle die ' + wort + ', zu der gesprungen werden soll.'; meld.hidden = false; folie.focus(); return false; }
          link = '@' + folie.value;
        }
        if (!text.value.trim()) { meld.textContent = 'Der Knopf braucht eine Beschriftung.'; meld.hidden = false; text.focus(); return false; }
        return !!S.sprungknopf(link, text.value, link.charAt(0) === '@' ? false : null);
      } }
    ] });
    enterAufAuswahl(ds);
    return true;
  }

  /* ---------- Alle Links und Sprünge ---------- */
  function htmlLinks(wert, out) {
    if (!wert || typeof wert !== 'object') return;
    Object.keys(wert).forEach(function (k) {
      var v = wert[k];
      if (k === 'html' && typeof v === 'string' && v.indexOf('<a') >= 0) {
        var t = document.createElement('template'); t.innerHTML = v;
        Array.prototype.forEach.call(t.content.querySelectorAll('a[href]'), function (a) { out.push({ href: a.getAttribute('href'), text: (a.textContent || '').trim() }); });
      } else if (typeof v === 'object') htmlLinks(v, out);
    });
  }
  /* -> [{ art: 'objekt'|'text', seiteId, nr, wo, was, link, blockId?, rahmenId? }] */
  S.alle = function (doc) {
    doc = doc || LW.zustand.doc; var out = [];
    doc.seiten.forEach(function (s, i) {
      (s.rahmen || []).forEach(function (r) {
        if (r.link) out.push({ art: 'objekt', seiteId: s.id, nr: i + 1, was: name(r), link: r.link, rahmenId: r.id });
        (r.bloecke || []).forEach(function (b) {
          var l = []; htmlLinks(b, l);
          l.forEach(function (a) { out.push({ art: 'text', seiteId: s.id, nr: i + 1, was: 'Text «' + kurz(a.text, 30) + '»', link: a.href, blockId: b.id }); });
        });
      });
    });
    return out;
  };
  function zeigeDialog() {
    var doc = LW.zustand.doc;
    if (!doc) { ui.toast('Öffne zuerst ein Dokument.', 'hinweis'); return false; }
    if (E.syncAusDom) E.syncAusDom();
    LW.dossier.index(doc, true);
    var wort = ortWort(doc), merk = E.merkeAuswahl ? E.merkeAuswahl() : null, imText = !!(E.auswahl().rahmenId), kannBearbeiten = O.grund() === true, dlg;
    function knopf(id, text, aktion, grund) {
      var b = el('button', { type: 'button', class: 'lw-knopf', data: { aktion: id }, text: text });
      if (grund) { b.setAttribute('aria-disabled', 'true'); b.title = grund; }
      b.addEventListener('click', function () { if (grund) { ui.toast(grund, 'hinweis'); return; } dlg.schliessen(); aktion(); });
      return b;
    }
    var sperre = kannBearbeiten ? null : O.grund();
    var hatWahl = O.gewaehlt().length > 0;
    var oben = el('div', { class: 'lw-sp-knoepfe' }, [
      knopf('objekt-link', 'Link für das gewählte Objekt …', function () { LW.fuehreAus('objekt.link'); }, sperre || (hatWahl ? null : 'Wähle zuerst ein Objekt: Klicke es an, dann öffne dieses Menü wieder.')),
      knopf('sprungknopf', 'Sprungknopf einfügen …', function () { LW.fuehreAus('sprungknopf.einfuegen'); }, sperre),
      knopf('text-link', 'Link im Text …', function () { if (merk && E.setzeAuswahl) E.setzeAuswahl(merk); LW.fuehreAus('link.einfuegen'); },
        sperre || (!LW.befehle['link.einfuegen'] ? 'Links im Text gibt es in dieser Zusammenstellung nicht.' : imText ? null : 'Markiere zuerst im Text das Wort, das zum Link werden soll, dann öffne dieses Menü wieder.'))
    ]);
    var alle = S.alle(doc), fehlend = 0;
    var zeilen = alle.map(function (a) {
      var info = S.beschreibe(a.link, doc), nicht = a.art === 'text' && a.link.charAt(0) !== '#' && !istWeb(a.link) && !/^mailto:/i.test(a.link) ? true : false;
      if (info.fehlt) fehlend += 1;
      var zustand = info.fehlt ? el('span', { class: 'lw-chip lw-chip--n', text: 'Ziel fehlt' }) : (info.art === 'web' || info.art === 'mail') ? el('span', { class: 'lw-chip lw-chip--u', text: 'nicht geprüft' }) : el('span', { class: 'lw-chip lw-chip--j', text: 'in Ordnung' });
      var tasten = [];
      tasten.push(knopf('zeigen', 'Zeigen', function () {
        LW.zeigeAnsicht('editor'); E.zeige(a.seiteId, a.blockId || null);
        if (a.rahmenId && O.grund() === true) O.waehle([a.rahmenId]);
      }));
      if (info.fehlt && a.art === 'objekt') tasten.push(knopf('neu-waehlen', 'Ziel neu wählen', function () { LW.zeigeAnsicht('editor'); E.zeige(a.seiteId); O.waehle([a.rahmenId]); LW.fuehreAus('objekt.link', { rahmenId: a.rahmenId }); }, sperre));
      tasten.forEach(function (t) { t.classList.add('lw-knopf--klein'); });
      return el('tr', { data: { link: a.link, fehlt: info.fehlt ? 'true' : 'false' } }, [
        el('td', { text: wort + ' ' + a.nr }), el('td', { text: a.was }), el('td', { text: nicht ? 'Unbekanntes Ziel: ' + kurz(a.link, 40) : info.text }), el('td', {}, zustand), el('td', { class: 'lw-sp-aktion' }, tasten)]);
    });
    var tabelle = alle.length
      ? el('div', { class: 'lw-tabelle-rahmen lw-sp-liste' }, el('table', { class: 'lw-tabelle-ui' }, [
          el('thead', {}, el('tr', {}, ['Wo', 'Was', 'Ziel', 'Zustand', ''].map(function (t) { return el('th', { text: t }); }))), el('tbody', {}, zeilen)]))
      : el('p', { class: 'lw-text-leise', data: { feld: 'leer' }, text: 'Hier gibt es noch keine Links oder Sprünge. Wähle ein Objekt und öffne «Link für das gewählte Objekt», oder füge einen Sprungknopf ein.' });
    var inhalt = el('div', { class: 'lw-feldgruppe lw-sp' }, [
      oben,
      el('h3', { text: 'Alle Links und Sprünge dieser ' + (doc.art === 'praesentation' ? 'Präsentation' : 'Datei') }),
      alle.length ? el('p', { class: 'lw-text-leise', data: { feld: 'zusammenfassung' }, text: alle.length + (alle.length === 1 ? ' Eintrag' : ' Einträge') + (fehlend ? ', davon ' + fehlend + ' mit fehlendem Ziel.' : ', alle Ziele im Dokument sind da. Webadressen und E-Mail-Adressen prüft das Werkzeug nicht.') }) : null,
      tabelle
    ]);
    dlg = ui.dialog({ titel: 'Links und Sprünge', inhalt: inhalt, breite: 760, klasse: 'lw-dialog--sprung', knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    return true;
  }

  /* ---------- Befehle, Menüs ---------- */
  var AKTIV = function () { return O.grund(); };
  LW.befehl('objekt.link', { titel: 'Link oder Sprung an einem Objekt', aktiv: AKTIV, ausfuehren: function (arg) { return linkDialog(arg); } });
  LW.befehl('sprungknopf.einfuegen', { titel: 'Sprungknopf einfügen', aktiv: AKTIV, ausfuehren: function (arg) { return sprungknopfDialog(arg); } });
  LW.befehl('spruenge.zeigen', { titel: 'Links und Sprünge', funktion: 'P15', ausfuehren: function () { return zeigeDialog(); } });
  O.kontext(function (liste) {
    if (!liste.length) return [];
    return [{ text: 'Link oder Sprung …', aktion: function () { LW.fuehreAus('objekt.link'); } }];
  });
  LW.funktionEcht('P15', 'spruenge.zeigen');
})();
