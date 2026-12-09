/* == 68-designs.js: Designs (P4): Galerie, eigene Farben, Anwenden in einem Schritt, Anzeige-Variablen für dunkle Designs. Besitzer: Paket E ==
   Modell (Kern, AUFBAU 16): doc.farben = { hintergrund, text, ueberschrift, akzent, flaeche, linie }, doc.design = 'Name'.
   Dazu (dieses Paket): doc.designFarben = { vorlageId: '#RRGGBB' } merkt, welche Vorlagenfarbe zuletzt das Design gesetzt hat. Eine Vorlage wird nur umgefärbt,
   wenn ihre Farbe noch die Vorgabe des Kerns ist oder der zuletzt vom Design gesetzte Wert; von Hand geänderte Farben bleiben.
   Diagramme: LW.diagramme.setzeFarben wird bewusst NICHT aufgerufen (Diagramme sind immer auf Weiss gezeichnet, die Reihenfolge der Farben ist auf Unterscheidbarkeit
   bei Rot-Grün-Schwäche ausgelegt; die sechs Rollen eines Designs ersetzen das nicht gleichwertig). */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui, O = LW.objekte, V = LW.vorrat;
  var ROLLEN = ['hintergrund', 'text', 'ueberschrift', 'akzent', 'flaeche', 'linie'];
  var ROLLENNAME = { hintergrund: 'Hintergrund', text: 'Text', ueberschrift: 'Überschrift', akzent: 'Akzent', flaeche: 'Fläche', linie: 'Linie' };
  var MAHAGONI = [110, 20, 35];   // #6E1423: in diesem Werkzeug steht die Farbe nur für Sperren

  /* ---------- Farbrechnung ---------- */
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function hex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  function luminanz(h) {
    var c = rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function kontrast(a, b) { var x = luminanz(a), y = luminanz(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mische(a, b, w) { var x = rgb(a), y = rgb(b); return hex([0, 1, 2].map(function (i) { return w * x[i] + (1 - w) * y[i]; })); }
  function nahMahagoni(h) { var c = rgb(h); return Math.sqrt(Math.pow(c[0] - MAHAGONI[0], 2) + Math.pow(c[1] - MAHAGONI[1], 2) + Math.pow(c[2] - MAHAGONI[2], 2)) < 40; }
  function normHex(t) {
    t = String(t == null ? '' : t).trim(); if (t.charAt(0) !== '#') t = '#' + t;
    if (/^#[0-9a-fA-F]{3}$/.test(t)) t = '#' + t.slice(1).split('').map(function (c) { return c + c; }).join('');
    return /^#[0-9a-fA-F]{6}$/.test(t) ? t.toUpperCase() : null;
  }
  function zahl(z) { return (Math.round(z * 10) / 10).toFixed(1).replace('.', ','); }

  /* ---------- Vorlagen umfärben ---------- */
  function istUeberschrift(id, v) { return id === 'titel' || id === 'folientitel' || +v.ebene >= 1; }
  function kernFarbe(id) { var s = LW.standardVorlagen()[id]; return String((s && s.farbe) || '#2C100E').toUpperCase(); }
  function vollFarben(f) { var o = {}; ROLLEN.forEach(function (r) { o[r] = (normHex(f && f[r]) || LW.FARBEN_VORGABE[r]).toUpperCase(); }); return o; }
  /* Ergebnis: { setze: {id: farbe}, unberuehrt: [Name], umgefaerbt: n } */
  function plan(doc, farben) {
    var setze = {}, unber = [], n = 0;
    Object.keys(doc.vorlagen || {}).forEach(function (id) {
      var v = doc.vorlagen[id]; if (!v || typeof v !== 'object') return;
      /* K-05: Zeichenvorlagen setzen nur ihre eigenen Felder und erben sonst die Farbe des Absatzes, der hier umgefärbt wird; eine eigene Farbe ist bewusst gesetzt: nie umfärben.
         Ein Absatzformat «basiert auf» ohne eigene Farbe erbt die Farbe der Basis und folgt ihr, wenn diese umgefärbt wird. */
      if (v.art === 'zeichen' || (v.basis && (v.farbe === undefined || v.farbe === null || v.farbe === ''))) return;
      var neu = istUeberschrift(id, v) ? farben.ueberschrift : farben.text;
      var cur = String(v.farbe || '').toUpperCase(), zuletzt = doc.designFarben && doc.designFarben[id] ? String(doc.designFarben[id]).toUpperCase() : null;
      if (cur === neu || cur === kernFarbe(id) || (zuletzt && cur === zuletzt)) { setze[id] = neu; if (cur !== neu) n++; }
      else unber.push(v.name || id);
    });
    return { setze: setze, unberuehrt: unber, umgefaerbt: n };
  }
  function ergebnisText(name, p) {
    var t = 'Design «' + name + '» angewendet. ' + p.umgefaerbt + (p.umgefaerbt === 1 ? ' Formatvorlage' : ' Formatvorlagen') + ' neu gefärbt';
    if (p.unberuehrt.length) t += ', ' + p.unberuehrt.length + (p.unberuehrt.length === 1 ? ' blieb' : ' blieben') + ' unberührt, weil du ' + (p.unberuehrt.length === 1 ? 'ihre' : 'deren') + ' Farbe von Hand geändert hast (' + p.unberuehrt.join(', ') + ')';
    return t + '.';
  }

  /* ---------- Handlungen ---------- */
  function grund() {
    var d = LW.zustand.doc; if (!d) return 'Öffne zuerst ein Dokument.';
    var g = O.grund(); return g === true ? true : g;
  }
  function meldeGrund() { var g = grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; } return true; }
  var letzteMeldung = '';
  function anwendenFarben(name, farben) {
    if (!meldeGrund()) return false;
    var f = vollFarben(farben), p = plan(LW.zustand.doc, f);
    var ok = LW.aendern('Design «' + name + '»', function (doc) {
      var pl = plan(doc, f);
      doc.farben = f; doc.design = name;
      var df = {};
      Object.keys(pl.setze).forEach(function (id) { doc.vorlagen[id].farbe = pl.setze[id]; df[id] = pl.setze[id]; });
      doc.designFarben = df;
    });
    if (ok) { letzteMeldung = ergebnisText(name, p); ui.toast(letzteMeldung, 'ok'); }
    return ok;
  }
  function finde(name) {
    var n = String(name == null ? '' : name).trim().toLowerCase(), r = null;
    (V.designs || []).forEach(function (d) { if (d.name.toLowerCase() === n) r = d; });
    return r;
  }
  function anwenden(name) {
    if (!meldeGrund()) return false;
    var d = finde(name);
    if (!d) { ui.toast('Ein Design «' + name + '» gibt es nicht.', 'hinweis'); return false; }
    return anwendenFarben(d.name, d.farben);
  }
  function entfernen() {
    if (!meldeGrund()) return false;
    var d0 = LW.zustand.doc;
    if (!d0.design && !d0.farben) { ui.toast('Es ist kein Design gewählt. Das Dokument hat schon die Vorgaben.', 'hinweis'); return false; }
    var ok = LW.aendern('Design entfernen', function (doc) {
      var df = doc.designFarben || {};
      Object.keys(df).forEach(function (id) { var v = doc.vorlagen[id]; if (v && String(v.farbe || '').toUpperCase() === String(df[id]).toUpperCase()) v.farbe = kernFarbe(id); });
      delete doc.farben; delete doc.design; delete doc.designFarben;
    });
    if (ok) { letzteMeldung = 'Das Design ist entfernt. Das Dokument hat wieder die Vorgaben.'; ui.toast(letzteMeldung, 'ok'); }
    return ok;
  }

  /* ---------- Vorschau ---------- */
  function vorschau(f, klein) {
    var v = el('div', { class: 'lw-de-vorschau', 'aria-hidden': 'true', style: { backgroundColor: f.hintergrund, borderColor: f.linie } }, [
      el('div', { class: 'lw-de-titel', text: 'Titel', style: { color: f.ueberschrift } }),
      el('div', { class: 'lw-de-balken', style: { backgroundColor: f.akzent } }),
      el('div', { class: 'lw-de-text', text: 'Text auf Hintergrund', style: { color: f.text } }),
      el('div', { class: 'lw-de-flaeche', text: 'Fläche', style: { backgroundColor: f.flaeche, color: f.text } })]);
    return v;
  }
  function pfeile(gruppe) {
    gruppe.addEventListener('keydown', function (e) {
      var k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
      var l = Array.prototype.slice.call(gruppe.querySelectorAll('button')), i = l.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); e.stopPropagation(); l[(i + k + l.length) % l.length].focus();
    });
  }

  /* ---------- Dialog «Designs» ---------- */
  var dlg = null;
  function zeigen() {
    if (!meldeGrund()) return false;
    if (dlg && dlg.el && dlg.el.parentNode) return true;
    var inhalt = el('div', { class: 'lw-de' });
    dlg = ui.dialog({ titel: 'Designs', breite: 640, klasse: 'lw-dialog--designs', inhalt: inhalt, beimSchliessen: function () { dlg = null; }, knoepfe: [{ text: 'Schliessen', art: 'ghost', id: 'fertig' }] });
    function neu(fokus) {
      var halt = fokus || (document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-de'));
      inhalt.textContent = ''; bau(inhalt, neu);
      if (halt) { var z = inhalt.querySelector('[data-de="' + halt + '"]'); if (z) z.focus(); }
    }
    neu();
    return true;
  }
  function bau(host, neu) {
    var doc = LW.zustand.doc, aktuell = doc.design || null;
    host.appendChild(el('p', { class: 'lw-text-leise', text: 'Ein Design legt die Farben für Hintergrund, Text, Überschrift, Akzent, Fläche und Linie fest und färbt die Formatvorlagen passend ein. Farben, die direkt im Text gesetzt sind (zum Beispiel Textmarker), bleiben, wie sie sind. Jede Wahl ist ein Schritt, den du mit ⌘Z zurücknehmen kannst.' }));
    var gal = el('div', { class: 'lw-de-galerie', role: 'group', 'aria-label': 'Designs' });
    (V.designs || []).forEach(function (d, i) {
      var an = aktuell === d.name;
      var b = el('button', { type: 'button', class: 'lw-de-karte lw-w lw-wahlkarte', 'aria-pressed': an ? 'true' : 'false', title: d.beschreibung, data: { de: 'd' + i, design: d.name },
        'aria-label': 'Design «' + d.name + '»: ' + d.beschreibung + (an ? '. Aktuell gewählt.' : '') }, [
        vorschau(d.farben), el('span', { class: 'lw-de-name', text: d.name + (an ? ' (aktuell)' : '') })]);
      b.addEventListener('click', function () { anwenden(d.name); neu('d' + i); });
      gal.appendChild(b);
    });
    pfeile(gal);
    host.appendChild(gal);
    /* Stand und Hinweis zu Vorlagen, die unberührt bleiben */
    var stand = [];
    if (aktuell) {
      stand.push('Aktuelles Design: «' + aktuell + '».');
      var p = plan(doc, vollFarben(doc.farben));
      var abw = p.unberuehrt;
      stand.push(abw.length ? abw.length + (abw.length === 1 ? ' Formatvorlage hat' : ' Formatvorlagen haben') + ' eine eigene Farbe und bleiben beim Wechseln unberührt: ' + abw.join(', ') + '.' : 'Alle Formatvorlagen folgen dem Design.');
    } else stand.push('Kein Design gewählt: Das Dokument hat die Vorgaben.');
    if (letzteMeldung) stand.unshift(letzteMeldung);
    host.appendChild(el('p', { class: 'lw-de-stand', role: 'status', text: stand.join(' ') }));
    var eigen = ui.knopf('Eigene Farben …', 'ghost', function () { eigeneFarben(function () { neu('eigen'); }); });
    eigen.setAttribute('data-de', 'eigen');
    var weg = ui.knopf('Design entfernen', 'ghost', function () { if (!aktuell && !doc.farben) { ui.toast('Es ist kein Design gewählt.', 'hinweis'); return; } entfernen(); neu('entfernen'); });
    weg.setAttribute('data-de', 'entfernen'); if (!aktuell && !doc.farben) weg.setAttribute('aria-disabled', 'true');
    host.appendChild(el('div', { class: 'lw-de-reihe' }, [eigen, weg]));
  }

  /* ---------- Eigene Farben ---------- */
  function eigeneFarben(danach) {
    if (!meldeGrund()) return false;
    var doc = LW.zustand.doc, start = vollFarben(doc.farben), werte = {}, felder = {}, farbfelder = {};
    ROLLEN.forEach(function (r) { werte[r] = start[r]; });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    var vorschauBox = el('div', { class: 'lw-de-vorschau-gross' });
    var paare = el('ul', { class: 'lw-de-paare' });
    function zeichneVorschau() { vorschauBox.textContent = ''; vorschauBox.appendChild(vorschau(werte)); }
    function zeichnePaare() {
      paare.textContent = '';
      [['Text auf Hintergrund', 'text', 'hintergrund'], ['Überschrift auf Hintergrund', 'ueberschrift', 'hintergrund'], ['Text auf Fläche', 'text', 'flaeche']].forEach(function (p) {
        var k = kontrast(werte[p[1]], werte[p[2]]), gut = k >= 4.5;
        paare.appendChild(el('li', { class: 'lw-de-paar' + (gut ? '' : ' ist-schwach'), data: { paar: p[1] + '-' + p[2] } }, [
          el('span', { class: 'lw-de-probe', text: 'Aa', 'aria-hidden': 'true', style: { color: werte[p[1]], backgroundColor: werte[p[2]] } }),
          el('span', { text: p[0] + ': ' + zahl(k) + ':1' }),
          el('strong', { text: gut ? ' gut lesbar' : ' Achtung: unter 4,5:1, schwer lesbar' })]));
      });
    }
    function neuAnzeigen() { zeichneVorschau(); zeichnePaare(); }
    var zeilen = ROLLEN.map(function (r) {
      var cf = el('input', { type: 'color', class: 'lw-de-farbfeld', value: werte[r].toLowerCase(), 'aria-label': ROLLENNAME[r] + ': Farbe wählen', data: { rolle: r } });
      var hf = el('input', { type: 'text', class: 'lw-eingabe lw-de-hex', value: werte[r], maxlength: '7', spellcheck: 'false', 'aria-label': ROLLENNAME[r] + ': Farbwert als Hex-Code', data: { hex: r } });
      farbfelder[r] = cf; felder[r] = hf;
      cf.addEventListener('input', function () { werte[r] = cf.value.toUpperCase(); hf.value = werte[r]; hf.removeAttribute('aria-invalid'); fehler.hidden = true; neuAnzeigen(); });
      hf.addEventListener('input', function () {
        var h = normHex(hf.value);
        if (!h) { hf.setAttribute('aria-invalid', 'true'); return; }
        hf.removeAttribute('aria-invalid');
        if (nahMahagoni(h)) { hf.setAttribute('aria-invalid', 'true'); meldeFehler('Dieses dunkle Weinrot ist in diesem Werkzeug für Sperren reserviert. Wähle bitte einen anderen Ton, zum Beispiel ein Braun oder Kupfer.'); return; }
        fehler.hidden = true; werte[r] = h; cf.value = h.toLowerCase(); neuAnzeigen();
      });
      return el('div', { class: 'lw-de-zeile' }, [el('span', { class: 'lw-de-rolle', text: ROLLENNAME[r] }), cf, hf]);
    });
    function meldeFehler(t) { fehler.textContent = t; fehler.hidden = false; }
    neuAnzeigen();
    var inhalt = el('div', { class: 'lw-de-eigen' }, [
      el('p', { class: 'lw-text-leise', text: 'Stelle die sechs Farben einzeln ein: mit dem Farbfeld oder mit einem Hex-Code wie #38291C. Darunter siehst du, wie gut Schrift und Hintergrund zusammen lesbar sind. Gut lesbar ist ein Verhältnis ab 4,5:1.' }),
      el('div', { class: 'lw-de-zeilen' }, zeilen), vorschauBox,
      el('h3', { class: 'lw-de-titel-klein', text: 'Lesbarkeit' }), paare, fehler]);
    ui.dialog({ eingabe: true, titel: 'Eigene Farben', breite: 560, klasse: 'lw-dialog--eigene-farben', inhalt: inhalt, knoepfe: [
      { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
      { text: 'Farben anwenden', art: 'haupt', id: 'ok', aktion: function () {
        var ok = true, neuW = {};
        ROLLEN.forEach(function (r) {
          var h = normHex(felder[r].value);
          if (!h) { felder[r].setAttribute('aria-invalid', 'true'); if (ok) { meldeFehler(ROLLENNAME[r] + ': Das ist kein Farbwert. Schreibe zum Beispiel #38291C.'); felder[r].focus(); } ok = false; }
          else if (nahMahagoni(h)) { felder[r].setAttribute('aria-invalid', 'true'); if (ok) { meldeFehler('Dieses dunkle Weinrot ist in diesem Werkzeug für Sperren reserviert. Wähle bitte einen anderen Ton für ' + ROLLENNAME[r] + '.'); felder[r].focus(); } ok = false; }
          else neuW[r] = h;
        });
        if (!ok) return false;
        var res = anwendenFarben('Eigene Farben', neuW);
        if (danach) danach();
        return res !== false;
      } }] });
    return true;
  }

  /* ---------- Anzeige: Variablen für Tabellen, Links, Fussnoten, Platzhaltertexte … (Regeln in 94-master.css) ---------- */
  var sig = null;
  function setzeAnzeige(doc) {
    var h = document.documentElement, S = h.style, alle = ['bg', 'text', 'ueb', 'akzent', 'flaeche', 'linie', 'leise', 'link', 'kopf'];
    if (!doc || !doc.farben) { h.removeAttribute('data-lw-design'); alle.forEach(function (k) { S.removeProperty('--lw-d-' + k); }); return; }
    var f = vollFarben(doc.farben), leise = f.text;
    [0.6, 0.7, 0.8, 1].some(function (w) { leise = mische(f.text, f.hintergrund, w); return kontrast(leise, f.hintergrund) >= 4.5; });
    var link = [f.akzent, f.ueberschrift, f.text].filter(function (c) { return kontrast(c, f.hintergrund) >= 4.5; })[0] || f.text;
    var werte = { bg: f.hintergrund, text: f.text, ueb: f.ueberschrift, akzent: f.akzent, flaeche: f.flaeche, linie: f.linie, leise: leise, link: link, kopf: leise };
    Object.keys(werte).forEach(function (k) { S.setProperty('--lw-d-' + k, werte[k]); });
    h.setAttribute('data-lw-design', luminanz(f.hintergrund) < 0.2 ? 'dunkel' : 'hell');
  }
  function signatur(doc) { return doc ? JSON.stringify([doc.design || null, doc.farben || null]) : ''; }
  LW.an('doc-geladen', function (d) { sig = signatur(d); setzeAnzeige(d); });
  LW.an('doc-geaendert', function (ev) {
    var d = LW.zustand.doc; setzeAnzeige(d);
    var s = signatur(d);
    if (ev && ev.verlauf) { sig = s; return; }   // Rückgängig und Wiederholen stellen Symbole und Schaubilder selbst wieder her (Leitung, nach Schlussprüfung)
    if (sig !== null && s !== sig) { sig = s; LW.melde('design-geaendert', { name: d && d.design || null }); } else sig = s;
  });

  LW.befehl('design.zeigen', { titel: 'Designs', funktion: 'P4', aktiv: grund, ausfuehren: zeigen });
  LW.befehl('design.anwenden', { titel: 'Design anwenden', aktiv: grund, ausfuehren: function (name) { return name ? anwenden(name) : zeigen(); } });
  LW.befehl('design.entfernen', { titel: 'Design entfernen', aktiv: grund, ausfuehren: entfernen });
  LW.designs = { zeigen: zeigen, anwenden: anwenden, anwendenFarben: anwendenFarben, entfernen: entfernen, plan: plan, kontrast: kontrast, eigeneFarben: eigeneFarben };
  LW.funktionEcht('P4', 'design.zeigen');
})();
