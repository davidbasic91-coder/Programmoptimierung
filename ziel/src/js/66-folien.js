/* == 66-folien.js: Folienformat (P1), Folienlayouts (P3), Foliennummern (P5). Besitzer: Paket D (Etappe 4) ==
   Der Kern rechnet (LW.formatSetzen, LW.layout, LW.layoutAnwenden, LW.folienLayout, Foliennummer zeichnen). Hier: Befehle, Dialoge.
   Nicht gebaut: «auf alle gewählten Folien» (der Seitenstreifen hat keine Mehrfachauswahl). */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui, SVGNS = 'http://www.w3.org/2000/svg';

  /* ---------- F161: Layoutwechsel verliert keinen Inhalt und gibt ihn beim Zurückwechseln zurück ----------
     Der Kern (LW.layoutAnwenden, 06-modell.js) ordnet die Platzhalter über ihren Namen (der Name entspricht dem idx der Vorlage: titel, inhalt, inhalt2), danach über die Rolle.
     Platzhalter mit Inhalt, die das neue Layout nicht kennt, bleiben als freie Textrahmen (nichts geht verloren; leere fallen weg).
     Neu: so ein Rahmen merkt sich in `war`, welcher Platzhalter er war. Wechselt die Folie zurück auf ein Layout mit diesem Platzhalter und ist der dort neu angelegte
     Platzhalter noch leer, tritt der gemerkte Rahmen an seine Stelle (Inhalt wieder im Platzhalter, nicht daneben als freier Rahmen unter einem leeren Platzhalter).
     Das Feld `war` ist nur eine Merkhilfe; ohne es (alte Dokumente, anderer Code) gilt das Verhalten des Kerns. */
  (function () {
    var kern = LW.layoutAnwenden;
    if (typeof kern !== 'function') return;
    function leer(r) { return r.typ === 'text' && !LW.rahmenBloecke(r).some(function (b) { return b.typ !== 'absatz' || LW.textAus(b.html || '').trim(); }); }
    LW.layoutAnwenden = function (doc, seite, layoutId) {
      var vorher = Object.create(null);
      ((seite && seite.rahmen) || []).forEach(function (r) { if (r && r.platzhalter) vorher[r.id] = r.platzhalter; });
      var ok = kern.apply(this, arguments);
      if (!ok || !seite || !Array.isArray(seite.rahmen)) return ok;
      seite.rahmen.forEach(function (r) { if (vorher[r.id] && !r.platzhalter && r.rolle === 'frei') r.war = vorher[r.id]; });
      var lay = LW.layout(doc, layoutId);
      (lay ? lay.rahmen : []).forEach(function (lr) {
        if (!lr.platzhalter) return;
        var i = -1; seite.rahmen.forEach(function (r, n) { if (i < 0 && r.platzhalter === lr.platzhalter) i = n; });
        if (i < 0 || !leer(seite.rahmen[i])) return;
        var fr = seite.rahmen.filter(function (r) { return r.war === lr.platzhalter && !r.platzhalter && r.typ === 'text' && !leer(r); })[0];
        if (!fr) return;
        var ph = seite.rahmen[i];
        fr.platzhalter = ph.platzhalter; fr.rolle = ph.rolle; fr.x = ph.x; fr.y = ph.y; fr.b = ph.b; fr.h = ph.h; delete fr.war;
        seite.rahmen.splice(i, 1);   // der leere Platzhalter weicht dem Rahmen mit Inhalt
      });
      return ok;
    };
  })();

  /* ---------- Sperren ---------- */
  function grund(was) {
    var g = LW.objekte ? LW.objekte.grund() : (LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.');
    if (g !== true) return g;
    if (LW.zustand.doc.art !== 'praesentation') return was + ' gibt es nur bei Präsentationen. Ein Dokument bleibt auf A4 (210 × 297 mm); die Seitenzahl steht in der Fusszeile.';
    return true;
  }
  function gleich(a, b) { return Math.abs(a - b) < 0.05; }
  function zahl(t) { var z = parseFloat(String(t == null ? '' : t).replace(',', '.')); return isFinite(z) ? z : NaN; }
  function mmText(z) { return String(Math.round(z * 100) / 100).replace('.', ','); }

  /* ---------- P1 Folienformat ---------- */
  var FORMATE = [
    { id: 'breit', name: 'Breitbild 16:9', b: LW.FORMATE.praesentation.b, h: LW.FORMATE.praesentation.h },
    { id: 'vier3', name: 'Standard 4:3', b: 254, h: 190.5 },
    { id: 'zehn16', name: 'Breitbild 16:10', b: 254, h: 158.75 },
    { id: 'a4', name: 'A4 quer', b: 297, h: 210 }
  ];
  var MIN_MM = 100, MAX_MM = 1400;
  function formatName(f) {
    for (var i = 0; i < FORMATE.length; i++) if (gleich(FORMATE[i].b, f.b) && gleich(FORMATE[i].h, f.h)) return FORMATE[i].name;
    return 'Eigenes Format';
  }
  /* Im selben Schritt wie formatSetzen: freie Bildrahmen behalten ihr Seitenverhältnis (formatSetzen streckt sonst jeden Rahmen mit der Folie). */
  function aendereFormat(d, b, h) {
    var altB = d.format.b, altH = d.format.h, merk = {};
    function nimm(r) { if (r && r.typ === 'bild') merk[r.id] = { x: r.x, y: r.y, b: r.b, h: r.h }; }
    d.seiten.forEach(function (s) { (s.rahmen || []).forEach(nimm); });
    if (d.master) (d.master.elemente || []).forEach(nimm);
    LW.formatSetzen(d, b, h);
    var fx = d.format.b / altB, fy = d.format.h / altH, s = Math.min(fx, fy);
    if (Math.abs(fx - fy) < 1e-9) return;
    function richte(r) {
      var a = r && merk[r.id]; if (!a) return;
      var nb = LW.rund(a.b * s), nh = LW.rund(a.h * s);
      r.b = nb; r.h = nh;
      r.x = LW.rund((a.x + a.b / 2) * fx - nb / 2); r.y = LW.rund((a.y + a.h / 2) * fy - nh / 2);
    }
    d.seiten.forEach(function (se) { (se.rahmen || []).forEach(richte); });
    if (d.master) (d.master.elemente || []).forEach(richte);
  }
  function dialogFormat() {
    var g = grund('Das Folienformat'); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc, aktuell = { b: doc.format.b, h: doc.format.h };
    var wahl = null;
    FORMATE.forEach(function (f) { if (gleich(f.b, aktuell.b) && gleich(f.h, aktuell.h)) wahl = f.id; });
    if (!wahl) wahl = 'eigen';
    var radios = {}, liste = el('div', { class: 'lw-fo-liste', role: 'radiogroup', 'aria-label': 'Folienformat' });
    function zeile(id, name, sub) {
      var r = el('input', { type: 'radio', name: 'lw-fo-format', value: id, 'data-format': id });
      r.checked = wahl === id; radios[id] = r;
      liste.appendChild(el('label', { class: 'lw-fo-wahl' }, [r, el('span', { class: 'lw-fo-wahl-text' }, [el('span', { text: name }), sub ? el('span', { class: 'lw-text-leise', text: sub }) : null])]));
      return r;
    }
    FORMATE.forEach(function (f) { zeile(f.id, f.name, mmText(f.b) + ' × ' + mmText(f.h) + ' mm'); });
    zeile('eigen', 'Eigenes Format', 'Breite und Höhe selbst bestimmen');
    var fB = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'text', inputmode: 'decimal', value: mmText(aktuell.b), 'aria-label': 'Breite in mm', 'data-feld': 'breite' });
    var fH = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'text', inputmode: 'decimal', value: mmText(aktuell.h), 'aria-label': 'Höhe in mm', 'data-feld': 'hoehe' });
    var fehler = el('p', { class: 'lw-fehlertext', role: 'alert', hidden: '' });
    var vorschau = el('div', { class: 'lw-fo-vorschau-rahmen' }), blatt = el('div', { class: 'lw-fo-vorschau lw-hell', 'aria-hidden': 'true' });
    var masse = el('p', { class: 'lw-text-leise lw-fo-masse', 'aria-live': 'polite' });
    vorschau.appendChild(blatt);
    function werte() {
      if (wahl === 'eigen') return { b: zahl(fB.value), h: zahl(fH.value) };
      var f = FORMATE.filter(function (x) { return x.id === wahl; })[0]; return { b: f.b, h: f.h };
    }
    function zeige() {
      var w = werte(), ok = isFinite(w.b) && isFinite(w.h) && w.b > 0 && w.h > 0;
      var v = ok ? w.b / w.h : 16 / 9, br = v >= 1 ? 120 : 120 * v, ho = v >= 1 ? 120 / v : 120;
      blatt.style.width = br + 'px'; blatt.style.height = ho + 'px';
      masse.textContent = ok ? 'Neu: ' + mmText(w.b) + ' × ' + mmText(w.h) + ' mm (' + formatName(w) + ')' : 'Neu: noch keine gültigen Masse';
    }
    Object.keys(radios).forEach(function (id) {
      radios[id].addEventListener('change', function () {
        if (!radios[id].checked) return;
        wahl = id;
        if (id !== 'eigen') { var f = FORMATE.filter(function (x) { return x.id === id; })[0]; fB.value = mmText(f.b); fH.value = mmText(f.h); }
        fehler.hidden = true; fB.removeAttribute('aria-invalid'); fH.removeAttribute('aria-invalid');
        zeige();
      });
    });
    [fB, fH].forEach(function (f) {
      f.addEventListener('input', function () { wahl = 'eigen'; radios.eigen.checked = true; zeige(); });
    });
    zeige();
    var inhalt = el('div', { class: 'lw-feldgruppe lw-fo' }, [
      el('p', { class: 'lw-fo-aktuell', text: 'Jetzt: ' + mmText(aktuell.b) + ' × ' + mmText(aktuell.h) + ' mm (' + formatName(aktuell) + ')' }),
      el('div', { class: 'lw-fo-zwei' }, [liste, el('div', { class: 'lw-fo-rechts' }, [vorschau, masse])]),
      el('div', { class: 'lw-feld-reihe' }, [
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Breite (mm)' }), fB]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Höhe (mm)' }), fH])]),
      el('p', { class: 'lw-text-leise', text: 'Rahmen, Formen und Texte werden im Verhältnis zur neuen Folie verschoben und gestreckt, die Schriftgrössen bleiben gleich; freie Bilder behalten ihr Seitenverhältnis und werden eingepasst. Erlaubt sind ' + MIN_MM + ' bis ' + MAX_MM + ' mm.' }),
      fehler
    ]);
    function meldeFehler(t, feld) {
      fehler.textContent = t; fehler.hidden = false;
      [fB, fH].forEach(function (x) { x.removeAttribute('aria-invalid'); });
      if (feld) { feld.setAttribute('aria-invalid', 'true'); feld.focus(); }
      return false;
    }
    ui.dialog({ eingabe: true,
      titel: 'Folienformat', breite: 560, klasse: 'lw-dialog--folienformat', inhalt: inhalt,
      knoepfe: [
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
          var w = werte();
          if (!isFinite(w.b)) return meldeFehler('Die Breite ist keine Zahl. Schreibe zum Beispiel 254.', fB);
          if (!isFinite(w.h)) return meldeFehler('Die Höhe ist keine Zahl. Schreibe zum Beispiel 190,5.', fH);
          if (w.b < MIN_MM || w.b > MAX_MM) return meldeFehler('Die Breite muss zwischen ' + MIN_MM + ' und ' + MAX_MM + ' mm liegen.', fB);
          if (w.h < MIN_MM || w.h > MAX_MM) return meldeFehler('Die Höhe muss zwischen ' + MIN_MM + ' und ' + MAX_MM + ' mm liegen.', fH);
          var d0 = LW.zustand.doc;
          if (gleich(w.b, d0.format.b) && gleich(w.h, d0.format.h)) { ui.toast('Das Folienformat ist schon so.', 'hinweis'); return true; }
          return LW.aendern('Folienformat ändern', function (d) { aendereFormat(d, w.b, w.h); }) !== false;
        } }
      ]
    });
    return true;
  }

  /* ---------- A9 Papierformat (Dokument: A4, A3, A2, hoch oder quer) ----------
     Eigener Befehl 'seite.format' und eigener kleiner Dialog statt Erweiterung von «Folienformat»: Das Folienformat lässt freie Masse zu (100 bis 1400 mm) und
     kennt Folien-Vorgaben; ein Dokument braucht nur sechs feste Papiere, und die Sperrgründe der beiden Dokumentarten sind verschieden.
     Für Vorlagen (z. B. «Plakat», Paket B): LW.papierSetzen('A2', 'hoch') -> true, wenn etwas geändert wurde; false bei Sperre, gleichem Format oder unbekanntem Papier.
     Läuft über LW.aendern (ein Rückgängig-Schritt, auch innerhalb einer Transaktion). Rahmen werden im Verhältnis umgerechnet, freie Bilder behalten ihr
     Seitenverhältnis, Haupttextrahmen folgen den Rändern (LW.raenderAnwenden), Abschnitte «quer» tauschen b und h (LW.formatJeSeite). */
  function papierMass(id, ausr) {
    var p = LW.PAPIERE.filter(function (x) { return x.id === id; })[0];
    if (!p) return null;
    return ausr === 'quer' ? { b: p.lang, h: p.kurz } : { b: p.kurz, h: p.lang };
  }
  function papierGrundBefehl() {
    var g = LW.objekte ? LW.objekte.grund() : (LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.');
    return g !== true ? g : LW.papierGrund(LW.zustand.doc);
  }
  LW.papierSetzen = function (papier, ausrichtung) {
    var g = papierGrundBefehl(), m = papierMass(papier, ausrichtung === 'quer' ? 'quer' : 'hoch');
    if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    if (!m) return false;
    var d0 = LW.zustand.doc;
    if (gleich(m.b, d0.format.b) && gleich(m.h, d0.format.h)) return false;
    return LW.aendern('Papierformat ändern', function (d) { aendereFormat(d, m.b, m.h); }) !== false;
  };
  function dialogPapier() {
    var g = papierGrundBefehl(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc, jetzt = LW.papierAktuell(doc), papier = jetzt.papier || 'A4', ausr = jetzt.ausrichtung;
    var pRad = {}, aRad = {};
    function gruppe(titel, liste, wert, ablage, name, bei) {
      var box = el('div', { class: 'lw-fo-liste', role: 'radiogroup', 'aria-label': titel });
      liste.forEach(function (x) {
        var r = el('input', { type: 'radio', name: name, value: x[0], 'data-papier': x[0] });
        r.checked = wert === x[0]; ablage[x[0]] = r;
        r.addEventListener('change', function () { if (r.checked) { bei(x[0]); zeige(); } });
        box.appendChild(el('label', { class: 'lw-fo-wahl' }, [r, el('span', { class: 'lw-fo-wahl-text' }, [el('span', { text: x[1] }), x[2] ? el('span', { class: 'lw-text-leise', text: x[2] }) : null])]));
      });
      return box;
    }
    var vorschau = el('div', { class: 'lw-fo-vorschau-rahmen' }), blatt = el('div', { class: 'lw-fo-vorschau lw-hell', 'aria-hidden': 'true' });
    var masse = el('p', { class: 'lw-text-leise lw-fo-masse', 'aria-live': 'polite' });
    vorschau.appendChild(blatt);
    function zeige() {
      var m = papierMass(papier, ausr), v = m.b / m.h, br = v >= 1 ? 120 : 120 * v, ho = v >= 1 ? 120 / v : 120;
      blatt.style.width = br + 'px'; blatt.style.height = ho + 'px';
      masse.textContent = 'Neu: ' + papier + ' ' + ausr + ' (' + mmText(m.b) + ' × ' + mmText(m.h) + ' mm)';
    }
    var gP = gruppe('Papier', LW.PAPIERE.map(function (p) { return [p.id, p.id, mmText(p.kurz) + ' × ' + mmText(p.lang) + ' mm']; }), papier, pRad, 'lw-papier', function (w) { papier = w; });
    var gA = gruppe('Ausrichtung', [['hoch', 'Hochformat'], ['quer', 'Querformat']], ausr, aRad, 'lw-papier-ausr', function (w) { ausr = w; });
    zeige();
    var inhalt = el('div', { class: 'lw-feldgruppe lw-fo' }, [
      el('p', { class: 'lw-fo-aktuell', text: 'Jetzt: ' + (jetzt.papier ? jetzt.papier + ' ' + jetzt.ausrichtung + ' (' : 'Eigenes Format (') + mmText(doc.format.b) + ' × ' + mmText(doc.format.h) + ' mm)' }),
      el('div', { class: 'lw-fo-zwei' }, [el('div', {}, [gP, gA]), el('div', { class: 'lw-fo-rechts' }, [vorschau, masse])]),
      el('p', { class: 'lw-text-leise', text: 'Die Ränder bleiben, der Satzspiegel passt sich an. Freie Rahmen und Formen werden im Verhältnis verschoben und gestreckt, die Schriftgrössen bleiben gleich; freie Bilder behalten ihr Seitenverhältnis. Abschnitte im Querformat bleiben quer zum gewählten Papier.' })
    ]);
    ui.dialog({ eingabe: true,
      titel: 'Papierformat', breite: 520, klasse: 'lw-dialog--papierformat', inhalt: inhalt,
      knoepfe: [
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
          var m = papierMass(papier, ausr), d0 = LW.zustand.doc;
          if (gleich(m.b, d0.format.b) && gleich(m.h, d0.format.h)) { ui.toast('Das Papierformat ist schon so.', 'hinweis'); return true; }
          return LW.papierSetzen(papier, ausr);
        } }
      ]
    });
    return true;
  }

  /* ---------- P3 Folienlayouts ---------- */
  function svgEl(name, att) { var e = document.createElementNS(SVGNS, name); Object.keys(att || {}).forEach(function (k) { e.setAttribute(k, att[k]); }); return e; }
  function layoutVorschau(doc, id) {
    var lay = LW.layout(doc, id), b = doc.format.b, h = doc.format.h;
    var svg = svgEl('svg', { viewBox: '0 0 ' + b + ' ' + h, class: 'lw-fo-mini lw-hell', 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: b, height: h, class: 'lw-fo-blatt', style: 'fill:' + LW.hintergrund(doc) }));
    (lay ? lay.rahmen : []).forEach(function (r) {
      if (r.x == null) return;
      var titel = r.rolle === 'titel';
      svg.appendChild(svgEl('rect', { x: r.x, y: r.y, width: r.b, height: r.h, rx: Math.min(r.b, r.h) * 0.04, class: titel ? 'lw-fo-titel' : 'lw-fo-inhalt' }));
      if (titel) svg.appendChild(svgEl('rect', { x: r.x + r.b * 0.05, y: r.y + r.h * 0.38, width: r.b * 0.5, height: Math.max(1, r.h * 0.24), class: 'lw-fo-strich' }));
      else for (var i = 0; i < 3; i++) if ((i + 1) * r.h / 5 + r.h * 0.1 < r.h) svg.appendChild(svgEl('rect', { x: r.x + r.b * 0.06, y: r.y + r.h * (0.12 + i * 0.2), width: r.b * (0.8 - i * 0.12), height: Math.max(1, Math.min(r.h, h) * 0.04), class: 'lw-fo-strich' }));
    });
    return svg;
  }
  function seiteMitLayout() { var s = LW.seite(LW.zustand.seitenId); return s || null; }
  function zuruecksetzen() {
    var g = grund('Folienlayouts'); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    LW.editor.syncAusDom();
    var s = seiteMitLayout();
    if (!s) { ui.toast('Wähle zuerst eine Folie.', 'hinweis'); return false; }
    var id = s.layout, sid = s.id;
    var viele = LW.seitenWahl ? LW.seitenWahl() : [];
    if (viele.length > 1 && viele.indexOf(sid) >= 0) {   // mehrere gewählte Folien: jede auf ihr eigenes Layout zurück, ein Schritt
      var okV = LW.aendern('Layout für ' + viele.length + ' Folien zurücksetzen', function (d) {
        viele.forEach(function (x) { var f = LW.seite(x); if (f && LW.LAYOUTS[f.layout] && LW.LAYOUTS[f.layout].fuer === 'praesentation') LW.layoutAnwenden(d, f, f.layout); });
      }, { seiten: viele });
      ui.toast(okV ? 'Die Platzhalter der ' + viele.length + ' gewählten Folien stehen wieder an den Stellen ihres Layouts. Der Inhalt ist geblieben.' : 'Die Platzhalter der gewählten Folien stehen schon an ihrer Stelle.', okV ? 'ok' : 'hinweis');
      return !!okV;
    }
    if (!id || !LW.LAYOUTS[id] || LW.LAYOUTS[id].fuer !== 'praesentation') { ui.toast('Diese Folie hat kein Layout, auf das sie sich zurücksetzen liesse. Wähle ein Layout aus der Galerie.', 'hinweis'); return false; }
    var ok = LW.aendern('Layout zurücksetzen', function (d) { LW.layoutAnwenden(d, LW.seite(sid), id); }, { seiten: [sid] });
    if (!ok) { ui.toast('Die Platzhalter dieser Folie stehen schon an ihrer Stelle.', 'hinweis'); return false; }
    ui.toast('Platzhalter stehen wieder an den Stellen des Layouts «' + LW.LAYOUTS[id].name + '». Der Inhalt ist geblieben.', 'ok');
    return true;
  }
  function dialogLayouts() {
    var g = grund('Folienlayouts'); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    LW.editor.syncAusDom();
    var doc = LW.zustand.doc, s = seiteMitLayout(); if (!s) { ui.toast('Wähle zuerst eine Folie.', 'hinweis'); return false; }
    var viele = LW.seitenWahl ? LW.seitenWahl() : []; if (viele.length < 2 || viele.indexOf(s.id) < 0) viele = null;
    var sid = s.id, aktuell = s.layout, liste = LW.layoutListe(doc), wahl = LW.LAYOUTS[aktuell] && LW.LAYOUTS[aktuell].fuer === 'praesentation' ? aktuell : liste[0].id;
    var karten = [], dlg;
    var gitter = el('div', { class: 'lw-fo-galerie', role: 'group', 'aria-label': 'Layouts' });
    function markiere(i, fokus) {
      wahl = liste[i].id;
      karten.forEach(function (k, n) { k.setAttribute('aria-pressed', n === i ? 'true' : 'false'); k.tabIndex = n === i ? 0 : -1; });
      if (fokus) karten[i].focus();
    }
    function anwenden() {
      var id = wahl, ok = LW.folienLayout(viele || sid, id);
      if (viele) { ui.toast(ok ? 'Layout «' + LW.LAYOUTS[id].name + '» auf ' + viele.length + ' Folien angewendet.' : 'Die gewählten Folien haben dieses Layout schon.', ok ? 'ok' : 'hinweis'); return true; }
      if (!ok && id === aktuell) { ui.toast('Die Folie hat dieses Layout schon. Mit «Layout zurücksetzen» setzt du die Platzhalter an ihre Stelle.', 'hinweis'); return true; }
      return ok !== false;
    }
    liste.forEach(function (k, i) {
      var b = el('button', { type: 'button', class: 'lw-fo-karte lw-w lw-wahlkarte', 'data-layout': k.id, 'aria-pressed': 'false', 'aria-label': 'Layout «' + k.name + '»' + (k.id === aktuell ? ' (aktuell)' : '') },
        [layoutVorschau(doc, k.id), el('span', { class: 'lw-fo-karte-name', text: k.name }), k.id === aktuell ? el('span', { class: 'lw-zaehlmarke', text: 'aktuell' }) : null]);
      b.addEventListener('click', function () { markiere(i, false); });
      b.addEventListener('dblclick', function () { markiere(i, false); if (anwenden()) dlg.schliessen(); });
      b.addEventListener('keydown', function (e) {
        var spalten = Math.max(1, Math.round(gitter.clientWidth / (b.offsetWidth || 1))) || 3, n = i;
        if (e.key === 'ArrowRight') n = Math.min(liste.length - 1, i + 1);
        else if (e.key === 'ArrowLeft') n = Math.max(0, i - 1);
        else if (e.key === 'ArrowDown') n = Math.min(liste.length - 1, i + spalten);
        else if (e.key === 'ArrowUp') n = Math.max(0, i - spalten);
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = liste.length - 1;
        else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); markiere(i, false); if (anwenden()) dlg.schliessen(); return; }
        else return;
        e.preventDefault(); e.stopPropagation(); markiere(n, true);
      });
      karten.push(b); gitter.appendChild(b);
    });
    markiere(Math.max(0, liste.map(function (k) { return k.id; }).indexOf(wahl)), false);
    var inhalt = el('div', { class: 'lw-feldgruppe lw-fo' }, [
      viele ? el('p', { class: 'lw-fo-viele', text: 'Gilt für die ' + viele.length + ' gewählten Folien.' }) : null,
      el('p', { class: 'lw-text-leise', text: 'Die Vorschauen zeigen die Platzhalter so, wie sie in dieser Präsentation liegen (mit den Änderungen des Folienmasters). Pfeiltasten wählen, Enter wendet an. Der Inhalt der Folie bleibt.' }),
      gitter
    ]);
    dlg = ui.dialog({ eingabe: true,
      titel: 'Folienlayouts', breite: 640, klasse: 'lw-dialog--folienlayout', inhalt: inhalt, ohneEnter: false,
      knoepfe: [
        { text: 'Layout zurücksetzen', art: 'ghost', id: 'zuruecksetzen', aktion: function () { dlg.schliessen(); zuruecksetzen(); return false; } },
        { text: 'Neue Folie mit diesem Layout', art: 'ghost', id: 'neu', aktion: function () { var id = wahl; dlg.schliessen(); LW.fuehreAus('seite.neu', id); return false; } },
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Auf diese Folie anwenden', art: 'haupt', id: 'ok', aktion: anwenden }
      ]
    });
    setTimeout(function () { var k = karten.filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; })[0]; if (k && !dlg.el.contains(document.activeElement)) k.focus(); }, 0);
    return true;
  }

  /* ---------- P5 Foliennummern ---------- */
  var ORTE = [['ur', 'Unten rechts'], ['um', 'Unten in der Mitte'], ['ul', 'Unten links']];
  var FORMEN = [['n', '3'], ['n/N', '3 / 12'], ['Folie n', 'Folie 3']];
  function nummerBeispiel(form, n, N) { return form === 'n/N' ? n + ' / ' + N : form === 'Folie n' ? 'Folie ' + n : String(n); }
  function dialogNummern() {
    var g = grund('Foliennummern'); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc, f = doc.foliennummer || {}, N = doc.seiten.length, n = Math.min(3, N);
    var fAn = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'an' }); fAn.checked = !!f.an;
    var fErste = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'erste' }); fErste.checked = !!f.ersteAuslassen;
    var fOrt = el('select', { class: 'lw-auswahl', 'aria-label': 'Ort', 'data-feld': 'ort' }, ORTE.map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
    fOrt.value = ORTE.some(function (o) { return o[0] === f.ort; }) ? f.ort : 'ur';
    var fForm = el('select', { class: 'lw-auswahl', 'aria-label': 'Form', 'data-feld': 'form' }, FORMEN.map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
    fForm.value = FORMEN.some(function (o) { return o[0] === f.form; }) ? f.form : 'n';
    var text = el('span', { class: 'lw-fo-nr-text', 'data-ort': fOrt.value }), blatt = el('div', { class: 'lw-fo-vorschau lw-fo-vorschau--nr lw-hell', 'aria-hidden': 'true' }, [text]);
    var satz = el('p', { class: 'lw-text-leise', 'aria-live': 'polite' });
    function zeige() {
      var t = nummerBeispiel(fForm.value, n, N);
      text.textContent = fAn.checked ? t : ''; text.setAttribute('data-ort', fOrt.value);
      satz.textContent = !fAn.checked ? 'Die Folien haben keine Nummer.' : 'Beispiel für Folie ' + n + ' von ' + N + ': «' + t + '»' + (fErste.checked ? '. Auf der ersten Folie steht keine Nummer.' : '.');
      [fErste, fOrt, fForm].forEach(function (x) { x.disabled = !fAn.checked; });
    }
    [fAn, fErste, fOrt, fForm].forEach(function (x) { x.addEventListener('change', zeige); });
    zeige();
    var inhalt = el('div', { class: 'lw-feldgruppe lw-fo' }, [
      el('label', { class: 'lw-schalter-zeile' }, [fAn, 'Foliennummern zeigen']),
      el('label', { class: 'lw-schalter-zeile' }, [fErste, 'Auf der ersten Folie nicht zeigen']),
      el('div', { class: 'lw-feld-reihe' }, [
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Ort' }), fOrt]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Form' }), fForm])]),
      el('div', { class: 'lw-fo-rechts' }, [blatt, satz])
    ]);
    ui.dialog({ eingabe: true,
      titel: 'Foliennummern', breite: 480, klasse: 'lw-dialog--foliennummern', inhalt: inhalt,
      knoepfe: [
        { text: 'Abbrechen', art: 'ghost', id: 'abbrechen' },
        { text: 'Übernehmen', art: 'haupt', id: 'ok', aktion: function () {
          var neu = { an: fAn.checked, ersteAuslassen: fErste.checked, ort: fOrt.value, form: fForm.value };
          var alt = LW.zustand.doc.foliennummer;
          if (alt && alt.an === neu.an && !!alt.ersteAuslassen === neu.ersteAuslassen && alt.ort === neu.ort && alt.form === neu.form) return true;
          if (!alt && !neu.an) return true;
          return LW.aendern('Foliennummern ändern', function (d) { d.foliennummer = neu; }) !== false;
        } }
      ]
    });
    return true;
  }

  /* ---------- Befehle ---------- */
  LW.befehl('folien.format', { titel: 'Folienformat', funktion: 'P1', aktiv: function () { return grund('Das Folienformat'); }, ausfuehren: function () { return dialogFormat(); } });
  LW.befehl('seite.format', { titel: 'Papierformat', aktiv: function () { return papierGrundBefehl(); }, ausfuehren: function () { return dialogPapier(); } });
  LW.befehl('folien.layout', { titel: 'Folienlayouts', funktion: 'P3', aktiv: function () { return grund('Folienlayouts'); }, ausfuehren: function () { return dialogLayouts(); } });
  LW.befehl('folien.layout-zuruecksetzen', { titel: 'Layout der Folie zurücksetzen', aktiv: function () { return grund('Folienlayouts'); }, ausfuehren: function () { return zuruecksetzen(); } });
  LW.befehl('folien.nummern', { titel: 'Foliennummern', funktion: 'P5', aktiv: function () { return grund('Foliennummern'); }, ausfuehren: function () { return dialogNummern(); } });

  LW.folien = { formate: FORMATE, formatAendern: function (b, h) { return LW.aendern('Folienformat ändern', function (d) { aendereFormat(d, b, h); }); }, layoutZuruecksetzen: zuruecksetzen };
  /* «Echt» erst, wenn der Test es belegt (tests/test_folien.py). */
  LW.funktionEcht('P1', 'folien.format');
  LW.funktionEcht('P3', 'folien.layout');
  LW.funktionEcht('P5', 'folien.nummern');
})();
