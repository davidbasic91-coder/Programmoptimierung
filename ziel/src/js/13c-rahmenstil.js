/* == 13c-rahmenstil.js: Rahmen gestalten (Füllung, Kontur, Ecken, Deckkraft, Innenabstand, senkrecht, Bildlage). Runde 6, Besitzer: Rahmen-Gestaltung ==
   Vertrag: pruefung/lernpfad/VERTRAG.md (rahmen.stil, rahmen.einpassen, rahmen.bildlage). Gezeichnet wird in 10-editor.js (E.stilCss / E.stilAnwenden).
   Befehle: rahmen.gestalten (Dialog, Live-Vorschau, Abbrechen stellt zurück), rahmen.stil-kopieren, rahmen.stil-einfuegen, rahmen.stil-entfernen.
   LW.rahmenStil.panelTeil(rahmen) -> kompakter DOM-Block für das rechte Panel (Füllung, Kontur, Radius, Deckkraft).
   Zahlenfelder: Fokus bleibt beim Tippen (nichts wird neu gebaut, nur das Blatt als Vorschau gesetzt); Pfeil hoch/runter in festen Schritten, Umschalt = grob.
   Ändert nur Text- und Bildrahmen (Rahmen mit Feldern sind Textrahmen); Formen haben eigene Füllung/Linie (form.eigenschaften). ES5. */
