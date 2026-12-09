/* == 14d-band-zeichner.js: Zeichner fuer das Menueband (O-01, NO-01, E12, E15). ==
   NO-01: Das alte Band und der Schalter band-gestalt sind entfernt; dieses Modul ist der einzige Zeichner.
   - Legt #lw-band-o-reiter und #lw-band-o-inhalt in #lw-band an (Klasse lw-band--office dauerhaft aktiv).
   - Drei Knopfgroessen: g (gross, Karte mit --r-karte, E15), k (klein mit Wort), s (rund, nur Symbol, E15).
   - Gruppen getrennt durch senkrechte Trennlinien (i.lw-strich), keine Gruppennamen ausser Layout (Einzug/Abstand).
   - Geteilte Knoepfe (Hauptklick + Pfeil ▾), Menuepfeile, Grauzustand (bleibt stehen, Grund im Tipp), Schalter (aria-pressed).
   - E12: Schriftgroesse als Word-Feld mit Liste + A▲/A▼; der Drehregler bleibt als zweite Darstellung per Knopf/Popover erreichbar.
   - Sonderarten-Register: LW.bandO.teilTyp(name, fn) fuer 'feld', 'zahl', 'haken', 'katalog' (O-04). */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var H = LW.bandHilfen || {};

  var typen = {};
  var aktiv = 'start';
  var zurueck = 'start';
  var knoepfe = [];       // [{ el, t, haupt, pfeil }]
  var aktualisierer = []; // [fn] fuer Sonderarten (feld, zahl, haken, katalog)
  var gezeigtSig = '';
  var drehPop = null;
  var tippMass = null;

  function istOffice() { return true; }
  function istPraes() { var d = LW.zustand.doc; return !!(d && d.art === 'praesentation'); }
  function seitenWort() { return istPraes() ? 'Folie' : 'Seite'; }
  function komma(z) { return String(z).replace('.', ','); }

  /* ---------- Helfer (nutzen LW.bandHilfen aus 14-band.js) ---------- */
  function mitFokus(fn) { return H.mitFokus ? H.mitFokus(fn) : fn(); }
  function menuAn(anker, x, y, eintraege) { return H.menuAn ? H.menuAn(anker, x, y, eintraege) : ui.menu(x, y, eintraege); }
  function befehlVon(t) { return t.f ? (LW.echt && LW.echt[t.f]) : (t.b || t.haken); }
  function kurzVon(t) {
    var k = t.kurz || (t.f && LW.funktion(t.f) ? LW.funktion(t.f).name : (t.b && LW.befehle[t.b] ? LW.befehle[t.b].titel : ''));
    return t.seitenWort ? k.replace('Seite', seitenWort()) : k;
  }
  function nameVon(t) {
    var n = t.name || kurzVon(t);
    return t.seitenWort ? n.replace('Seite', seitenWort()) : n;
  }
  function grundVon(t) {
    if (H.grundVon && !t.haken) return H.grundVon(t);
    var id = befehlVon(t);
    if (!id || !LW.befehle[id]) return null;
    var a = LW.befehlAktiv(id);
    if (a === true) return H.sperrGrund ? H.sperrGrund(t) : null;
    return typeof a === 'string' && a ? a : 'Das geht gerade nicht.';
  }
  function tippVon(t, grund) {
    if (H.tippVon && !t.haken) return H.tippVon(t, grund);
    var id = befehlVon(t), def = id && LW.befehle[id];
    var name = t.tipp || nameVon(t);
    if (def && def.kuerzel && !t.menu && !t.oeffne) name += ' (' + def.kuerzel + ')';
    return grund ? name + ' · ' + grund : name;
  }
  function setzeAttr(e, n, v) { if (e.getAttribute(n) === v) return false; e.setAttribute(n, v); return true; }
  function entferneAttr(e, n) { if (!e.hasAttribute(n)) return false; e.removeAttribute(n); return true; }

  /* ---------- Aktive Reiterliste fuer das offene Dokument ---------- */
  function basisReiter() {
    if (!LW.BAND_O) return [];
    return istPraes() ? (LW.BAND_O.praesentation || LW.BAND_O.dokument || []) : (LW.BAND_O.dokument || []);
  }
  function kontextStand() {
    return LW.bandKontext && LW.bandKontext.stand ? LW.bandKontext.stand() : { ids: [] };
  }
  function kontextReiter() {
    if (!LW.BAND_O || !LW.BAND_O.kontext) return [];
    var s = kontextStand();
    return LW.BAND_O.kontext.filter(function (r) { return !r.wennDa || r.wennDa(s); });
  }
  function sichtbareReiter() {
    return basisReiter().concat(kontextReiter());
  }
  function reiterVon(id) {
    var alle = sichtbareReiter();
    for (var i = 0; i < alle.length; i++) if (alle[i].id === id) return alle[i];
    return null;
  }

  /* ---------- Aktionen ---------- */
  function oeffneMenu(t, anker) {
    if (t.oeffne) { t.oeffne(anker); return; }
    if (t.menu) {
      var r = anker.getBoundingClientRect();
      menuAn(anker, r.left, r.bottom + 6, t.menu());
    }
  }
  function ausloesen(t, anker, nurMenu) {
    if (t.material && LW.material && LW.material.zeige && !(t.f && grundVon(t))) {
      LW.material.zeige(t.material); return;
    }
    if (nurMenu) {
      var gm = grundVon(t);
      if (gm && !t.f) { ui.toast(gm, 'hinweis'); return; }
      oeffneMenu(t, anker);
      return;
    }
    if (t.f) {
      if (!LW.echt || !LW.echt[t.f]) { LW.auskunft(t.f); return; }
      if (!t.geteilt && (t.menu || t.oeffne)) { oeffneMenu(t, anker); return; }
      mitFokus(function () { return LW.fuehreAus(LW.echt[t.f], t.arg); });
      plane(); return;
    }
    if (!t.geteilt && (t.oeffne || t.menu)) {
      var g = grundVon(t);
      if (g) { ui.toast(g, 'hinweis'); return; }
      oeffneMenu(t, anker); return;
    }
    var sp = H.sperrGrund ? H.sperrGrund(t) : null;
    if (sp) { ui.toast(sp, 'hinweis'); return; }
    var bid = t.b || t.haken;
    if (bid) { mitFokus(function () { return LW.fuehreAus(bid, t.arg); }); plane(); }
  }

  /* ---------- Knopf-Darstellung (g / k / s, Glyph, Farbe, Pfeil, Geteilt) ---------- */
  function baueBild(t) {
    if (t.farbe) {
      return el('span', { class: 'lw-band-farbe lw-bo-farbe', 'aria-hidden': 'true' }, [el('b', { text: 'A' }), el('i')]);
    }
    if (t.glyph != null || t.glyphKl) {
      if (t.glyphKl === 'block') {
        return el('span', { class: 'lw-bo-glyph lw-bo-glyph--block', 'aria-hidden': 'true' }, [
          el('i'), el('i'), el('i'), el('i')
        ]);
      }
      var kl = 'lw-bo-glyph' + (t.glyphKl ? ' lw-bo-glyph--' + t.glyphKl : '');
      return el('span', { class: kl, 'aria-hidden': 'true', text: t.glyph });
    }
    var sym = ui.sym(t.sym || (t.f ? 'funktionen' : 'marke'));
    if (t.spiegel) sym.classList.add('lw-bo-spiegel');
    return sym;
  }

  function pfeilSpan() {
    return el('span', { class: 'lw-bo-pfeil', 'aria-hidden': 'true', text: '▾' });
  }

  function baueKnopf(t) {
    var gr = t.gr || 'g';
    var hatMenu = !!(t.menu || t.oeffne);
    var label = nameVon(t), kurz = kurzVon(t);

    if (t.geteilt && hatMenu) {
      var haupt = el('button', {
        type: 'button',
        class: 'lw-bo-knopf lw-bo-knopf--' + gr + ' lw-bo-teil-haupt lw-w',
        'aria-label': label
      }, [
        baueBild(t),
        gr === 'g' ? el('span', { class: 'lw-bo-wort', text: kurz }) : (gr === 'k' ? el('span', { class: 'lw-bo-wort', text: kurz }) : el('span', { class: 'lw-nur-leser', text: kurz }))
      ]);
      var pfeil = el('button', {
        type: 'button',
        class: 'lw-bo-teil-pfeil lw-bo-teil-pfeil--' + gr + ' lw-w',
        'aria-label': label + ' (Optionen)',
        'aria-haspopup': 'menu',
        'aria-expanded': 'false'
      }, [pfeilSpan()]);
      if (t.f) { haupt.setAttribute('data-funktion', t.f); if (H.marke) haupt.appendChild(H.marke(t.f)); }
      else if (t.b) haupt.setAttribute('data-befehl', t.b);
      if (t.taste) haupt.setAttribute('data-taste', t.taste);
      haupt.addEventListener('mousedown', function (e) { e.preventDefault(); });
      pfeil.addEventListener('mousedown', function (e) { e.preventDefault(); });
      haupt.addEventListener('click', function () { ausloesen(t, haupt, false); });
      pfeil.addEventListener('click', function () { ausloesen(t, pfeil, true); });
      var huelle = el('span', { class: 'lw-bo-geteilt lw-bo-geteilt--' + gr }, [haupt, pfeil]);
      knoepfe.push({ el: huelle, haupt: haupt, pfeil: pfeil, t: t });
      return huelle;
    }

    var kinder = [baueBild(t)];
    if (gr === 's') {
      kinder.push(el('span', { class: 'lw-nur-leser', text: kurz }));
      if (hatMenu || t.pfeil) kinder.push(pfeilSpan());
    } else {
      var wortEl = el('span', { class: 'lw-bo-wort', text: kurz });
      if (hatMenu || t.pfeil) {
        if (gr === 'g') {
          kinder.push(el('span', { class: 'lw-bo-wort-mit-pfeil' }, [wortEl, pfeilSpan()]));
        } else {
          kinder.push(wortEl, pfeilSpan());
        }
      } else {
        kinder.push(wortEl);
      }
    }
    var b = el('button', {
      type: 'button',
      class: 'lw-bo-knopf lw-bo-knopf--' + gr + ((hatMenu || t.pfeil) ? ' lw-bo-mit-pfeil' : '') + ' lw-w',
      'aria-label': label
    }, kinder);
    if (t.f) { b.setAttribute('data-funktion', t.f); if (H.marke) b.appendChild(H.marke(t.f)); }
    else if (t.b) b.setAttribute('data-befehl', t.b);
    if (t.taste) b.setAttribute('data-taste', t.taste);
    if (hatMenu) { b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); }
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () { ausloesen(t, b, false); });
    if (t.material && H.materialSchwebe) H.materialSchwebe(b, t);
    knoepfe.push({ el: b, haupt: b, pfeil: null, t: t });
    return b;
  }

  /* ---------- Eingebaute Sonderarten: feld (Schrift, Groesse + E12 Drehregler), zahl, haken ---------- */
  function schliesseDrehPop() {
    if (drehPop) {
      if (drehPop.el && drehPop.el.parentNode) drehPop.el.remove();
      if (drehPop.knopf) drehPop.knopf.setAttribute('aria-expanded', 'false');
      document.removeEventListener('mousedown', drehPop.ausserhalb, true);
      document.removeEventListener('keydown', drehPop.esc, true);
      drehPop = null;
    }
  }
  function oeffneDrehPop(anker) {
    if (drehPop && drehPop.knopf === anker) { schliesseDrehPop(); return; }
    schliesseDrehPop();
    if (!H.drehregler) return;
    var r = anker.getBoundingClientRect();
    var pop = el('div', { class: 'lw-bo-dreh-pop lw-glas lw-glas--vorn', role: 'dialog', 'aria-label': 'Schriftgrösse (Drehregler)' }, [
      el('div', { class: 'lw-bo-dreh-kopf', text: 'Schriftgrösse (Drehregler)' }),
      H.drehregler()
    ]);
    pop.style.left = Math.max(8, Math.min(window.innerWidth - 190, r.left - 50)) + 'px';
    pop.style.top = (r.bottom + 6) + 'px';
    var ziel = document.getElementById('lw-menues') || document.body;
    ziel.appendChild(pop);
    if (H.fuelleDreh) H.fuelleDreh();
    anker.setAttribute('aria-expanded', 'true');
    var ausserhalb = function (e) { if (!pop.contains(e.target) && !anker.contains(e.target)) schliesseDrehPop(); };
    var esc = function (e) { if (e.key === 'Escape') { schliesseDrehPop(); anker.focus(); } };
    document.addEventListener('mousedown', ausserhalb, true);
    document.addEventListener('keydown', esc, true);
    drehPop = { el: pop, knopf: anker, ausserhalb: ausserhalb, esc: esc };
  }

  var SCHRIFT_TEXT = { 'Inter': 'Inter (Standard)', 'Century Gothic': 'Century Gothic (in Word)' };
  typen.feld = function (t) {
    if (t.feld === 'schrift') {
      var s = el('select', { class: 'lw-bo-select lw-bo-select--schrift', 'aria-label': 'Schriftart' });
      if (t.taste) s.setAttribute('data-taste', t.taste);
      s.addEventListener('change', function () {
        var bef = H.befehlFuer ? H.befehlFuer('schrift') : 'vorlage.schrift';
        if (mitFokus(function () { return LW.fuehreAus(bef, s.value); }) === false) aktualisiereSchrift();
      });
      var huelle = el('span', { class: 'lw-bo-feld-huelle lw-bo-feld-huelle--schrift', 'data-tipp': 'Schriftart' }, [s]);
      function aktualisiereSchrift() {
        var akt = (H.zielWert ? H.zielWert('schrift') : null) || 'Inter';
        var dz = H.zielText ? H.zielText('schrift') : null;
        var liste = ((dz && LW.SCHRIFTEN_DIREKT) || LW.SCHRIFTEN || ['Inter']).slice();
        if (liste.indexOf(akt) < 0) liste.push(akt);
        var sig = liste.join('|');
        if (s.getAttribute('data-sig') !== sig) {
          s.textContent = '';
          liste.forEach(function (n) { s.appendChild(el('option', { value: n, text: SCHRIFT_TEXT[n] || n })); });
          s.setAttribute('data-sig', sig);
        }
        s.value = akt;
        var zn = H.zielName ? H.zielName() : null;
        var bef = H.befehlFuer ? H.befehlFuer('schrift') : 'vorlage.schrift';
        setzeAttr(huelle, 'data-tipp', dz ? 'Schriftart · ' + dz : zn ? 'Schriftart · Formatvorlage «' + zn + '»' : 'Schriftart');
        if ((dz || zn) && LW.befehlAktiv(bef) === true) entferneAttr(s, 'aria-disabled');
        else setzeAttr(s, 'aria-disabled', 'true');
      }
      aktualisierer.push(aktualisiereSchrift);
      aktualisiereSchrift();
      return huelle;
    }

    if (t.feld === 'groesse') {
      var staffel = LW.SCHRIFTGROESSEN || [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
      var inp = el('input', {
        type: 'text', inputmode: 'decimal', class: 'lw-bo-groesse-eingabe',
        'aria-label': 'Schriftgrösse in Punkt', value: '11'
      });
      if (t.taste) inp.setAttribute('data-taste', t.taste);
      function setzeGroesse(w) {
        var z = parseFloat(String(w).replace(',', '.'));
        if (isNaN(z)) { aktualisiereGroesse(); return; }
        z = Math.max(6, Math.min(96, Math.round(z * 2) / 2));
        var bef = H.befehlFuer ? H.befehlFuer('groesse') : 'vorlage.groesse';
        mitFokus(function () { return LW.fuehreAus(bef, { wert: z, zusammen: false }); });
        aktualisiereGroesse();
      }
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); setzeGroesse(inp.value); inp.blur(); }
        else if (e.key === 'Escape') { e.preventDefault(); aktualisiereGroesse(); inp.blur(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); LW.fuehreAus('text.groesse-plus'); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); LW.fuehreAus('text.groesse-minus'); }
      });
      inp.addEventListener('change', function () { setzeGroesse(inp.value); });

      var pfeil = el('button', {
        type: 'button', class: 'lw-bo-groesse-pfeil', 'aria-label': 'Schriftgrösse wählen',
        'aria-haspopup': 'menu', 'aria-expanded': 'false'
      }, [pfeilSpan()]);
      pfeil.addEventListener('mousedown', function (e) { e.preventDefault(); });
      pfeil.addEventListener('click', function () {
        var akt = +(H.zielWert ? H.zielWert('groesse') : 11) || 11;
        var eintraege = staffel.map(function (g) {
          return { text: komma(g) + ' Pt.', gewaehlt: Math.abs(g - akt) < 0.01, aktion: function () { setzeGroesse(g); } };
        });
        eintraege.push('trenner', { text: 'Drehregler öffnen …', aktion: function () { oeffneDrehPop(drehBtn); } });
        if (H.wahlMenu) H.wahlMenu(pfeil, eintraege, H.zielText && H.zielText('groesse') ? 'Gilt für den markierten Text' : (H.zielName && H.zielName() ? 'Formatvorlage «' + H.zielName() + '»' : null));
        else { var r = pfeil.getBoundingClientRect(); menuAn(pfeil, r.left, r.bottom + 6, eintraege); }
      });

      /* E12: Drehregler bleibt als zweite Darstellung direkt erreichbar */
      var drehBtn = el('button', {
        type: 'button', class: 'lw-bo-knopf lw-bo-knopf--s lw-bo-dreh-knopf lw-w',
        'aria-label': 'Drehregler für Schriftgrösse öffnen', 'aria-haspopup': 'dialog', 'aria-expanded': 'false',
        'data-tipp': 'Drehregler Schriftgrösse (zweite Darstellung)'
      }, [ui.sym('regler')]);
      drehBtn.addEventListener('mousedown', function (e) { e.preventDefault(); });
      drehBtn.addEventListener('click', function () { oeffneDrehPop(drehBtn); });

      var komb = el('span', { class: 'lw-bo-groesse-kombi', 'data-tipp': 'Schriftgrösse' }, [inp, pfeil]);
      var wrap = el('span', { class: 'lw-bo-groesse-wrap' }, [komb, drehBtn]);

      function aktualisiereGroesse() {
        var g = +(H.zielWert ? H.zielWert('groesse') : 11) || 11;
        if (document.activeElement !== inp) inp.value = komma(g);
        var dz = H.zielText ? H.zielText('groesse') : null;
        var zn = H.zielName ? H.zielName() : null;
        var bef = H.befehlFuer ? H.befehlFuer('groesse') : 'vorlage.groesse';
        var geht = (!!dz || !!zn) && LW.befehlAktiv(bef) === true;
        setzeAttr(komb, 'data-tipp', dz ? 'Schriftgrösse · ' + dz : zn ? 'Schriftgrösse · Formatvorlage «' + zn + '»' : 'Schriftgrösse');
        [inp, pfeil, drehBtn].forEach(function (k) {
          if (geht) entferneAttr(k, 'aria-disabled'); else setzeAttr(k, 'aria-disabled', 'true');
        });
        if (drehPop && H.fuelleDreh) H.fuelleDreh();
      }
      aktualisierer.push(aktualisiereGroesse);
      aktualisiereGroesse();
      return wrap;
    }
    return el('span');
  };

  /* ---------- Sonderart: zahl (Zahlenfeld mit Einheit und Auf/Ab-Pfeilen, Shift = x10) ---------- */
  typen.zahl = function (t) {
    var einheit = t.einheit || '';
    var schritt = t.schritt || 1;
    var min = t.min != null ? t.min : -999;
    var max = t.max != null ? t.max : 999;
    var inp = el('input', {
      type: 'text', inputmode: 'decimal', class: 'lw-bo-zahl-eingabe',
      'aria-label': (t.label || t.zahl || 'Wert').replace(/:$/, '') + (einheit ? ' (' + einheit + ')' : '')
    });
    if (t.taste) inp.setAttribute('data-taste', t.taste);
    function format(v) {
      var r = Math.round((+v || 0) * 100) / 100;
      return komma(r) + (einheit ? ' ' + einheit : '');
    }
    function parse(s) {
      var m = String(s || '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
      return m ? parseFloat(m[0]) : null;
    }
    function anwenden(v, zusammen) {
      if (v == null || isNaN(v)) { aktualisiereZahl(); return; }
      v = Math.max(min, Math.min(max, Math.round(v * 100) / 100));
      if (t.schreibe) t.schreibe(v, !!zusammen);
      aktualisiereZahl();
    }
    function stufe(richtung, schnell) {
      var akt = t.lese ? t.lese() : (parse(inp.value) || 0);
      anwenden(akt + richtung * schritt * (schnell ? 10 : 1), true);
    }
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowUp') { e.preventDefault(); stufe(1, e.shiftKey); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); stufe(-1, e.shiftKey); }
      else if (e.key === 'Enter') { e.preventDefault(); anwenden(parse(inp.value), false); inp.blur(); }
      else if (e.key === 'Escape') { e.preventDefault(); aktualisiereZahl(); inp.blur(); }
    });
    inp.addEventListener('change', function () { anwenden(parse(inp.value), false); });

    var hoch = el('button', { type: 'button', class: 'lw-bo-zahl-btn', 'aria-label': 'Erhöhen', text: '▲', tabindex: '-1' });
    var runter = el('button', { type: 'button', class: 'lw-bo-zahl-btn', 'aria-label': 'Verringern', text: '▼', tabindex: '-1' });
    hoch.addEventListener('mousedown', function (e) { e.preventDefault(); });
    runter.addEventListener('mousedown', function (e) { e.preventDefault(); });
    hoch.addEventListener('click', function (e) { stufe(1, e.shiftKey); });
    runter.addEventListener('click', function (e) { stufe(-1, e.shiftKey); });

    var feld = el('span', { class: 'lw-bo-zahl-box' }, [inp, el('span', { class: 'lw-bo-zahl-pfeile' }, [hoch, runter])]);
    var zeile = el('div', { class: 'lw-bo-zahl-zeile' }, [
      t.label ? el('span', { class: 'lw-bo-zahl-label', text: t.label }) : null,
      feld
    ]);

    function aktualisiereZahl() {
      var d = LW.zustand.doc, geht = !!(d && LW.zustand.modus === 'bearbeiten' && !(LW.gesperrt && LW.gesperrt()) && LW.zielVorlage && LW.zielVorlage());
      if (document.activeElement !== inp && t.lese) inp.value = format(t.lese());
      if (t.tipp) setzeAttr(zeile, 'data-tipp', typeof t.tipp === 'function' ? t.tipp() : t.tipp);
      [inp, hoch, runter].forEach(function (k) {
        if (geht) entferneAttr(k, 'aria-disabled'); else setzeAttr(k, 'aria-disabled', 'true');
      });
    }
    aktualisierer.push(aktualisiereZahl);
    aktualisiereZahl();
    return zeile;
  };

  /* ---------- Sonderart: haken (Kontrollkaestchen wie Word Ansicht / Optionen) ---------- */
  typen.haken = function (t) {
    var bid = t.haken;
    var box = el('span', { class: 'lw-bo-haken-box', 'aria-hidden': 'true' });
    var b = el('button', {
      type: 'button', role: 'checkbox', 'aria-checked': 'false',
      class: 'lw-bo-haken lw-w', 'data-befehl': bid
    }, [box, el('span', { class: 'lw-bo-haken-text', text: t.kurz || bid })]);
    if (t.f) b.setAttribute('data-funktion', t.f);
    if (t.taste) b.setAttribute('data-taste', t.taste);
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () {
      mitFokus(function () { return LW.fuehreAus(bid, t.arg); });
      plane();
    });
    function aktualisiereHaken() {
      var def = LW.befehle[bid];
      var grund = grundVon(t);
      if (grund) setzeAttr(b, 'aria-disabled', 'true'); else entferneAttr(b, 'aria-disabled');
      setzeAttr(b, 'data-tipp', tippVon(t, grund));
      if (grund) setzeAttr(b, 'aria-description', grund); else entferneAttr(b, 'aria-description');
      var gFn = t.gedrueckt || (def && def.gedrueckt);
      var an = gFn ? !!gFn() : false;
      setzeAttr(b, 'aria-checked', an ? 'true' : 'false');
    }
    aktualisierer.push(aktualisiereHaken);
    aktualisiereHaken();
    return b;
  };

  /* ---------- Element-Zeichner (rekursiv fuer stapel, zeilen, zahlen, Sonderarten, Knoepfe) ---------- */
  function ausgeblendet(t) {
    if (!t || typeof t !== 'object') return false;
    var d = LW.zustand.doc;
    if (t.nur && d && d.art !== t.nur) return true;
    if (t.wenn && !t.wenn()) return true;
    return false;
  }

  function baueTeil(t) {
    if (!t || typeof t !== 'object') return null;
    if (t.trenner) return el('i', { class: 'lw-bo-kleintrenner', 'aria-hidden': 'true' });
    if (ausgeblendet(t)) return null;
    if (t.stapel) {
      var sk = t.stapel.map(baueTeil).filter(Boolean);
      if (!sk.length) return null;
      return el('div', { class: 'lw-bo-stapel lw-bo-stapel--' + sk.length }, sk);
    }
    if (t.zeilen) {
      var zk = t.zeilen.map(function (z) {
        var r = (z || []).map(baueTeil).filter(Boolean);
        return r.length ? el('div', { class: 'lw-bo-zeile' }, r) : null;
      }).filter(Boolean);
      if (!zk.length) return null;
      return el('div', { class: 'lw-bo-zeilen' }, zk);
    }
    if (t.zahlen) {
      var zf = t.zahlen.map(function (z) { return typen.zahl ? typen.zahl(z) : null; }).filter(Boolean);
      if (!zf.length) return null;
      return el('div', { class: 'lw-bo-zahlblock' }, [
        t.titel ? el('div', { class: 'lw-bo-zahlblock-titel', text: t.titel }) : null,
        el('div', { class: 'lw-bo-zahlblock-felder' }, zf)
      ]);
    }
    if (t.katalog && typen.katalog) return typen.katalog(t);
    if (t.feld && typen.feld) return typen.feld(t);
    if (t.haken && typen.haken) return typen.haken(t);
    if (t.zahl && typen.zahl) return typen.zahl(t);
    if (t.b && !LW.befehle[t.b]) return null;
    return baueKnopf(t);
  }

  /* ---------- Behaelter in #lw-band anlegen ---------- */
  function sichereBehaelter() {
    var band = document.getElementById('lw-band');
    if (!band) return null;
    var kopf = band.querySelector('.lw-band-kopf');
    var klappe = document.getElementById('lw-band-klappe');
    var oReiter = document.getElementById('lw-band-o-reiter');
    var oInhalt = document.getElementById('lw-band-o-inhalt');
    if (!oReiter && kopf) {
      oReiter = el('div', { id: 'lw-band-o-reiter', class: 'lw-bo-reiter', role: 'tablist', 'aria-label': 'Bandreiter' });
      if (klappe) kopf.insertBefore(oReiter, klappe);
      else kopf.appendChild(oReiter);
    }
    if (!oInhalt) {
      oInhalt = el('div', { id: 'lw-band-o-inhalt', class: 'lw-bo-inhalt', role: 'toolbar' });
      band.appendChild(oInhalt);
    }
    setzeAttr(oInhalt, 'role', 'toolbar');   // V4/B4: Werkzeugleiste statt tabpanel, ein Tab-Stopp
    rovEinrichten(oInhalt);
    return { band: band, reiter: oReiter, inhalt: oInhalt, klappe: klappe };
  }

  /* ---------- Reiterzeile zeichnen ---------- */
  function zeichneReiter() {
    var b = sichereBehaelter(); if (!b) return;
    var ziel = b.reiter;
    var liste = sichtbareReiter();
    if (!reiterVon(aktiv)) {
      aktiv = reiterVon(zurueck) ? zurueck : (liste[0] ? liste[0].id : 'start');
    }
    var sig = liste.map(function (r) { return r.id + (r.kontext ? ':k' : ''); }).join('|');
    if (ziel.getAttribute('data-sig') === sig) {
      Array.prototype.forEach.call(ziel.querySelectorAll('[role="tab"]'), function (btn) {
        var an = btn.getAttribute('data-reiter') === aktiv;
        setzeAttr(btn, 'aria-selected', an ? 'true' : 'false');
        setzeAttr(btn, 'tabindex', an ? '0' : '-1');
      });
      return;
    }
    ziel.textContent = '';
    ziel.setAttribute('data-sig', sig);
    var hatteKontext = false;
    liste.forEach(function (r) {
      if (r.kontext && !hatteKontext) {
        hatteKontext = true;
        ziel.appendChild(el('span', { class: 'lw-bo-kontext-trenner', 'aria-hidden': 'true' }));
      }
      var an = r.id === aktiv;
      var btn = el('button', {
        type: 'button', role: 'tab', id: 'lw-bo-reiter-' + r.id,
        class: 'lw-bo-tab' + (r.kontext ? ' lw-bo-tab--kontext' : ''),
        'aria-selected': an ? 'true' : 'false',
        'aria-controls': 'lw-band-o-inhalt',
        tabindex: an ? '0' : '-1',
        data: { reiter: r.id, taste: r.taste || '' },
        text: r.name
      });
      if (r.kontext) {
        btn.setAttribute('aria-label', r.name + ' (Kontextreiter zur Auswahl)');
        btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
      }
      btn.addEventListener('click', function () {
        LW.bandO.reiter(r.id, false);
        if (LW.bandKlappe) LW.bandKlappe(false);
      });
      btn.addEventListener('keydown', function (e) {
        var aktListe = sichtbareReiter(), idx = -1;
        for (var i = 0; i < aktListe.length; i++) if (aktListe[i].id === r.id) { idx = i; break; }
        if (idx < 0) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); LW.bandO.reiter(aktListe[(idx + 1) % aktListe.length].id, true); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); LW.bandO.reiter(aktListe[(idx - 1 + aktListe.length) % aktListe.length].id, true); }
        else if (e.key === 'Home') { e.preventDefault(); LW.bandO.reiter(aktListe[0].id, true); }
        else if (e.key === 'End') { e.preventDefault(); LW.bandO.reiter(aktListe[aktListe.length - 1].id, true); }
      });
      ziel.appendChild(btn);
    });
    if (LW.bandO.ueberlauf && LW.bandO.ueberlauf.pruefeReiter) LW.bandO.ueberlauf.pruefeReiter();
  }

  /* ---------- V4/B4: Band-Inhalt als Werkzeugleiste (WAI-ARIA toolbar, wandernder tabindex) ----------
     Genau ein Tab-Stopp im Band-Inhalt (zuletzt benutzt, sonst das erste Element). Pfeil links/rechts,
     Pos1/Ende wandern; gesperrte (aria-disabled) bleiben erreichbar, damit der Grund vorgelesen wird.
     In Eingabefeldern und Auswahllisten gehoeren die Pfeiltasten dem Feld. Elemente, die das Band
     verlassen (Gruppen-Popup des Ueberlaufs), bekommen ihren tabindex zurueck (data-rov). */
  var rovZiel = null, rovIndex = 0, rovReiter = '', rovBeob = null;
  function rovElemente(z, nurSichtbar) {
    return Array.prototype.filter.call(z.querySelectorAll('button, input, select, textarea, [tabindex]'), function (e) {
      if (nurSichtbar && (e.disabled || e.closest('[hidden]') || !e.getClientRects().length)) return false;
      return e.getAttribute('tabindex') !== '-1' || e.hasAttribute('data-rov');   // eigene tabindex -1 (z. B. Pfeile am Zahlenfeld) bleiben draussen
    });
  }
  function rovFreigeben(n) {
    if (n.nodeType !== 1) return;
    var l = n.hasAttribute('data-rov') ? [n] : [];
    Array.prototype.push.apply(l, n.querySelectorAll('[data-rov]'));
    l.forEach(function (e) { e.removeAttribute('data-rov'); e.removeAttribute('tabindex'); });
  }
  function rovRichten() {
    var z = document.getElementById('lw-band-o-inhalt'); if (!z) return;
    var l = rovElemente(z, true);
    var reiter = z.getAttribute('data-reiter') || '';
    if (!rovZiel || l.indexOf(rovZiel) < 0) {
      rovZiel = l[reiter === rovReiter ? Math.min(rovIndex, l.length - 1) : 0] || null;
    }
    rovReiter = reiter;
    rovIndex = Math.max(0, l.indexOf(rovZiel));
    rovElemente(z, false).forEach(function (e) {   // auch unsichtbare: wird eines sichtbar, ist es kein zweiter Tab-Stopp
      if (!e.hasAttribute('data-rov')) e.setAttribute('data-rov', '');
      setzeAttr(e, 'tabindex', e === rovZiel ? '0' : '-1');
    });
  }
  function rovSetze(e, fokus) {
    rovZiel = e; rovRichten();
    if (fokus && e) e.focus();
  }
  function rovEinrichten(z) {
    if (z.getAttribute('data-rov-an')) return;
    z.setAttribute('data-rov-an', '1');
    z.addEventListener('focusin', function (ev) {
      var l = rovElemente(z, true), t = ev.target;
      for (var i = 0; i < l.length; i++) if (l[i] === t || l[i].contains(t)) { if (l[i] !== rovZiel) rovSetze(l[i], false); return; }
    });
    z.addEventListener('keydown', function (ev) {
      if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.defaultPrevented) return;
      var k = ev.key;
      if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'Home' && k !== 'End') return;
      var t = ev.target;
      if (t.closest('input, select, textarea, [contenteditable="true"], [role="slider"], [role="spinbutton"]')) return;   // Feld behaelt seine Tasten
      var l = rovElemente(z, true); if (!l.length) return;
      var i = -1;
      for (var j = 0; j < l.length; j++) if (l[j] === t || l[j].contains(t)) { i = j; break; }
      if (i < 0) return;
      var n = k === 'Home' ? 0 : k === 'End' ? l.length - 1 : k === 'ArrowRight' ? (i + 1) % l.length : (i - 1 + l.length) % l.length;
      ev.preventDefault();
      rovSetze(l[n], true);
    });
    if (window.MutationObserver) {
      rovBeob = new MutationObserver(function (liste) {
        liste.forEach(function (m) { Array.prototype.forEach.call(m.removedNodes, function (n) { if (!z.contains(n)) rovFreigeben(n); }); });
        rovRichten();
      });
      rovBeob.observe(z, { childList: true, subtree: true });
    }
  }

  /* ---------- Werkzeugzeile (Gruppen + Trennlinien) zeichnen ---------- */
  function zeichneInhalt(neuerReiter) {
    var b = sichereBehaelter(); if (!b) return;
    schliesseDrehPop();
    var ziel = b.inhalt;
    ziel.textContent = '';
    knoepfe = [];
    aktualisierer = [];
    var r = reiterVon(aktiv) || sichtbareReiter()[0];
    if (!r) return;
    aktiv = r.id;

    var gezeichnet = 0;
    (r.gruppen || []).forEach(function (g) {
      var kinder = (g.teile || []).map(baueTeil).filter(Boolean);
      if (!kinder.length) return;
      if (gezeichnet > 0) ziel.appendChild(el('i', { class: 'lw-strich lw-bo-trenner', 'aria-hidden': 'true' }));
      var gEl = el('div', {
        class: 'lw-bo-gruppe', role: 'group',
        'aria-label': g.name || g.id,
        data: { gruppe: g.id, prio: String(g.prio != null ? g.prio : 5), fest: g.fest ? '1' : '0', name: g.name || g.id, sym: g.sym || 'funktionen' }
      }, kinder);
      ziel.appendChild(gEl);
      gezeichnet += 1;
    });

    ziel.setAttribute('aria-label', r.name);
    ziel.setAttribute('aria-labelledby', 'lw-bo-reiter-' + r.id);
    ziel.setAttribute('data-reiter', r.id);
    if (neuerReiter && LW.glas && !LW.glas.ruhig()) {
      ziel.classList.remove('lw-herein'); void ziel.offsetWidth; ziel.classList.add('lw-herein');
    }
    gezeigtSig = aktKontextSig();
    aktualisiere();
    if (LW.bandO.ueberlauf && LW.bandO.ueberlauf.pruefe) LW.bandO.ueberlauf.pruefe();
    rovRichten();
    richteTipps();
  }

  function aktKontextSig() {
    var d = LW.zustand.doc;
    var ks = kontextStand();
    return (d ? d.art : 'none') + '|' + (ks.art || '') + '|' + (ks.ids || []).join(',') + '|' + seitenWort();
  }

  /* ---------- Zustaende aktualisieren (grau, gedrueckt, Farbe, Tipps) ---------- */
  function aktualisiere() {
    if (LW.bandO) LW.bandO.laeufe++;
    if (gezeigtSig && aktKontextSig() !== gezeigtSig) {
      zeichneReiter();
      zeichneInhalt(false);
      return;
    }
    knoepfe.forEach(function (item) {
      var t = item.t, haupt = item.haupt, pfeil = item.pfeil, id = befehlVon(t);
      if (t.f && H.marke) {
        var m = haupt.querySelector('.lw-marke-stand'), echt = !!(LW.echt && LW.echt[t.f]);
        if (m && (m.getAttribute('data-stand') === 'echt') !== echt) m.replaceWith(H.marke(t.f));
      }
      var grund = (!id || !LW.befehle[id]) ? null : grundVon(t);
      if (grund) {
        setzeAttr(haupt, 'aria-disabled', 'true');
        setzeAttr(haupt, 'aria-description', grund);
        if (pfeil && !t.f) setzeAttr(pfeil, 'aria-disabled', 'true');
      } else {
        entferneAttr(haupt, 'aria-disabled');
        entferneAttr(haupt, 'aria-description');
        if (pfeil) entferneAttr(pfeil, 'aria-disabled');
      }
      var tipp = tippVon(t, grund);
      if (tipp) setzeAttr(haupt, 'data-tipp', tipp); else entferneAttr(haupt, 'data-tipp');
      var def = id && LW.befehle[id], ged = t.gedrueckt || (def && def.gedrueckt);
      if (ged) setzeAttr(haupt, 'aria-pressed', ged() ? 'true' : 'false');
      if (t.farbe && H.zielWert) {
        var f = H.zielWert('farbe'), strich = haupt.querySelector('.lw-band-farbe i');
        var fz = /^#[0-9a-fA-F]{3,8}$/.test(f || '') ? f : '#2C100E';
        if (strich && strich.getAttribute('data-farbe') !== fz) {
          strich.setAttribute('data-farbe', fz); strich.style.backgroundColor = fz;
        }
      }
    });
    aktualisierer.forEach(function (fn) { try { fn(); } catch (e) { /* weiter */ } });
    rovRichten();
    richteTipps();
  }

  function richteTipps() {
    var band = document.getElementById('lw-band'); if (!band || !band.offsetWidth) return;
    if (!tippMass) { try { tippMass = document.createElement('canvas').getContext('2d'); } catch (e) { tippMass = null; } }
    if (!tippMass) return;
    tippMass.font = '500 12px ' + (getComputedStyle(band).fontFamily || 'sans-serif');
    Array.prototype.forEach.call(band.querySelectorAll('#lw-band-o-inhalt [data-tipp]'), function (elB) {
      if (elB.hidden || !elB.offsetWidth) return;
      var r = elB.getBoundingClientRect(), halb = (tippMass.measureText(elB.getAttribute('data-tipp')).width + 24) / 2, mitte = r.left + r.width / 2;
      elB.classList.toggle('lw-band-tipp--ab-links', mitte - halb < 6);
      elB.classList.toggle('lw-band-tipp--ab-rechts', mitte - halb >= 6 && mitte + halb > window.innerWidth - 6);
    });
  }

  /* ---------- Namensschild (V2/B2): ein einziges Element im body, nie vom Band abgeschnitten ---------- */
  var tippEl = null, tippZiel = null, tippUhr = 0;
  function tippElement() {
    if (tippEl && tippEl.parentNode) return tippEl;
    tippEl = document.getElementById('lw-tipp');
    if (!tippEl) {
      tippEl = document.createElement('div');
      tippEl.id = 'lw-tipp'; tippEl.setAttribute('role', 'tooltip'); tippEl.hidden = true;
      document.body.appendChild(tippEl);
    }
    return tippEl;
  }
  function tippZu() {
    clearTimeout(tippUhr); tippZiel = null;
    if (tippEl && !tippEl.hidden) tippEl.hidden = true;
  }
  function tippZeige(ziel) {
    if (!ziel || !ziel.isConnected || !ziel.offsetWidth) return;
    var text = ziel.getAttribute('data-tipp'); if (!text) return;
    var grund = ziel.getAttribute('aria-disabled') === 'true' && ziel.getAttribute('aria-description');
    var e = tippElement();
    e.textContent = grund ? 'Geht hier nicht: ' + grund : text;
    e.hidden = false;
    var r = ziel.getBoundingClientRect(), w = e.offsetWidth, h = e.offsetHeight, b = window.innerWidth, hh = window.innerHeight;
    var x = Math.max(6, Math.min(r.left + r.width / 2 - w / 2, b - w - 6));
    var y = r.bottom + 3;
    if (y + h > hh - 6) y = Math.max(6, r.top - h - 3);
    e.style.left = Math.round(x) + 'px'; e.style.top = Math.round(y) + 'px';
  }
  function tippPlane(ziel) {
    if (ziel === tippZiel) return;
    tippZu(); tippZiel = ziel;
    if (ziel) tippUhr = setTimeout(function () { tippZeige(ziel); }, 300);
  }
  function tippHerkunft(t) { return t && t.closest ? t.closest('#lw-band-o-inhalt [data-tipp]') : null; }
  document.addEventListener('mouseover', function (ev) {
    if (ev.target.closest && ev.target.closest('#lw-tipp')) return;   // Zeiger darf auf das Namensschild wechseln (lesbar, WCAG 1.4.13)
    var z = tippHerkunft(ev.target); if (z || tippZiel) tippPlane(z); });
  document.addEventListener('focusin', function (ev) {
    var z = tippHerkunft(ev.target);
    if (z && (z.matches(':focus-visible') || ev.target.matches(':focus-visible'))) tippPlane(z); else if (tippZiel) tippZu();
  });
  document.addEventListener('focusout', function () { tippZu(); });
  document.addEventListener('mousedown', function () { tippZu(); }, true);
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && tippEl && !tippEl.hidden) { tippZu(); }
  }, true);
  window.addEventListener('scroll', tippZu, true);
  window.addEventListener('resize', tippZu);
  var rovUhr = 0;
  window.addEventListener('resize', function () { clearTimeout(rovUhr); rovUhr = setTimeout(rovRichten, 250); });   // Ueberlauf blendet Gruppen ein/aus

  /* ---------- Start: Menueband aktivieren (NO-01: immer Office-Anordnung) ---------- */
  function starteBand() {
    var b = sichereBehaelter(); if (!b) return;
    b.band.classList.add('lw-band--office');
    if (b.klappe) b.klappe.setAttribute('aria-controls', 'lw-band-o-inhalt');
    zeichneReiter();
    zeichneInhalt(false);
    requestAnimationFrame(function () { if (LW.glas && LW.glas.zonenLage) LW.glas.zonenLage(); });
  }

  /* P1 (PERF-21): Auffrischen gebündelt. Sonst 60 ms nach dem letzten Anlass. Wird gerade getippt (Ereignis «tippt» vor weniger als
     TIPP_RUHE ms), wartet das Band, bis eine Pause von TIPP_RUHE ms entsteht, höchstens aber TIPP_MAX ms seit dem ersten aufgeschobenen
     Anlass. So rechnet das Band beim schnellen Tippen nicht nach jedem Zeichen alle Befehle durch, bleibt aber spätestens nach einer
     Sekunde aktuell. LW.bandO.laeufe zählt die Durchgänge (für Prüfungen). Rückweg: LW.bandO.tippRuhe = 0. */
  var timer = null, letztesTippen = -1e9, ersterAufschub = 0, TIPP_MAX = 1000;
  LW.an('tippt', function () { letztesTippen = Date.now(); });
  function plane() {
    clearTimeout(timer);
    var jetzt = Date.now(), ruhe = LW.bandO ? LW.bandO.tippRuhe : 0, warte = 60;
    if (ruhe > 0 && jetzt - letztesTippen < ruhe) {
      if (!ersterAufschub) ersterAufschub = jetzt;
      warte = Math.max(60, Math.min(ruhe, ersterAufschub + TIPP_MAX - jetzt));
    }
    timer = setTimeout(function () {
      ersterAufschub = 0;
      if (LW.bandKontext && LW.bandKontext.pruefe) {
        var kontextNeu = LW.bandKontext.pruefe();
        if (kontextNeu) return;
      }
      aktualisiere();
    }, warte);
  }

  /* ---------- Oeffentliche API LW.bandO ---------- */
  LW.bandO = {
    reiter: function (id, fokus) {
      var r = reiterVon(id); if (!r) return;
      var neu = aktiv !== id;
      aktiv = id;
      if (!r.kontext) zurueck = id;
      zeichneReiter();
      zeichneInhalt(neu);
      if (fokus) {
        var btn = document.getElementById('lw-bo-reiter-' + id);
        if (btn) btn.focus();
      }
    },
    zeige: function (id) { LW.bandO.reiter(id, false); },
    aktiv: function () { return aktiv; },
    zurueck: function () { return zurueck; },
    setzeAktivOhneFokus: function (id) { aktiv = id; },
    teilTyp: function (name, fn) {
      typen[name] = fn;
      if (document.getElementById('lw-band-o-inhalt')) zeichneInhalt(false);
    },
    aktualisiererHinzu: function (fn) { aktualisierer.push(fn); },
    neuZeichnen: function (mitReiter) {
      if (mitReiter !== false) zeichneReiter();
      zeichneInhalt(false);
    },
    aktualisiere: aktualisiere,
    laeufe: 0,
    tippRuhe: 250,
    istOffice: istOffice,
    sichtbareReiter: sichtbareReiter,
    ueberlauf: null
  };

  LW.bandReiter = LW.bandO.reiter;

  LW.an('start', starteBand);
  LW.an('doc-geladen', function () {
    if (LW.bandKontext && LW.bandKontext.pruefe) LW.bandKontext.pruefe();
    zeichneReiter();
    zeichneInhalt(false);
  });
  ['auswahl', 'doc-geaendert', 'funktion-echt', 'modus', 'befehl-neu', 'hilfe', 'schutz', 'ansicht', 'lineal'].forEach(function (ev) {
    LW.an(ev, plane);
  });
})();
