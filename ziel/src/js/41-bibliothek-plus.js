/* == 41-bibliothek-plus.js: Bibliothek mit Papierkorb, Kopie für neue Klasse, Gruppieren und Filtern. Besitzer: Paket «Bibliothek plus» ==
   Herkunft: Basic Skills Studio, web/ui/bibliothek.js (Papierkorb, «Kopie für neue Klasse», Gruppieren nach Lernsituation, Filter nach Art), Davids eigener Code.
   Übernommen ist das Verhalten und die Wortwahl; der Code ist neu geschrieben für das Datenmodell des Lernwerkzeugs (kein Studio-Dienst, keine ES-Module).
   Modell-Nachträge (optionale Schlüssel am Dokumentkopf, Text, höchstens 60 Zeichen): doc.klasse, doc.lernsituation.
   Verzeichnis (04-ablage.js): Eintrag trägt zusätzlich klasse, lernsituation und, im Papierkorb, korb (Zeit des Löschens).
   Gemerkt (LW.ablage.merke): 'bib-filter' = { art, klasse, ls, woche }, 'bib-gruppe' = nichts | lernsituation | klasse | art.
   Papierkorb: bleibt, bis er geleert wird (keine Automatik); Einträge zählen weiter zum Speicher der Ablage.
   Befehle: bibliothek.papierkorb, bibliothek.filter-zuruecksetzen, dokument.papierkorb, dokument.klassenkopie, dokument.lernsituation.
   Schnittstelle: LW.bibliothekPlus.zeichne(ziel) (ruft 16-rahmen.js), .kopieFuerKlasse(id, klasse, titel). */