(function () {
  'use strict';
  var LW = window.LW, el = LW.ui.el, ui = LW.ui, O = LW.objekte, E = LW.editor;
  LW.felder.registriereRahmen(['stil', 'einpassen', 'bildlage']);   // Standardfelder dieses Moduls: gelten für die Bildwerkzeuge (60-bilder.js) nicht als Fremddaten (F1)
  var R = LW.rahmenStil = {};
  var ablage = null;   // kopierte Gestaltung: { stil, einpassen, bildlage, bild }

  function brauchbar(r) { return !!r && (r.typ === 'text' || r.typ === 'bild'); }
  function liste() { return O.gewaehlteRahmen().filter(brauchbar); }
  function aktiv() {
    var g = O.grund(); if (g !== true) return g;
    return liste().length ? true : 'Wähle zuerst einen Text- oder Bildrahmen: Klicke ihn an, oder drücke Esc in einem Textrahmen.';
  }
  function kopie(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function zahlAus(wert, vorgabe) { var z = parseFloat(String(wert).replace(',', '.')); return isFinite(z) ? z : vorgabe; }
  function rund(z) { return Math.round(z * 1000) / 1000; }
  function hexOk(s) { return typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s); }
  function domZu(id) {   // Rahmen-Elemente im Blatt (nicht die Master-Kopien)
    return Array.prototype.slice.call(document.querySelectorAll('.lw-rahmen[data-rahmen]')).filter(function (e) { return e.getAttribute('data-rahmen') === id; });
  }
  function leer(v) {   // 0, [0,0,0,0], null
    return v == null || (Array.isArray(v) ? v.every(function (x) { return !(+x > 0); }) : !(+v > 0));
  }

  /* ---------- Bausteine: Zahlenfeld mit Pfeiltasten, Farbwahl ---------- */
  /* opt: { name, wert, min, max, step, grob, beiEingabe, leerOk } -> { el, input, hole(), setze(z) } */
  function zahl(opt) {
    var i = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', step: String(opt.step || 1), min: String(opt.min), max: String(opt.max), 'aria-label': opt.name, inputmode: 'decimal' });
    i.value = opt.wert == null ? '' : String(rund(opt.wert));
    if (opt.wert == null) i.placeholder = 'verschieden';
    function klemme(z) { return rund(Math.max(opt.min, Math.min(opt.max, z))); }
    i.addEventListener('input', function () { if (opt.beiEingabe) opt.beiEingabe(); });   // nur melden, nichts neu bauen: der Fokus bleibt
    i.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault(); e.stopPropagation();   // die Pfeile gehören dem Feld, nicht dem gewählten Objekt
      var s = (e.shiftKey ? (opt.grob || (opt.step || 1) * 10) : (opt.step || 1)) * (e.key === 'ArrowUp' ? 1 : -1);
      var z = zahlAus(i.value, null), basis = z == null ? (opt.start != null ? opt.start : opt.min) : z;
      i.value = String(klemme(basis + s));
      if (opt.beiEingabe) opt.beiEingabe();
    });
    i.addEventListener('change', function () { var z = zahlAus(i.value, null); if (z != null) { i.value = String(klemme(z)); if (opt.beiEingabe) opt.beiEingabe(); } });
    var label = el('label', { class: 'lw-feld' }, [el('span', { text: opt.name }), i]);
    return { el: label, input: i, hole: function () { return zahlAus(i.value, null); }, setze: function (z) { i.value = z == null ? '' : String(rund(z)); } };
  }

  /* wert: '#RRGGBB' | null (keine) | undefined (verschiedene Werte). Gibt { el, hole(), setze(w) } */
  function farbe(titel, start, mitKeine, doc, beiAenderung) {
    var wert = start, knoepfe = [];
    var beschr = el('span', { class: 'lw-text-leise lw-farbwahl-wert', 'aria-live': 'polite' });
    var eigen = el('input', { type: 'color', class: 'lw-rs-eigen', 'aria-label': titel + ': eigene Farbe wählen', title: 'Eigene Farbe' });
    function rollenName(w) { var f = (doc && doc.farben) || {}; for (var i = 0; i < LW.FARBROLLEN.length; i++) if (LW.farbe(doc, '@' + LW.FARBROLLEN[i][0], null) === w) return LW.FARBROLLEN[i][1]; return null; }
    function zeige() {
      knoepfe.forEach(function (k) { k.b.setAttribute('aria-pressed', k.w === wert && wert !== undefined ? 'true' : 'false'); });
      beschr.textContent = wert === undefined ? 'Verschiedene Werte' : wert === null ? 'Keine' : (rollenName(wert) ? rollenName(wert) + ' (' + wert + ')' : wert);
      if (hexOk(wert)) eigen.value = wert.toLowerCase();
    }
    function setze(w, melde) { wert = w; zeige(); if (melde && beiAenderung) beiAenderung(); }
    function knopf(w, name, f) {
      var b = el('button', { type: 'button', class: 'lw-farbknopf' + (f ? '' : ' lw-farbknopf--keine'), title: name, 'aria-label': titel + ': ' + name, 'aria-pressed': 'false',
        style: f ? { background: f } : {}, on: { click: function () { setze(w, true); } } });
      if (!f) b.textContent = '×';
      knoepfe.push({ b: b, w: w }); return b;
    }
    var gesehen = {}, rollen = [];
    LW.FARBROLLEN.forEach(function (x) { var h = LW.farbe(doc, '@' + x[0], null); if (h && !gesehen[h]) { gesehen[h] = true; rollen.push(knopf(h, x[1] + ' (Dokumentfarbe)', h)); } });
    var pal = (LW.formen && LW.formen.PALETTE) || ['#FFFFFF', '#E4E2DF', '#A8A39E', '#6B6761', '#3A3733', '#000000', '#1F5F8B', '#3E7CB1', '#2E7D6B', '#6B8E23', '#5B4B8A', '#8A5A9A'];
    var feste = pal.map(function (c) { return knopf(c.toUpperCase(), c, c); });
    eigen.addEventListener('input', function () { setze(eigen.value.toUpperCase(), true); });
    var reihe1 = el('div', { class: 'lw-farbreihe', role: 'group', 'aria-label': titel + ': Farben des Dokuments' }, (mitKeine ? [knopf(null, 'keine', null)] : []).concat(rollen));
    var reihe2 = el('div', { class: 'lw-farbreihe', role: 'group', 'aria-label': titel + ': feste Farben' }, feste.concat([eigen]));
    zeige();
    return { el: el('div', { class: 'lw-feld lw-farbwahl' }, [el('span', { text: titel }), reihe1, reihe2, beschr]), hole: function () { return wert; }, setze: function (w) { setze(w, false); } };
  }

  /* ---------- Werte lesen und schreiben ---------- */
  function startWerte(l) {   // gemeinsame Werte der Auswahl; verschieden = undefined
    if (LW.rahmenMitFormat) l = l.map(function (r) { return LW.rahmenMitFormat(LW.zustand.doc, r); });   // Runde 7 (NF-03): zeigt die Werte des Objektformats
    function gl(fn) { var a = JSON.stringify(fn(l[0])); return l.every(function (r) { return JSON.stringify(fn(r)) === a; }) ? fn(l[0]) : undefined; }
    var st = function (r) { return r.stil && typeof r.stil === 'object' ? r.stil : {}; };
    var bilder = l.filter(function (r) { return r.typ === 'bild'; }), texte = l.filter(function (r) { return r.typ === 'text'; });
    return {
      fuellung: gl(function (r) { return st(r).fuellung || null; }),
      kontur: gl(function (r) { var k = st(r).kontur; return k && hexOk(k.farbe) ? { farbe: k.farbe.toUpperCase(), breite: +k.breite || 0, art: k.art || 'voll' } : null; }),
      radius: gl(function (r) { return st(r).radius == null ? 0 : st(r).radius; }),
      deckkraft: gl(function (r) { return st(r).deckkraft == null ? 1 : +st(r).deckkraft; }),
      innen: texte.length ? (texte.length === l.length ? gl(function (r) { return st(r).innen == null ? 0 : st(r).innen; }) : undefined) : null,
      vertikal: texte.length ? gl(function (r) { return st(r).vertikal || 'oben'; }) : null,
      einpassen: bilder.length ? (function () { var a = bilder[0].einpassen || 'strecken'; return bilder.every(function (r) { return (r.einpassen || 'strecken') === a; }) ? a : undefined; })() : null,
      bildlage: bilder.length ? (function () { var a = bilder[0].bildlage || { x: 0.5, y: 0.5 }; return bilder.every(function (r) { var b = r.bildlage || { x: 0.5, y: 0.5 }; return b.x === a.x && b.y === a.y; }) ? a : undefined; })() : null,
      hatText: texte.length > 0, hatBild: bilder.length > 0
    };
  }
  /* w: nur die berührten Gruppen; schreibt in einen Rahmen (Kopie oder Modellobjekt) */
  function schreibe(r, w) {
    var s = r.stil && typeof r.stil === 'object' ? r.stil : {};
    if ('fuellung' in w) { if (w.fuellung) s.fuellung = w.fuellung; else delete s.fuellung; }
    if ('kontur' in w) { if (w.kontur) s.kontur = { farbe: w.kontur.farbe, breite: w.kontur.breite, art: w.kontur.art }; else delete s.kontur; }
    if ('radius' in w) { if (leer(w.radius)) delete s.radius; else s.radius = kopie(w.radius); }
    if ('deckkraft' in w) { if (w.deckkraft >= 1) delete s.deckkraft; else s.deckkraft = Math.max(0, w.deckkraft); }
    if (r.typ === 'text') {
      if ('innen' in w) { if (leer(w.innen)) delete s.innen; else s.innen = kopie(w.innen); }
      if ('vertikal' in w) { if (w.vertikal === 'mitte' || w.vertikal === 'unten') s.vertikal = w.vertikal; else delete s.vertikal; }
    }
    if (r.typ === 'bild') {
      if ('einpassen' in w) { if (w.einpassen === 'einpassen' || w.einpassen === 'fuellen') r.einpassen = w.einpassen; else delete r.einpassen; }
      if ('bildlage' in w) { if (w.bildlage && (w.bildlage.x !== 0.5 || w.bildlage.y !== 0.5)) r.bildlage = { x: w.bildlage.x, y: w.bildlage.y }; else delete r.bildlage; }
    }
    /* Runde 7 (NF-03): Hat der Rahmen ein Objektformat, das ein Feld setzt, muss «keine» / «0» als eigener Wert stehen bleiben (sonst käme der Wert des Formats zurück) */
    var fw = r.objektformat && LW.objektformatWerte ? LW.objektformatWerte(LW.zustand.doc, r.objektformat) : null;
    if (fw) {
      if ('fuellung' in w && !w.fuellung && 'fuellung' in fw) s.fuellung = '';
      if ('kontur' in w && !w.kontur && ('konturFarbe' in fw || 'konturBreite' in fw)) s.kontur = { farbe: '', breite: 0, art: 'voll' };
      if ('radius' in w && leer(w.radius) && 'radius' in fw) s.radius = 0;
      if ('deckkraft' in w && w.deckkraft >= 1 && 'deckkraft' in fw) s.deckkraft = 1;
      if (r.typ === 'text') {
        if ('innen' in w && leer(w.innen) && 'innen' in fw) s.innen = 0;
        if ('vertikal' in w && w.vertikal === 'oben' && 'vertikal' in fw) s.vertikal = 'oben';
      }
      if (r.typ === 'bild' && 'einpassen' in w && !(w.einpassen === 'einpassen' || w.einpassen === 'fuellen') && 'einpassen' in fw) r.einpassen = 'strecken';
    }
    if (Object.keys(s).length) r.stil = s; else delete r.stil;
  }

  /* Regler mit Zahlenfeld daneben (B7): Zahl tippen + Enter oder Feld verlassen setzt den Regler (Grenzen und Schritt wie beim Regler, Zahl ausserhalb wird auf die Grenze gesetzt); Regler bewegt -> Zahl folgt. */
  function mitZahl(regler, einheit) {
    var min = parseFloat(regler.min), max = parseFloat(regler.max), st = parseFloat(regler.step) || 1;
    var z = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: String(min), max: String(max), step: String(st), 'aria-label': regler.getAttribute('aria-label'), inputmode: 'decimal', style: 'width:64px;flex:none' });
    var feld = el('span', { class: 'lw-feld-reihe', style: 'display:flex;align-items:center;gap:8px' }, [regler, z].concat(einheit ? [el('span', { class: 'lw-text-leise', text: einheit })] : []));
    regler.style.flex = '1'; regler.style.minWidth = '0';
    function zeige() { z.value = String(Math.round(parseFloat(regler.value) * 1000) / 1000); }
    function uebernehme() {
      var v = parseFloat(String(z.value).replace(',', '.'));
      if (!isFinite(v)) { zeige(); return; }
      v = Math.max(min, Math.min(max, v)); v = min + Math.round((v - min) / st) * st; v = Math.round(v * 1000) / 1000;
      if (parseFloat(regler.value) !== v) { regler.value = String(v); regler.dispatchEvent(new Event('input', { bubbles: true })); regler.dispatchEvent(new Event('change', { bubbles: true })); }
      zeige();
    }
    regler.addEventListener('input', zeige);
    z.addEventListener('change', uebernehme);
    z.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); uebernehme(); } });
    zeige();
    return { el: feld, zahl: z };
  }

  /* ---------- Dialog «Rahmen gestalten» ---------- */
  function dialog() {
    var g = aktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var l = liste(), doc = LW.zustand.doc, ids = l.map(function (r) { return r.id; });
    var original = l.map(function (r) { return kopie(r); });   // für «Abbrechen»
    var S = startWerte(l), B = {}, fertig = false;
    var mehrere = l.length > 1;

    function vorschau() {   // Blatt zeigt die Werte sofort; das Modell bleibt unberührt
      var w = sammle();
      l.forEach(function (r, k) {
        var c = kopie(original[k]); schreibe(c, w);
        domZu(r.id).forEach(function (e) { E.stilAnwenden(e, c, doc, true); });
      });
    }
    function zuruecksetzen() { original.forEach(function (r) { domZu(r.id).forEach(function (e) { E.stilAnwenden(e, r, doc, true); }); }); }
    function beruehre(k) { B[k] = true; vorschau(); }

    /* Füllung */
    var fFuell = farbe('Füllung', S.fuellung, true, doc, function () { beruehre('fuellung'); });

    /* Kontur */
    var k0 = S.kontur === undefined ? null : S.kontur;
    var fKonturFarbe = farbe('Konturfarbe', S.kontur === undefined ? undefined : (k0 ? k0.farbe : null), true, doc, function () {
      if (fKonturFarbe.hole() && !(kBreite.hole() > 0)) kBreite.setze(1);   // Farbe gewählt, aber Breite 0: sichtbar machen
      beruehre('kontur');
    });
    var kBreite = zahl({ name: 'Breite (pt)', wert: S.kontur === undefined ? null : (k0 ? k0.breite : 0), min: 0, max: 30, step: 0.25, grob: 1, start: 0, beiEingabe: function () { beruehre('kontur'); } });
    var kArt = el('select', { class: 'lw-auswahl', 'aria-label': 'Art der Kontur', on: { change: function () { beruehre('kontur'); } } }, [
      el('option', { value: 'voll', text: 'Durchgezogen' }), el('option', { value: 'gestrichelt', text: 'Gestrichelt' }), el('option', { value: 'gepunktet', text: 'Gepunktet' })]);
    kArt.value = k0 ? k0.art : 'voll';

    /* vier Werte (Radius, Innenabstand) */
    function vier(titel, start, max, namen, key, nur) {
      var einzeln = Array.isArray(start), a = einzeln ? start : [start, start, start, start];
      var eins = zahl({ name: titel, wert: start === undefined ? null : (einzeln ? a[0] : start), min: 0, max: max, step: 0.5, grob: 5, start: 0, beiEingabe: function () { beruehre(key); } });
      var vier4 = namen.map(function (n, i) { return zahl({ name: n, wert: start === undefined ? null : a[i], min: 0, max: max, step: 0.5, grob: 5, start: 0, beiEingabe: function () { beruehre(key); } }); });
      var schalter = el('input', { type: 'checkbox', class: 'lw-schalter', on: { change: function () {
        if (schalter.checked) { var z = eins.hole(); vier4.forEach(function (f) { if (f.hole() == null) f.setze(z == null ? 0 : z); }); }
        else { var z2 = vier4[0].hole(); eins.setze(z2 == null ? 0 : z2); }
        zeige(); beruehre(key);
      } } });
      schalter.checked = einzeln;
      var einsEl = el('div', { class: 'lw-feld-reihe' }, [eins.el]), vierEl = el('div', { class: 'lw-rs-vier' }, vier4.map(function (f) { return f.el; }));
      function zeige() { einsEl.hidden = schalter.checked; vierEl.hidden = !schalter.checked; }
      zeige();
      return { el: el('div', { class: 'lw-feld-spalte' }, [einsEl, vierEl, el('label', { class: 'lw-schalter-zeile' }, [schalter, 'Vier Werte einzeln'])]),
        hole: function () {
          if (schalter.checked) return vier4.map(function (f, i) { var z = f.hole(); return z == null ? (a[i] || 0) : z; });
          var z = eins.hole(); return z == null ? 0 : z;
        } };
    }
    var vRadius = vier('Eckenradius (mm)', S.radius, 100, ['Oben links', 'Oben rechts', 'Unten rechts', 'Unten links'], 'radius');
    var vInnen = S.innen === null ? null : vier('Innenabstand (mm)', S.innen, 100, ['Oben', 'Rechts', 'Unten', 'Links'], 'innen');

    /* Deckkraft */
    var fDeck = zahl({ name: 'Deckkraft (%)', wert: S.deckkraft === undefined ? null : S.deckkraft * 100, min: 0, max: 100, step: 1, grob: 10, start: 100, beiEingabe: function () { beruehre('deckkraft'); } });

    /* senkrecht */
    var selVert = null;
    if (S.vertikal !== null) {
      selVert = el('select', { class: 'lw-auswahl', 'aria-label': 'Senkrechte Ausrichtung des Textes', on: { change: function () { beruehre('vertikal'); } } },
        (S.vertikal === undefined ? [el('option', { value: '', text: 'Verschieden' })] : []).concat([el('option', { value: 'oben', text: 'Oben' }), el('option', { value: 'mitte', text: 'Mitte' }), el('option', { value: 'unten', text: 'Unten' })]));
      selVert.value = S.vertikal === undefined ? '' : S.vertikal;
    }

    /* Bild */
    var selEin = null, sx = null, sy = null, lageInfo = null, sxZ = null, syZ = null;
    if (S.einpassen !== null) {
      var lage0 = S.bildlage || { x: 0.5, y: 0.5 };
      selEin = el('select', { class: 'lw-auswahl', 'aria-label': 'Bild im Rahmen', on: { change: function () { lageAn(); beruehre('einpassen'); } } },
        (S.einpassen === undefined ? [el('option', { value: '', text: 'Verschieden' })] : []).concat([
          el('option', { value: 'strecken', text: 'Strecken (füllt den Rahmen, kann verzerren)' }),
          el('option', { value: 'einpassen', text: 'Einpassen (ganzes Bild sichtbar)' }),
          el('option', { value: 'fuellen', text: 'Füllen (Rahmen voll, Bild wird beschnitten)' })]));
      selEin.value = S.einpassen === undefined ? '' : S.einpassen;
      var rs = function (name, v) { return el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(v * 100)), 'aria-label': name, class: 'lw-rs-schieber', on: { input: function () { beruehre('bildlage'); } } }); };
      sx = rs('Ausschnitt waagerecht', lage0.x); sy = rs('Ausschnitt senkrecht', lage0.y); sxZ = mitZahl(sx, '%'); syZ = mitZahl(sy, '%');
      lageInfo = el('p', { class: 'lw-text-leise', text: 'Der Ausschnitt gilt nur bei «Füllen».' });
    }
    function lageAn() { if (!sx) return; var ok = selEin.value === 'fuellen'; sx.disabled = !ok; sy.disabled = !ok; sxZ.zahl.disabled = !ok; syZ.zahl.disabled = !ok; lageInfo.hidden = ok; }
    if (sx) lageAn();

    function sammle() {   // nur berührte Gruppen
      var w = {};
      if (B.fuellung) w.fuellung = fFuell.hole() || null;
      if (B.kontur) {
        var f = fKonturFarbe.hole();
        w.kontur = f ? { farbe: f, breite: Math.max(0, kBreite.hole() == null ? (k0 ? k0.breite : 1) : kBreite.hole()), art: kArt.value || 'voll' } : null;
      }
      if (B.radius) w.radius = vRadius.hole();
      if (B.deckkraft) { var d = fDeck.hole(); w.deckkraft = d == null ? 1 : Math.max(0, Math.min(100, d)) / 100; }
      if (B.innen && vInnen) w.innen = vInnen.hole();
      if (B.vertikal && selVert && selVert.value) w.vertikal = selVert.value;
      if (B.einpassen && selEin && selEin.value) w.einpassen = selEin.value;
      if (B.bildlage && sx) w.bildlage = { x: Math.round(+sx.value) / 100, y: Math.round(+sy.value) / 100 };
      return w;
    }

    function gruppe(titel, kinder) { return el('section', { class: 'lw-rs-gruppe' }, [el('h3', { text: titel })].concat(kinder)); }
    var teile = [
      el('p', { class: 'lw-text-leise', text: mehrere ? 'Die Werte gelten für alle ' + l.length + ' gewählten Rahmen. Was du nicht änderst, bleibt, wie es ist.' : 'Gestaltung des gewählten Rahmens. Masse und Lage bleiben, wie sie sind.' }),
      gruppe('Füllung', [fFuell.el]),
      gruppe('Kontur', [fKonturFarbe.el, el('div', { class: 'lw-feld-reihe' }, [kBreite.el, el('label', { class: 'lw-feld' }, [el('span', { text: 'Art' }), kArt])])]),
      gruppe('Ecken und Deckkraft', [vRadius.el, el('div', { class: 'lw-feld-reihe' }, [fDeck.el])])
    ];
    if (vInnen) teile.push(gruppe('Text im Rahmen', [vInnen.el, el('label', { class: 'lw-feld' }, [el('span', { text: 'Senkrecht' }), selVert])]));
    if (selEin) teile.push(gruppe('Bild', [el('label', { class: 'lw-feld' }, [el('span', { text: 'Einpassen' }), selEin]),
      el('label', { class: 'lw-feld' }, [el('span', { text: 'Ausschnitt waagerecht' }), sxZ.el]), el('label', { class: 'lw-feld' }, [el('span', { text: 'Ausschnitt senkrecht' }), syZ.el]), lageInfo]));
    var inhalt = el('div', { class: 'lw-rs-dialog' }, teile);

    ui.dialog({ titel: 'Rahmen gestalten', breite: 520, klasse: 'lw-dialog--rahmenstil', inhalt: inhalt, eingabe: true,
      beimSchliessen: function () { if (!fertig) zuruecksetzen(); },
      knoepfe: [
        { text: 'Abbrechen', art: 'ghost' },
        { text: 'Gestaltung entfernen', art: 'ghost', aktion: function () { fertig = true; entferne(ids); return true; } },
        { text: 'Übernehmen', art: 'haupt', aktion: function () {
          var w = sammle();
          if (!Object.keys(w).length) return true;   // nichts berührt: kein Eintrag im Rückgängig
          fertig = true;
          O.aendere('Rahmen gestalten', function (rl) { rl.forEach(function (r) { if (brauchbar(r)) schreibe(r, w); }); }, ids);
          return true;
        } }
      ] });
    return true;
  }

  function entferne(ids) {
    O.aendere('Gestaltung entfernen', function (rl) { rl.forEach(function (r) { if (!brauchbar(r)) return; delete r.stil; delete r.einpassen; delete r.bildlage; }); }, ids);
    return true;
  }

  /* ---------- Gestaltung übertragen (Pipette) ---------- */
  function kopiere() {
    var g = aktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var r = liste()[0];
    ablage = { objektformat: r.objektformat || null, stil: kopie(r.stil) || null, einpassen: r.typ === 'bild' ? (r.einpassen || null) : null, bildlage: r.typ === 'bild' ? (kopie(r.bildlage) || null) : null, bild: r.typ === 'bild' };
    ui.toast(r.stil || r.einpassen || r.objektformat ? 'Gestaltung kopiert. Wähle andere Rahmen und füge sie ein.' : 'Dieser Rahmen hat noch keine Gestaltung. Beim Einfügen wird die Gestaltung der Ziele entfernt.', 'hinweis');
    return true;
  }
  function fuegeEin() {
    var g = aktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    if (!ablage) { ui.toast('Zuerst «Gestaltung kopieren» an einem Rahmen.', 'hinweis'); return false; }
    var ids = liste().map(function (r) { return r.id; }), a = ablage;
    return O.aendere('Gestaltung einfügen', function (rl) {
      rl.forEach(function (r) {
        if (!brauchbar(r)) return;
        if (a.objektformat && LW.objektformat(LW.zustand.doc, a.objektformat)) r.objektformat = a.objektformat; else delete r.objektformat;   // Runde 7 (NF-03): das Objektformat wandert mit
        if (a.stil) {
          var s = kopie(a.stil);
          if (r.typ !== 'text') { delete s.innen; delete s.vertikal; }
          if (Object.keys(s).length) r.stil = s; else delete r.stil;
        } else delete r.stil;
        if (r.typ === 'bild' && a.bild) {
          if (a.einpassen) r.einpassen = a.einpassen; else delete r.einpassen;
          if (a.bildlage) r.bildlage = kopie(a.bildlage); else delete r.bildlage;
        }
      });
    }, ids);
  }

  LW.befehl('rahmen.gestalten', { titel: 'Rahmen gestalten …', aktiv: aktiv, ausfuehren: dialog });
  LW.befehl('rahmen.stil-kopieren', { titel: 'Gestaltung kopieren (Pipette)', aktiv: aktiv, ausfuehren: kopiere });
  LW.befehl('rahmen.stil-einfuegen', { titel: 'Gestaltung einfügen', aktiv: function () { var g = aktiv(); if (g !== true) return g; return ablage ? true : 'Zuerst «Gestaltung kopieren» an einem Rahmen.'; }, ausfuehren: fuegeEin });
  LW.befehl('rahmen.stil-entfernen', { titel: 'Gestaltung entfernen', aktiv: aktiv, ausfuehren: function () { var g = aktiv(); if (g !== true) return false; return entferne(liste().map(function (r) { return r.id; })); } });

  R.hatAblage = function () { return !!ablage; };

  /* ---------- Kompakter Block fürs rechte Panel ----------
     LW.rahmenStil.panelTeil(rahmen) -> DOM (div.lw-rs-panel). Eingabe wirkt als «change» (beim Verlassen, Enter, Pfeiltaste, Farbwahl);
     während des Tippens ändert sich nur die Vorschau im Blatt. Jede Änderung ist ein Rückgängig-Schritt über O.aendere. */
  R.panelTeil = function (rahmen) {
    var doc = LW.zustand.doc, id = rahmen.id;
    var ansicht = LW.rahmenMitFormat ? LW.rahmenMitFormat(doc, rahmen) : rahmen;   // Runde 7 (NF-03): Werte des Objektformats anzeigen
    var s = ansicht.stil && typeof ansicht.stil === 'object' ? ansicht.stil : {};
    var k = s.kontur && hexOk(s.kontur.farbe) ? s.kontur : null;
    function schreibeEins(w, titel) {
      if (!O.finde || !O.finde(id)) return false;
      return LW.aendern(titel || 'Rahmen gestalten', function (d) {
        var f = O.finde(id, d); if (f && f.rahmen && brauchbar(f.rahmen)) schreibe(f.rahmen, w);
      }, { seiten: [O.finde(id).seite.id] });
    }
    function vorschauEins(w) {
      var c = kopie(rahmen); schreibe(c, w);
      domZu(id).forEach(function (e) { E.stilAnwenden(e, c, doc, true); });
    }
    function farbEin(wert, keinText) {
      var c = el('input', { type: 'color', class: 'lw-rs-eigen', value: hexOk(wert) ? wert.toLowerCase() : '#ffffff', 'aria-label': keinText });
      return c;
    }
    var fW = farbEin(s.fuellung, 'Füllfarbe'), fKein = el('input', { type: 'checkbox', class: 'lw-schalter', 'aria-label': 'Keine Füllung' });
    fKein.checked = !s.fuellung;
    fW.addEventListener('input', function () { fKein.checked = false; vorschauEins({ fuellung: fW.value.toUpperCase() }); });
    fW.addEventListener('change', function () { fKein.checked = false; schreibeEins({ fuellung: fW.value.toUpperCase() }, 'Füllung ändern'); });
    fKein.addEventListener('change', function () { schreibeEins({ fuellung: fKein.checked ? null : fW.value.toUpperCase() }, 'Füllung ändern'); });

    var kW = farbEin(k && k.farbe, 'Konturfarbe');
    var kB = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '0', max: '30', step: '0.25', value: k ? String(k.breite) : '0', 'aria-label': 'Konturbreite in pt' });
    function kontur() { var b = zahlAus(kB.value, 0); return b > 0 ? { farbe: kW.value.toUpperCase(), breite: b, art: k ? k.art || 'voll' : 'voll' } : null; }
    [kW, kB].forEach(function (x) {
      x.addEventListener('input', function () { vorschauEins({ kontur: kontur() }); });
      x.addEventListener('change', function () { if (x === kW && !(zahlAus(kB.value, 0) > 0)) kB.value = '1'; schreibeEins({ kontur: kontur() }, 'Kontur ändern'); });
    });
    var rIn = zahl({ name: 'Eckenradius (mm)', wert: Array.isArray(s.radius) ? s.radius[0] : (+s.radius || 0), min: 0, max: 100, step: 0.5, grob: 5, start: 0,
      beiEingabe: function () { vorschauEins({ radius: Array.isArray(s.radius) ? s.radius : (rIn.hole() || 0) }); } });
    var dIn = zahl({ name: 'Deckkraft (%)', wert: s.deckkraft == null ? 100 : +s.deckkraft * 100, min: 0, max: 100, step: 1, grob: 10, start: 100,
      beiEingabe: function () { vorschauEins({ deckkraft: (dIn.hole() == null ? 100 : dIn.hole()) / 100 }); } });
    rIn.input.addEventListener('change', function () { if (!Array.isArray(s.radius)) schreibeEins({ radius: rIn.hole() || 0 }, 'Eckenradius ändern'); });
    dIn.input.addEventListener('change', function () { schreibeEins({ deckkraft: (dIn.hole() == null ? 100 : dIn.hole()) / 100 }, 'Deckkraft ändern'); });
    var mehr = ui.knopf('Rahmen gestalten …', 'ghost', function () { LW.fuehreAus('rahmen.gestalten'); });
    return el('div', { class: 'lw-rs-panel' }, [
      el('div', { class: 'lw-feld-reihe' }, [el('label', { class: 'lw-feld' }, [el('span', { text: 'Füllung' }), fW]), el('label', { class: 'lw-schalter-zeile' }, [fKein, 'Keine'])]),
      el('div', { class: 'lw-feld-reihe' }, [el('label', { class: 'lw-feld' }, [el('span', { text: 'Kontur' }), kW]), el('label', { class: 'lw-feld' }, [el('span', { text: 'Breite (pt, 0 = keine)' }), kB])]),
      el('div', { class: 'lw-feld-reihe' }, [rIn.el, dIn.el]),
      mehr
    ]);
  };
})();