(function () {
  'use strict';
  var LW = window.LW, A = LW.ablage, ui = LW.ui, el = ui.el;
  var BP = LW.bibliothekPlus = {};
  var OHNE = '__ohne__', MAXLEN = 60, TAG = 86400000;
  var GRUPPEN = ['nichts', 'lernsituation', 'klasse', 'art'];
  /* BUG-18 (U1c): Arten der Ablage für Gruppe «Art», Art-Filter und Papierkorb. Was keine dieser Arten hat, kommt in der Gruppe «Weitere». */
  var ARTEN = [['dokument', 'Dokumente', 'Dokument'], ['praesentation', 'Präsentationen', 'Präsentation'], ['htmldossier', 'Dossiers im Original', 'Dossier im Original']];
  function artName(art) { var a = ARTEN.filter(function (x) { return x[0] === art; })[0]; return a ? a[2] : 'Dokument'; }
  var suche = '', zeigeKorb = false;
  LW.an('doc-geladen', function () { zeigeKorb = false; }); /* Wer ein Dokument öffnet und zur Bibliothek zurückgeht, sieht die Bibliothek, nicht den Papierkorb. */
  var filter = { art: 'alle', klasse: '', ls: '', woche: false };
  (function () {
    var g = A.gemerkt('bib-filter', null);
    if (g && typeof g === 'object') {
      if (ARTEN.some(function (a) { return a[0] === g.art; })) filter.art = g.art;
      if (typeof g.klasse === 'string') filter.klasse = g.klasse;
      if (typeof g.ls === 'string') filter.ls = g.ls;
      filter.woche = g.woche === true;
    }
  })();
  var gruppe = (function () { var g = A.gemerkt('bib-gruppe', 'nichts'); return GRUPPEN.indexOf(g) >= 0 ? g : 'nichts'; })();

  function text60(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, MAXLEN); }
  function grundAendern() { return LW.zustand.modus === 'bearbeiten' ? false : 'Nur im Modus «Bearbeiten» möglich.'; }
  function istOffen(id) { return !!LW.zustand.doc && LW.zustand.doc.id === id; }
  function neuZeichnen() { return LW.zustand.ansicht === 'bibliothek' ? LW.zeichneBibliothek() : Promise.resolve(); }
  /* «was» ist ein ganzer Satzanfang; kein technischer Rohtext in der Meldung (ui.fehler und LW.fehlerText baut Paket «kern») */
  function fehler(was, e) {
    if (typeof ui.fehler === 'function') { ui.fehler(was, e); return; }
    console.error(was, e);
    ui.toast(typeof LW.fehlerText === 'function' ? LW.fehlerText(e, was) : was + '. Versuch es noch einmal.', 'fehler');
  }
  function filterAktiv() { return filter.art !== 'alle' || !!filter.klasse || !!filter.ls || filter.woche; }
  function merkeFilter() { A.merke('bib-filter', filter); }

  /* ---------- Papierkorb ---------- */
  function inKorb(e) {
    var g = grundAendern(); if (g) { ui.toast(g, 'hinweis'); return Promise.resolve(false); }
    var vor = istOffen(e.id) ? LW.jetztSpeichern() : Promise.resolve(true);
    return vor.then(function (ok) {
      if (!ok) { ui.toast('Das Dokument liess sich nicht speichern und bleibt offen.', 'fehler'); return false; }
      return A.inPapierkorb(e.id).then(function () {
        var war = istOffen(e.id);
        LW.bibliothekKern.schliesse(e.id);
        if (war || LW.zustand.ansicht !== 'bibliothek') LW.zeigeAnsicht('bibliothek');
        return neuZeichnen().then(function () {
          ui.toast('«' + e.titel + '» liegt im Papierkorb.', 'ok', { knoepfe: [{ text: 'Rückgängig', aktion: function () { zurueckholen(e); } }] });
          var f = document.querySelector('#ansicht-bibliothek .lw-karte-offen') || document.querySelector('#ansicht-bibliothek input[type="search"]'); if (f) f.focus();
          return true;
        });
      });
    }).catch(function (err) { fehler('Das Dokument liess sich nicht in den Papierkorb legen', err); return false; });
  }
  function zurueckholen(e) {
    var g = grundAendern(); if (g) { ui.toast(g, 'hinweis'); return Promise.resolve(false); }
    return A.zurueckholen(e.id).then(function () { ui.toast('«' + e.titel + '» ist zurück in der Bibliothek.', 'ok'); return neuZeichnen(); })
      .then(function () { var f = document.querySelector('#ansicht-bibliothek .lw-bib-korbzeile .lw-knopf') || document.getElementById('bib-korb'); if (f) f.focus(); return true; },
        function (err) { fehler('Das Dokument liess sich nicht zurückholen', err); return false; });
  }
  function endgueltig(e) {
    var g = grundAendern(); if (g) { ui.toast(g, 'hinweis'); return; }
    ui.frage('Endgültig löschen', '«' + e.titel + '» wird mit allen früheren Fassungen und den Bildern gelöscht, die kein anderes Dokument braucht. Das lässt sich nicht rückgängig machen.', 'Endgültig löschen', 'sperre').then(function (ja) {
      if (!ja) return;
      return A.loeschen(e.id).then(function () { ui.toast('Endgültig gelöscht.', 'ok'); return neuZeichnen(); });
    }).catch(function (err) { fehler('Das Dokument liess sich nicht löschen', err); });
  }
  function leeren(korb) {
    var g = grundAendern(); if (g) { ui.toast(g, 'hinweis'); return; }
    ui.frage('Papierkorb leeren', korb.length + (korb.length === 1 ? ' Dokument wird' : ' Dokumente werden') + ' mit allen früheren Fassungen und den Bildern gelöscht, die kein anderes Dokument braucht. Das lässt sich nicht rückgängig machen.', 'Papierkorb leeren', 'sperre').then(function (ja) {
      if (!ja) return;
      var p = Promise.resolve();
      korb.forEach(function (e) { p = p.then(function () { return A.loeschen(e.id); }); });
      return p.then(function () { ui.toast('Papierkorb geleert.', 'ok'); return neuZeichnen(); });
    }).catch(function (err) { fehler('Der Papierkorb liess sich nicht leeren', err); });
  }

  /* ---------- Kopie für neue Klasse ---------- */
  function vorschlag(titel, klasse) { return String(titel).replace(/\s*\(Klasse [^)]*\)\s*$/, '') + ' (Klasse ' + (klasse || '…') + ')'; }
  function ohneMarke(html) {
    if (!html || String(html).indexOf('data-lw-kommentar') < 0) return html;
    var t = document.createElement('template'); t.innerHTML = html;
    Array.prototype.slice.call(t.content.querySelectorAll('span[data-lw-kommentar]')).forEach(function (sp) { while (sp.firstChild) sp.parentNode.insertBefore(sp.firstChild, sp); sp.remove(); });
    var d = document.createElement('div'); d.appendChild(t.content); return d.innerHTML;
  }
  /* Legt die Kopie an: ohne Fassungen (die gehören der Vorlage), ohne Kommentare, ohne Schutz und Kennwort; Notizen und Lösungen bleiben. */
  BP.kopieFuerKlasse = function (id, klasse, titel) {
    klasse = text60(klasse);
    return (istOffen(id) ? LW.jetztSpeichern() : Promise.resolve(true)).then(function () { return A.laden(id); }).then(function (doc) {
      doc.id = LW.neueId('d'); doc.klasse = klasse; doc.titel = String(titel || '').trim() || vorschlag(doc.titel, klasse);
      doc.erstellt = doc.geaendert = LW.jetzt();
      delete doc.schutz; delete doc.kommentare;
      /* X-06c: auch der Text der Ketten (doc.stories). Kennungen bleiben, nur doc.id ist neu: Stories, rahmen.story und Rahmenlisten bleiben gleich. */
      LW.dossier.jederBlockAlle(doc, function (b) {
        if (b.typ === 'absatz') b.html = ohneMarke(b.html);
        else if (b.typ === 'tabelle') (b.zeilen || []).forEach(function (z) { z.forEach(function (c) { if (c && c.html != null) c.html = ohneMarke(c.html); }); });
      });
      return A.medienVerknuepfen(doc.id, LW.medienIds(doc)).then(function () { return A.speichern(doc); }).then(function () { return doc; });
    });
  };
  function klassenDialog(e) {
    var g = grundAendern(); if (g) { ui.toast(g, 'hinweis'); return; }
    var klasse = el('input', { class: 'lw-eingabe', type: 'text', id: 'bib-kk-klasse', placeholder: 'z. B. FaBe 24b', maxlength: String(MAXLEN) });
    var tit = el('input', { class: 'lw-eingabe', type: 'text', id: 'bib-kk-titel', value: vorschlag(e.titel, '') });
    var von = false;
    klasse.addEventListener('input', function () { if (!von) tit.value = vorschlag(e.titel, text60(klasse.value)); });
    tit.addEventListener('input', function () { von = true; });
    ui.dialog({ titel: 'Kopie für neue Klasse', breite: 480,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Klasse' }), klasse]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Titel der Kopie' }), tit]),
        el('p', { class: 'lw-text-leise', text: 'Die Kopie ist frei: Schutz und Kennwort werden nicht übernommen. Frühere Fassungen und Kommentare bleiben bei der Vorlage. Notizen und Lösungen kommen mit.' })]),
      knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: 'Kopie anlegen', art: 'haupt', id: 'kopie', aktion: function () {
        if (!text60(klasse.value)) { klasse.setAttribute('aria-invalid', 'true'); klasse.focus(); return false; }
        return BP.kopieFuerKlasse(e.id, klasse.value, tit.value).then(function (d) {
          ui.toast('Kopie «' + d.titel + '» angelegt. Sie ist frei, Schutz und Kennwort sind nicht übernommen.', 'ok'); return neuZeichnen();
        }).then(function () { return true; }, function (err) { fehler('Die Kopie liess sich nicht anlegen', err); return false; });
      } }] });
  }

  /* ---------- Lernsituation und Klasse setzen ---------- */
  function setzeFeld(e, schluessel, wert) {
    wert = text60(wert);
    function setze(d) { if (wert) d[schluessel] = wert; else delete d[schluessel]; }
    if (istOffen(e.id)) {
      var gr = LW.gesperrt(); if (gr) { ui.toast(gr, 'hinweis'); return Promise.resolve(false); }
      LW.aendern(schluessel === 'klasse' ? 'Klasse setzen' : 'Lernsituation setzen', setze, { seiten: [] });
      return LW.jetztSpeichern().then(neuZeichnen);
    }
    return A.laden(e.id).then(function (doc) {
      if (doc.schutz) { ui.toast('«' + doc.titel + '» ist geschützt. Öffne das Dokument und hebe zuerst den Schutz auf.', 'hinweis'); return; }
      setze(doc); doc.geaendert = LW.jetzt(); return A.speichern(doc);
    }).then(neuZeichnen);
  }
  function feldDialog(e, schluessel) {
    var g = grundAendern(); if (g) { ui.toast(g, 'hinweis'); return; }
    var ls = schluessel === 'lernsituation', kurz = ls ? 'ls' : 'kl';
    var aktuell = istOffen(e.id) ? LW.zustand.doc[schluessel] : e[schluessel];
    var feld = el('input', { class: 'lw-eingabe', type: 'text', id: 'bib-' + kurz + '-feld', value: aktuell || '', list: 'bib-' + kurz + '-liste', placeholder: ls ? 'z. B. LS 2.08' : 'z. B. FaBe 24b' });
    var dl = el('datalist', { id: 'bib-' + kurz + '-liste' });
    A.liste().then(function (l) {
      var seen = {};
      l.forEach(function (x) { var w = x[schluessel]; if (w && !seen[w]) { seen[w] = 1; dl.appendChild(el('option', { value: w })); } });
    });
    ui.dialog({ titel: ls ? 'Lernsituation setzen' : 'Klasse setzen', breite: 460,
      inhalt: el('div', { class: 'lw-feldgruppe' }, [
        el('label', { class: 'lw-feld' }, [el('span', { text: ls ? 'Lernsituation (höchstens 60 Zeichen)' : 'Klasse (höchstens 60 Zeichen)' }), feld]), dl,
        el('p', { class: 'lw-text-leise', text: 'Leer lassen, um die Angabe zu entfernen.' })]),
      knoepfe: [{ text: 'Abbrechen', art: 'ghost' }, { text: 'Übernehmen', art: 'haupt', id: 'uebernehmen', aktion: function () {
        return setzeFeld(e, schluessel, feld.value).then(function () { return true; }, function (err) { fehler('Die Angabe liess sich nicht speichern', err); return false; });
      } }] });
  }

  /* ---------- Karte, Filter, Gruppen ---------- */
  function karte(e) {
    /* Vorschau: ein helles Blatt in der Form des Papiers (A4 hoch oder 16:9); lw-hell = Papierfarben, siehe 00-werte.css */
    var bild = el('div', { class: 'lw-karte-bild', 'aria-hidden': 'true' }, el('span', { class: 'lw-karte-blatt lw-hell' + (e.art === 'praesentation' ? ' lw-karte-blatt--folie' : '') }));
    var chips = [];
    if (e.klasse) chips.push(el('span', { class: 'lw-chip lw-bib-chip', 'data-chip': 'klasse', text: e.klasse }));
    if (e.lernsituation) chips.push(el('span', { class: 'lw-chip lw-bib-chip', 'data-chip': 'lernsituation', text: e.lernsituation }));
    var offen = el('button', { type: 'button', class: 'lw-karte-offen', data: { dok: e.id }, on: { click: function () { LW.oeffne(e.id); } } }, [
      bild, el('span', { class: 'lw-karte-titel', text: e.titel }),
      el('span', { class: 'lw-karte-meta', text: (e.art === 'htmldossier' ? 'Dossier im Original · ' + e.seiten + ' Seiten' : e.lernpfad ? 'Lernpfad-Dossier · ' + e.seiten + ' Seiten' : e.art === 'praesentation' ? 'Präsentation · ' + e.seiten + (e.seiten === 1 ? ' Folie' : ' Folien') : 'Dokument · ' + e.seiten + (e.seiten === 1 ? ' Seite' : ' Seiten')) + ' · ' + LW.datum(e.geaendert) }),
      chips.length ? el('span', { class: 'lw-bib-chips' }, chips) : null]);
    var mehr = el('button', { type: 'button', class: 'lw-symbolknopf lw-karte-mehr', 'aria-label': 'Mehr zu «' + e.titel + '»', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'data-tipp': 'Mehr', 'data-tipp-lage': 'links' }, ui.sym('mehr'));
    function menu(x, y) {
      var g = grundAendern() || false;
      ui.menu(x, y, [
        { text: 'Öffnen', aktion: function () { LW.oeffne(e.id); } },
        { text: 'Kopie anlegen', aktion: function () { LW.bibliothekKern.kopiere(e); } },
        { text: 'Kopie für neue Klasse …', gesperrt: g, aktion: function () { klassenDialog(e); } },
        { text: 'Lernsituation setzen …', gesperrt: g, aktion: function () { feldDialog(e, 'lernsituation'); } },
        { text: 'Klasse setzen …', gesperrt: g, aktion: function () { feldDialog(e, 'klasse'); } },
        { text: 'Umbenennen', aktion: function () { LW.bibliothekKern.benenneUm(e); } },
        'trenner',
        { text: 'In den Papierkorb', gesperrt: g, aktion: function () { inKorb(e); } }
      ]);
    }
    mehr.addEventListener('click', function () { var r = mehr.getBoundingClientRect(); menu(r.left, r.bottom + 4); offenMerken(mehr); });
    var art = el('article', { class: 'lw-karte', data: { dok: e.id } }, [offen, mehr]);
    art.addEventListener('contextmenu', function (ev) { ev.preventDefault(); menu(ev.clientX, ev.clientY); });
    return art;
  }
  /* Solange das Menü eines Mehr-Knopfs offen ist, trägt der Knopf aria-expanded (Vorlesehilfen; das Namensschild weicht dem Menü). */
  function offenMerken(knopf) {
    var lage = document.getElementById('lw-menues'), m = lage && lage.querySelector('.lw-menu');
    if (!m || !window.MutationObserver) return;
    knopf.setAttribute('aria-expanded', 'true'); knopf.lwMenu = m;
    /* Das Menü geht weich zu (02-ui.js, bleibt noch 200 ms im Gerüst): Ist inzwischen ein neues Menü desselben Knopfs offen, bleibt aria-expanded */
    var mo = new MutationObserver(function () { if (!m.isConnected) { mo.disconnect(); if (knopf.lwMenu === m) { knopf.lwMenu = null; knopf.setAttribute('aria-expanded', 'false'); } } });
    mo.observe(lage, { childList: true });
  }
  function passt(e, q) {
    if (q && (e.titel + ' ' + (e.klasse || '') + ' ' + (e.lernsituation || '')).toLowerCase().indexOf(q) < 0) return false;
    if (filter.art !== 'alle' && e.art !== filter.art) return false;
    if (filter.klasse && (e.klasse || '') !== filter.klasse) return false;
    if (filter.ls && (filter.ls === OHNE ? !!e.lernsituation : e.lernsituation !== filter.ls)) return false;
    if (filter.woche && !(Date.now() - Date.parse(e.geaendert) <= 7 * TAG)) return false;
    return true;
  }
  function gruppiere(liste) {
    if (gruppe === 'art') {
      var bekannt = ARTEN.map(function (a) { return a[0]; });
      return ARTEN.map(function (a) { return { titel: a[1], liste: liste.filter(function (e) { return e.art === a[0]; }) }; })
        .concat([{ titel: 'Weitere', liste: liste.filter(function (e) { return bekannt.indexOf(e.art) < 0; }) }])
        .filter(function (g) { return g.liste.length; });
    }
    var schl = gruppe, ohne = schl === 'klasse' ? 'Ohne Klasse' : 'Ohne Lernsituation', map = {}, namen = [], leer = [];
    liste.forEach(function (e) {
      var k = e[schl]; if (!k) { leer.push(e); return; }
      if (!map[k]) { map[k] = []; namen.push(k); }
      map[k].push(e);
    });
    namen.sort(function (a, b) { return a.localeCompare(b, 'de'); });
    var r = namen.map(function (n) { return { titel: n, liste: map[n] }; });
    if (leer.length) r.push({ titel: ohne, liste: leer });
    return r;
  }
  function option(wert, text) { return el('option', { value: wert, text: text }); }
  function auswahl(id, label, optionen, wert, beiAenderung) {
    var s = el('select', { class: 'lw-auswahl lw-auswahl--klein', id: id }, optionen);
    s.value = wert;
    s.addEventListener('change', function () { beiAenderung(s.value); });
    return el('label', { class: 'lw-feld lw-bib-filterfeld' }, [el('span', { text: label }), s]);
  }
  function einzigartig(liste, schl) {
    var seen = {}, r = [];
    liste.forEach(function (e) { var w = e[schl]; if (w && !seen[w]) { seen[w] = 1; r.push(w); } });
    return r.sort(function (a, b) { return a.localeCompare(b, 'de'); });
  }

  /* ---------- Ansichten ---------- */
  /* das Basic-Skills-Logo gross, für den leeren Zustand (Symbol #s-logo im Gerüst) */
  function logo() {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), u = document.createElementNS(ns, 'use');
    s.setAttribute('class', 'lw-leer-logo'); s.setAttribute('viewBox', '0 0 1000 1000'); s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', '#s-logo'); s.appendChild(u);
    return s;
  }
  /* Kommt man neu in die Ansicht, blendet der Inhalt ein und schwebt 8 px hoch (einmal, nicht bei jedem Neuzeichnen). */
  var frisch = true;
  LW.an('ansicht', function (name) { if (name === 'bibliothek') frisch = true; });
  function herein(ziel) {
    if (!frisch) return; frisch = false;
    Array.prototype.forEach.call(ziel.children, function (k) { if (!k.classList.contains('lw-bib-kopf')) k.classList.add('lw-herein'); });
  }
  function kopf(ziel, titel, n, korb, extra) {
    var korbK = ui.knopf(zeigeKorb ? 'Zurück zur Bibliothek' : 'Papierkorb (' + korb.length + ')', 'ghost', function () { zeigeKorb = !zeigeKorb; neuZeichnen(); }, zeigeKorb ? 'pfeil-links' : 'papierkorb');
    korbK.id = 'bib-korb';
    var teile = [el('h1', { text: titel }), el('span', { class: 'lw-zaehlmarke', text: String(n) })];
    (extra || []).forEach(function (x) { teile.push(x); });
    teile.push(korbK);
    if (A.art === 'browser') teile.push(el('span', { class: 'lw-status-chip lw-status-chip--fehler', id: 'lw-ablage-warnung', title: 'Die Ablage in deinem Claude-Konto ist hier nicht erreichbar. Gespeichert wird nur in diesem Browser.', text: 'Nur in diesem Browser gespeichert' }));
    ziel.appendChild(el('div', { class: 'lw-bib-kopf' }, teile));
  }
  function zeichneKorb(ziel, korb) {
    var leerK = null;
    if (korb.length) { leerK = ui.knopf('Papierkorb leeren', 'ghost', function () { leeren(korb); }); leerK.id = 'bib-korb-leeren'; }
    kopf(ziel, 'Papierkorb', korb.length, korb, leerK ? [leerK] : []);
    ziel.appendChild(el('p', { class: 'lw-text-leise lw-bib-hinweis', text: 'Hier liegen gelöschte Dokumente samt Fassungen und Bildern. Sie bleiben 30 Tage. Danach löscht das Werkzeug sie beim Start endgültig (samt Fassungen und Bildern, die kein anderes Dokument braucht). Bis dahin zählen sie zum Speicher der Ablage.' }));
    if (!korb.length) { ziel.appendChild(el('div', { class: 'lw-leer' }, [el('h2', { text: 'Der Papierkorb ist leer' })])); return; }
    var ul = el('ul', { class: 'lw-bib-korb', 'aria-label': 'Gelöschte Dokumente' });
    korb.slice().sort(function (a, b) { return a.korb < b.korb ? 1 : -1; }).forEach(function (e) {
      ul.appendChild(el('li', { class: 'lw-bib-korbzeile', data: { dok: e.id } }, [
        el('span', { class: 'lw-bib-korbname' }, [el('b', { text: e.titel }),
          el('span', { class: 'lw-text-leise', text: artName(e.art) + ' · gelöscht am ' + LW.datum(e.korb) })]),
        el('span', { class: 'lw-bib-korbaktion' }, [
          ui.knopf('Zurückholen', 'ghost', function () { zurueckholen(e); }),
          ui.knopf('Endgültig löschen', 'ghost', function () { endgueltig(e); })])]));
    });
    ziel.appendChild(ul);
  }
  function zeichneListe(ziel, liste, korb) {
    var such = el('input', { type: 'search', placeholder: 'In der Bibliothek suchen', 'aria-label': 'In der Bibliothek suchen', value: suche });
    kopf(ziel, 'Bibliothek', liste.length, korb, [el('label', { class: 'lw-suche' }, [ui.sym('suche'), such])]);
    var neuK = document.getElementById('lw-neu-kopf');   // ein Hauptknopf je Ansicht: «Neues Dokument» oben, sobald es Dokumente gibt
    if (neuK) { neuK.classList.toggle('lw-knopf--haupt', !!liste.length); neuK.classList.toggle('lw-knopf--ghost', !liste.length); }
    if (!liste.length) {
      ziel.appendChild(el('div', { class: 'lw-leer' }, [logo(), el('h2', { text: 'Noch kein Dokument' }),
        el('p', { text: 'Lege ein Dokument (A4) oder eine Präsentation (16:9) an und schreib direkt los.' }),
        ui.knopf('Neues Dokument', 'haupt', function () { LW.fuehreAus('dokument.neu'); }, 'plus')]));
      return;
    }
    var klassen = einzigartig(liste, 'klasse'), lss = einzigartig(liste, 'lernsituation');
    if (filter.klasse && klassen.indexOf(filter.klasse) < 0) filter.klasse = '';
    if (filter.ls && filter.ls !== OHNE && lss.indexOf(filter.ls) < 0) filter.ls = '';
    var zurueck = ui.knopf('Filter zurücksetzen', 'ghost', function () {
      filter = { art: 'alle', klasse: '', ls: '', woche: false }; merkeFilter(); neuZeichnen();
    });
    zurueck.id = 'bib-f-zurueck'; zurueck.classList.add('lw-knopf--klein');
    var woche = el('button', { type: 'button', class: 'lw-knopf lw-knopf--ghost lw-knopf--klein', id: 'bib-f-woche', 'aria-pressed': filter.woche ? 'true' : 'false', text: 'Letzte 7 Tage' });
    woche.addEventListener('click', function () { filter.woche = !filter.woche; woche.setAttribute('aria-pressed', filter.woche ? 'true' : 'false'); merkeFilter(); fuelle(); });
    function aend(schl) { return function (w) { filter[schl] = w; merkeFilter(); fuelle(); }; }
    var leiste = el('div', { class: 'lw-bib-filter', role: 'group', 'aria-label': 'Filtern und gruppieren' }, [
      auswahl('bib-f-art', 'Art', [option('alle', 'Alle')].concat(ARTEN.map(function (a) { return option(a[0], a[1]); })), filter.art, aend('art')),
      auswahl('bib-f-klasse', 'Klasse', [option('', 'Alle')].concat(klassen.map(function (k) { return option(k, k); })), filter.klasse, aend('klasse')),
      auswahl('bib-f-ls', 'Lernsituation', [option('', 'Alle'), option(OHNE, 'Ohne Lernsituation')].concat(lss.map(function (k) { return option(k, k); })), filter.ls, aend('ls')),
      woche, zurueck,
      auswahl('bib-f-gruppe', 'Gruppieren nach', [option('nichts', 'Nichts'), option('lernsituation', 'Lernsituation'), option('klasse', 'Klasse'), option('art', 'Art')], gruppe,
        function (w) { gruppe = w; A.merke('bib-gruppe', gruppe); fuelle(); })]);
    ziel.appendChild(leiste);
    var stand = el('p', { class: 'lw-text-leise lw-bib-stand', 'aria-live': 'polite' });
    var wurzel = el('div', { class: 'lw-bib-liste' });
    ziel.appendChild(stand); ziel.appendChild(wurzel);
    function fuelle() {
      var q = suche.trim().toLowerCase();
      var treffer = liste.filter(function (e) { return passt(e, q); });
      zurueck.hidden = !filterAktiv();
      wurzel.textContent = '';
      stand.textContent = filterAktiv() || q ? treffer.length + ' von ' + liste.length + (liste.length === 1 ? ' Dokument' : ' Dokumenten') + ' angezeigt' : '';
      if (!treffer.length) {
        wurzel.appendChild(el('p', { class: 'lw-text-leise', text: q ? 'Kein Dokument passt zu «' + suche + '» und den Filtern.' : 'Kein Dokument passt zu den Filtern.' }));
        return;
      }
      if (gruppe === 'nichts') { var r = el('div', { class: 'lw-bib-raster' }); treffer.forEach(function (e) { r.appendChild(karte(e)); }); wurzel.appendChild(r); return; }
      gruppiere(treffer).forEach(function (g) {
        var r = el('div', { class: 'lw-bib-raster' }); g.liste.forEach(function (e) { r.appendChild(karte(e)); });
        wurzel.appendChild(el('section', { class: 'lw-bib-gruppe', 'aria-label': g.titel }, [
          el('h2', { class: 'lw-bib-gruppenkopf' }, [g.titel, ' ', el('span', { class: 'lw-zaehlmarke', text: String(g.liste.length) })]), r]));
      });
    }
    such.addEventListener('input', function () { suche = such.value; fuelle(); });
    fuelle();
  }
  BP.zeichne = function (ziel) {
    return Promise.all([A.liste(), A.liste({ korb: true })]).then(function (r) {
      ziel.textContent = '';
      if (zeigeKorb) {
        var neuK = document.getElementById('lw-neu-kopf'); if (neuK) { neuK.classList.add('lw-knopf--haupt'); neuK.classList.remove('lw-knopf--ghost'); }
        zeichneKorb(ziel, r[1]);
      } else zeichneListe(ziel, r[0], r[1]);
      herein(ziel);
    }, function (e) {
      ziel.textContent = '';
      ziel.appendChild(el('div', { class: 'lw-leer' }, [el('h2', { text: 'Die Ablage antwortet nicht' }),
        el('p', { text: typeof LW.fehlerText === 'function' ? LW.fehlerText(e, 'Die Bibliothek liess sich nicht laden') : 'Die Bibliothek liess sich nicht laden. Versuch es erneut.' }), ui.knopf('Erneut versuchen', 'haupt', function () { LW.zeichneBibliothek(); })]));
    });
  };

  /* ---------- Befehle (⌘K) ---------- */
  function offenesDoc() { var d = LW.zustand.doc; return d ? { id: d.id, titel: d.titel } : null; }
  function aktivOffen() { if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.'; return grundAendern() || true; }
  LW.befehl('bibliothek.papierkorb', { titel: 'Papierkorb der Bibliothek öffnen', auchGeschuetzt: true, ausfuehren: function () { zeigeKorb = true; LW.zeigeAnsicht('bibliothek'); return true; } });
  LW.befehl('bibliothek.filter-zuruecksetzen', { titel: 'Filter der Bibliothek zurücksetzen', auchGeschuetzt: true, ausfuehren: function () {
    filter = { art: 'alle', klasse: '', ls: '', woche: false }; merkeFilter(); suche = ''; zeigeKorb = false; LW.zeigeAnsicht('bibliothek'); return true; } });
  LW.befehl('dokument.papierkorb', { titel: 'Dokument in den Papierkorb legen', auchGeschuetzt: true, aktiv: aktivOffen, ausfuehren: function () { var e = offenesDoc(); if (e) inKorb(e); return true; } });
  LW.befehl('dokument.klassenkopie', { titel: 'Kopie für neue Klasse …', auchGeschuetzt: true, aktiv: aktivOffen, ausfuehren: function () { var e = offenesDoc(); if (e) klassenDialog(e); return true; } });
  LW.befehl('dokument.lernsituation', { titel: 'Lernsituation setzen …', aktiv: function () { return LW.zustand.doc ? (LW.gesperrt() || true) : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () { var e = offenesDoc(); if (e) feldDialog(e, 'lernsituation'); return true; } });

  /* Automatische Leerung: Was länger als 30 Tage im Papierkorb liegt, wird beim Start endgültig gelöscht (wie gelöscht per «Endgültig löschen»). */
  var KORB_TAGE = 30;
  BP.leereAlte = function () {
    var grenze = Date.now() - KORB_TAGE * 86400000;
    return A.liste({ korb: true }).then(function (korb) {
      var alt = korb.filter(function (e) { var t = Date.parse(e.korb); return !isNaN(t) && t < grenze; });
      var p = Promise.resolve();
      alt.forEach(function (e) { p = p.then(function () { return A.loeschen(e.id); }); });
      return p.then(function () {
        if (alt.length) ui.toast(alt.length === 1 ? 'Ein Dokument lag 30 Tage im Papierkorb und wurde endgültig gelöscht.' : alt.length + ' Dokumente lagen 30 Tage im Papierkorb und wurden endgültig gelöscht.', 'hinweis');
        return alt.length;
      });
    }).catch(function (err) { console.error('LW Papierkorb', err); return 0; });
  };
  LW.an('start', function () { BP.leereAlte(); });
})();
