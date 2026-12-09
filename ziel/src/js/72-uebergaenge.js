/* == 72-uebergaenge.js: Folienübergänge (P20). Besitzer: Paket B (Etappe 5) ==
   Modell (AUFBAU §17): seite.uebergang = { art, dauer (s), richtung, auto: null | Sekunden }. Er gehört zur Folie, die HEREINKOMMT.
   art fehlt = keiner (dann kann trotzdem «automatisch weiter» gesetzt sein). richtung = Seite, von der die neue Folie kommt;
   bei «teilen» 'waagrecht' | 'senkrecht'. dauer 0,2 bis 5 s, Vorgabe 0,6.
   Abspielen: LW.schau.uebergang(fn). Alt und neu liegen im Blatt übereinander und werden mit der Web Animations API bewegt.
   Das Promise wird immer erfüllt (Ende, Abbruch durch schnelles Weiterblättern, Ende der Vorführung, Sicherheitszeit).
   Befehl: uebergang.zeigen (Dialog). Nicht gebaut: eigene Übergänge, Ton beim Übergang. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el, S = LW.schau, O = LW.objekte;
  var U = LW.uebergaenge = {};

  var ARTEN = [['keiner', 'Keiner'], ['ueberblenden', 'Überblenden'], ['schieben', 'Schieben'], ['wischen', 'Wischen'], ['aufdecken', 'Aufdecken'],
    ['teilen', 'Teilen'], ['zoomen', 'Zoomen'], ['schwarzblende', 'Schwarzblende']];
  var SEITEN = [['rechts', 'Von rechts'], ['links', 'Von links'], ['oben', 'Von oben'], ['unten', 'Von unten']];
  var TEILEN = [['waagrecht', 'Waagrecht (von der Mitte nach links und rechts)'], ['senkrecht', 'Senkrecht (von der Mitte nach oben und unten)']];
  U.ARTEN = ARTEN.slice(1).map(function (a) { return a[0]; });
  function artName(a) { for (var i = 0; i < ARTEN.length; i++) if (ARTEN[i][0] === a) return ARTEN[i][1]; return 'Keiner'; }
  function richtungen(art) { return art === 'teilen' ? TEILEN : (art === 'schieben' || art === 'wischen' || art === 'aufdecken') ? SEITEN : null; }
  function hatRichtung(art) { return !!richtungen(art); }
  function zahl(v, min, max, vorgabe) { v = parseFloat(String(v).replace(',', '.')); if (!isFinite(v)) return vorgabe; return Math.max(min, Math.min(max, v)); }
  function reduziert() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  U.reduziert = reduziert;

  /* Macht aus beliebigen Werten ein sauberes Übergangs-Objekt (oder null, wenn weder Übergang noch Automatik gesetzt ist). */
  function normiere(u) {
    if (!u || typeof u !== 'object') return null;
    var art = U.ARTEN.indexOf(u.art) >= 0 ? u.art : null;
    var auto = u.auto == null || u.auto === '' ? null : zahl(u.auto, 0.5, 3600, null);
    if (!art && !auto) return null;
    var r = richtungen(art), ok = r && r.some(function (x) { return x[0] === u.richtung; });
    var n = { dauer: zahl(u.dauer, 0.2, 5, 0.6), richtung: ok ? u.richtung : (art === 'teilen' ? 'waagrecht' : 'rechts'), auto: auto };
    if (art) n.art = art;
    return n;
  }
  U.normiere = normiere;

  /* ---------- Abspielen ---------- */
  var laufend = null;
  var G = { rechts: [1, 0], links: [-1, 0], oben: [0, -1], unten: [0, 1] };
  function tr(x, y) { return (x * 100) + '% ' + (y * 100) + '%'; }
  var VON = { rechts: 'inset(0 0 0 100%)', links: 'inset(0 100% 0 0)', oben: 'inset(0 0 100% 0)', unten: 'inset(100% 0 0 0)' };
  U.abbrechen = function () { if (laufend) laufend.ende(); };
  /* Spielt den Übergang zwischen zwei Elementen, die in behaelter übereinander liegen (neu oben). Gibt immer ein Promise zurück, das erfüllt wird. */
  U.spiele = function (alt, neu, behaelter, u) {
    U.abbrechen();
    var ms = Math.round(u.dauer * 1000), anims = [], extra = [], fertig = false, erfuellt, timer;
    var p = new Promise(function (ok) { erfuellt = ok; });
    var l = {
      ende: function () {
        if (fertig) return; fertig = true; clearTimeout(timer);
        anims.forEach(function (a) { try { a.cancel(); } catch (e) { /* schon weg */ } });
        extra.forEach(function (x) { if (x.parentNode) x.remove(); });
        if (alt) alt.style.zIndex = ''; if (neu) neu.style.zIndex = '';
        behaelter.classList.remove('lw-uebergang-laeuft');
        if (laufend === l) laufend = null;
        erfuellt();
      }
    };
    laufend = l;
    try {
      behaelter.classList.add('lw-uebergang-laeuft');
      var opt = { duration: ms, easing: 'ease-in-out', fill: 'both' }, lin = { duration: ms, easing: 'linear', fill: 'both' };
      var g = G[u.richtung] || G.rechts;
      function an(e, kf, o) { if (e && e.animate) anims.push(e.animate(kf, o)); }
      switch (u.art) {
        case 'ueberblenden': an(neu, [{ opacity: 0 }, { opacity: 1 }], lin); break;
        case 'schieben':
          an(neu, [{ translate: tr(g[0], g[1]) }, { translate: '0% 0%' }], opt);
          an(alt, [{ translate: '0% 0%' }, { translate: tr(-g[0], -g[1]) }], opt); break;
        case 'wischen': an(neu, [{ clipPath: VON[u.richtung] || VON.rechts }, { clipPath: 'inset(0 0 0 0)' }], opt); break;
        case 'aufdecken':
          if (alt) alt.style.zIndex = '2'; if (neu) neu.style.zIndex = '1';
          an(alt, [{ translate: '0% 0%' }, { translate: tr(-g[0], -g[1]) }], opt); break;
        case 'teilen': an(neu, [{ clipPath: u.richtung === 'senkrecht' ? 'inset(50% 0 50% 0)' : 'inset(0 50% 0 50%)' }, { clipPath: 'inset(0 0 0 0)' }], opt); break;
        case 'zoomen': an(neu, [{ scale: '0.3', opacity: 0 }, { scale: '1', opacity: 1 }], opt); break;
        case 'schwarzblende':
          var s = el('div', { class: 'lw-uebergang-schwarz', 'aria-hidden': 'true' }); behaelter.appendChild(s); extra.push(s);
          an(s, [{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], lin);
          an(neu, [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.5001 }, { opacity: 1 }], lin); break;
        default: break;
      }
    } catch (e) { console.error('LW Übergang', e); l.ende(); return p; }
    timer = setTimeout(l.ende, ms + 400);   // Sicherheit: nie hängen bleiben (auch wenn das Fenster im Hintergrund ist)
    Promise.all(anims.map(function (a) { return a.finished; })).then(l.ende, l.ende);
    return p;
  };

  /* Die Bühne ruft nur vorwärts; rückwärts gibt es keinen Übergang. */
  var letzter = null;   // { neu, p } für die Automatik
  if (S && S.uebergang) S.uebergang(function (a) {
    letzter = null;
    if (a.rueckwaerts) return null;
    var u = normiere(a.seite && a.seite.uebergang);
    if (!u || !u.art || reduziert()) return null;
    var p = U.spiele(a.alt, a.neu, a.blatt, u);
    letzter = { neu: a.neu, p: p };
    return p;
  });

  /* ---------- Automatisch weiter ---------- */
  var autoTimer = null;
  function stopAuto() { clearTimeout(autoTimer); autoTimer = null; }
  U.autoLaeuft = function () { return autoTimer != null; };
  function planeAuto() {
    stopAuto();
    if (!S || !S.laeuft()) return;
    var st = S.zustand(); if (!st || st.pause || st.amEnde) return;
    var doc = S.doc(), seite = doc && doc.seiten[st.index], u = seite && normiere(seite.uebergang);
    if (!u || !u.auto) return;
    if (st.schritt < st.schritte) return;        // erst wenn alle Schritte der Folie gezeigt sind
    if (st.index >= st.anzahl - 1) return;       // auf der letzten Folie beendet nichts von selbst die Vorführung
    var sid = st.seitenId;
    autoTimer = setTimeout(function spaeter() {
      autoTimer = null;
      var s2 = S.laeuft() ? S.zustand() : null;
      if (!s2 || s2.pause || s2.amEnde || s2.seitenId !== sid || s2.schritt < s2.schritte) return;
      /* Übersicht, Rechtsklick-Menü oder Dialog offen: nicht blättern, später noch einmal schauen */
      if (document.querySelector('.lw-schau-uebersicht, .lw-menu, .lw-dialog')) { autoTimer = setTimeout(spaeter, 1000); return; }
      S.weiter();
    }, u.auto * 1000);
  }
  LW.an('schau-folie', function (ev) {
    stopAuto();
    if (letzter && ev && letzter.neu === ev.el) { var p = letzter.p, el0 = ev.el; p.then(function () { if (S.laeuft() && S.folieEl() === el0) planeAuto(); }); }   // die Zeit zählt ab dem Ende des Übergangs
    else planeAuto();
  });
  LW.an('schau-schritt', planeAuto);
  LW.an('schau-ansicht', planeAuto);
  function aufraeumen() { stopAuto(); U.abbrechen(); letzter = null; }
  LW.an('schau-ende', aufraeumen);
  LW.an('schau-start', aufraeumen);
  LW.an('doc-geladen', aufraeumen);

  /* ---------- Zeichen an der Folie in der Anzeige ---------- */
  var markeTimer = null;
  function markiere() {
    var b = document.getElementById('lw-seiten'), d = LW.zustand.doc; if (!b || !d) return;
    var an = LW.zustand.modus === 'bearbeiten' && LW.zustand.ansicht === 'editor';
    Array.prototype.forEach.call(b.querySelectorAll('.lw-seite[data-seite]'), function (sEl) {
      var s = LW.seite(sEl.getAttribute('data-seite')), u = s && normiere(s.uebergang), m = sEl.querySelector(':scope > .lw-ueb-marke');
      if (!u || !an) { if (m) m.remove(); return; }
      var text = (u.art ? 'Übergang: ' + artName(u.art) : 'Weiter nach ' + u.auto + ' s') + (u.art && u.auto ? ', weiter nach ' + u.auto + ' s' : '');
      if (!m) { m = el('div', { class: 'lw-ueb-marke lw-beigabe', contenteditable: 'false', role: 'img' }); sEl.appendChild(m); }
      if (m.getAttribute('aria-label') !== text) { m.setAttribute('aria-label', text); m.title = text; m.textContent = u.art ? 'Übergang' : 'Auto'; }
    });
  }
  function planeMarke() { clearTimeout(markeTimer); markeTimer = setTimeout(markiere, 40); }
  /* P1 (PERF-07): gemeinsamer Beobachter (00-kern.js); das Zeichen hängt direkt an der Seite, darum nur Änderungen auf Seitenebene, nicht jedes Tippen */
  LW.beobachteSeiten(function (liste) { if (LW.seitenEbene(liste)) planeMarke(); });
  ['doc-geaendert', 'doc-geladen', 'modus'].forEach(function (e) { LW.an(e, planeMarke); });

  /* ---------- Dialog ---------- */
  function wort() { var d = LW.zustand.doc; return d && d.art === 'praesentation' ? 'Folie' : 'Seite'; }
  function grund() {
    var g = O ? O.grund() : true; if (g !== true) return g;
    if (LW.zustand.ansicht !== 'editor') return 'Öffne zuerst das Dokument im Editor.';
    return true;
  }
  function aktuelleSeite() { var d = LW.zustand.doc; return LW.seite(LW.zustand.seitenId) || (d && d.seiten[0]); }

  function vorschauKasten() {
    var box = el('div', { class: 'lw-ueb-vorschau lw-hell', 'aria-hidden': 'true' });
    var a = el('div', { class: 'lw-ueb-bild lw-ueb-bild--a' }, el('span', { text: 'Vorher' }));
    var b = el('div', { class: 'lw-ueb-bild lw-ueb-bild--b' }, el('span', { text: 'Nachher' }));
    box.appendChild(a); box.appendChild(b);
    var oben = b, unten = a;
    return {
      el: box,
      spiele: function (u) {
        var alt = oben, neu = unten;
        alt.style.visibility = 'visible'; neu.style.visibility = 'visible';
        box.appendChild(neu);   // die neue liegt oben
        oben = neu; unten = alt;
        if (!u.art || reduziert()) { alt.style.visibility = 'hidden'; return Promise.resolve(); }
        return U.spiele(alt, neu, box, u).then(function () { alt.style.visibility = 'hidden'; });
      },
      ende: function () { U.abbrechen(); }
    };
  }

  function dialog() {
    var g = grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc, seite = aktuelleSeite(); if (!seite) return false;
    var sid = seite.id, nr = doc.seiten.indexOf(seite) + 1;
    /* Mehrere Folien gewählt (11-seiten.js): Der Übergang gilt für alle gewählten. */
    var wahl = (LW.seitenWahl ? LW.seitenWahl() : []).filter(function (id) { return doc.seiten.some(function (s) { return s.id === id; }); });
    if (wahl.length < 2 || wahl.indexOf(sid) < 0) wahl = [sid];
    var u0 = normiere(seite.uebergang) || { dauer: 0.6, richtung: 'rechts', auto: null };
    var art = u0.art || 'keiner', knoepfe = [];

    var galerie = el('div', { class: 'lw-ueb-galerie', role: 'group', 'aria-label': 'Übergang wählen' });
    ARTEN.forEach(function (a) {
      var b = el('button', { type: 'button', class: 'lw-ueb-knopf lw-wahlkarte lw-w', 'aria-label': a[1], 'aria-pressed': 'false', data: { art: a[0] }, on: { click: function () { art = a[0]; zeige(); vorschau(); } } },
        [el('span', { class: 'lw-hell lw-ueb-symbol lw-ueb-symbol--' + a[0], 'aria-hidden': 'true' }), el('span', { text: a[1] })]);
      knoepfe.push(b); galerie.appendChild(b);
    });
    galerie.addEventListener('keydown', function (e) {
      var i = knoepfe.indexOf(document.activeElement); if (i < 0) return;
      var n = knoepfe.length, z = null;
      if (e.key === 'ArrowRight') z = Math.min(n - 1, i + 1);
      else if (e.key === 'ArrowLeft') z = Math.max(0, i - 1);
      else if (e.key === 'ArrowDown') z = Math.min(n - 1, i + 4);
      else if (e.key === 'ArrowUp') z = Math.max(0, i - 4);
      else if (e.key === 'Home') z = 0;
      else if (e.key === 'End') z = n - 1;
      if (z != null) { e.preventDefault(); knoepfe.forEach(function (b, k) { b.tabIndex = k === z ? 0 : -1; }); knoepfe[z].focus(); }
    });

    var dauer = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '0.2', max: '5', step: '0.1', 'data-feld': 'dauer', 'aria-label': 'Dauer in Sekunden' });
    dauer.value = String(u0.dauer);
    var rich = el('select', { class: 'lw-auswahl', 'data-feld': 'richtung', 'aria-label': 'Richtung' });
    var autoAn = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'auto-an' });
    var autoSek = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '0.5', max: '3600', step: '0.5', 'data-feld': 'auto', 'aria-label': 'Sekunden bis zum automatischen Weiterschalten' });
    autoAn.checked = !!u0.auto; autoSek.value = String(u0.auto || 5); autoSek.disabled = !autoAn.checked;
    autoAn.addEventListener('change', function () { autoSek.disabled = !autoAn.checked; });
    var alle = el('input', { type: 'checkbox', class: 'lw-schalter', 'data-feld': 'alle' });
    var zeileDauer = el('label', { class: 'lw-feld' }, [el('span', { text: 'Dauer (Sekunden)' }), dauer]);
    var zeileRich = el('label', { class: 'lw-feld' }, [el('span', { text: 'Richtung' }), rich]);
    var vs = vorschauKasten();
    var vsKnopf = ui.knopf('Vorschau', 'ghost', function () { vorschau(); });
    vsKnopf.setAttribute('data-knopf', 'vorschau');
    var richWert = u0.richtung;

    function fuelleRichtung() {
      var r = richtungen(art); rich.textContent = '';
      if (!r) return;
      r.forEach(function (x) { rich.appendChild(el('option', { value: x[0], text: x[1] })); });
      rich.value = r.some(function (x) { return x[0] === richWert; }) ? richWert : r[0][0];
    }
    rich.addEventListener('change', function () { richWert = rich.value; vorschau(); });
    function zeige() {
      knoepfe.forEach(function (b) { var ist = b.getAttribute('data-art') === art; b.setAttribute('aria-pressed', ist ? 'true' : 'false'); b.tabIndex = ist ? 0 : -1; });   // ein Tabstopp in der Galerie, dann Pfeiltasten
      zeileDauer.hidden = art === 'keiner'; zeileRich.hidden = !hatRichtung(art); fuelleRichtung();
      vsKnopf.disabled = art === 'keiner';
    }
    function lies() {
      var n = { dauer: zahl(dauer.value, 0.2, 5, 0.6), richtung: hatRichtung(art) ? rich.value : (u0.richtung || 'rechts'), auto: autoAn.checked ? zahl(autoSek.value, 0.5, 3600, 5) : null };
      if (art !== 'keiner') n.art = art;
      return normiere(n);
    }
    function vorschau() { var u = lies(); if (u && u.art) vs.spiele(u); }

    var hinweis = reduziert() ? el('p', { class: 'lw-text-leise', text: 'Dein Gerät ist auf «weniger Bewegung» gestellt. Die Folien wechseln dann ohne Bewegung.' }) : null;
    var inhalt = el('div', { class: 'lw-ueb-dialog lw-feldgruppe' }, [
      el('p', { class: 'lw-text-leise', text: (wahl.length > 1 ? 'Der Übergang gilt für die ' + wahl.length + ' gewählten ' + (doc.art === 'praesentation' ? 'Folien' : 'Seiten') + ', jeweils beim Hereinkommen.' : 'Der Übergang gilt für das Hereinkommen von ' + wort() + ' ' + nr + '.') + ' Er läuft nur vorwärts.' }),
      galerie,
      el('div', { class: 'lw-feld-reihe lw-ueb-reihe' }, [zeileDauer, zeileRich]),
      el('div', { class: 'lw-feld-reihe lw-ueb-reihe' }, [
        el('label', { class: 'lw-schalter-zeile' }, [autoAn, document.createTextNode('Automatisch weiter nach')]), autoSek, el('span', { text: 'Sekunden' })]),
      el('p', { class: 'lw-text-leise', text: 'Automatisch weiter gilt erst, wenn alle Schritte der ' + wort() + ' gezeigt sind.' }),
      el('label', { class: 'lw-schalter-zeile' }, [alle, document.createTextNode('Für alle ' + (doc.art === 'praesentation' ? 'Folien' : 'Seiten') + ' übernehmen')]),
      hinweis,
      el('div', { class: 'lw-ueb-vorschau-zeile' }, [vs.el, vsKnopf])
    ]);
    zeige();
    var dlg = ui.dialog({ titel: 'Übergang', breite: 560, klasse: 'lw-dialog--uebergang', eingabe: true, inhalt: inhalt, beimSchliessen: function () { vs.ende(); }, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Übernehmen', art: 'haupt', aktion: function () {
        var neu = lies(), fuerAlle = alle.checked;
        var ids = fuerAlle ? doc.seiten.map(function (s) { return s.id; }) : wahl;
        var aendert = fuerAlle || wahl.length > 1 || JSON.stringify(neu) !== JSON.stringify(normiere(seite.uebergang));
        if (!aendert) return true;
        LW.aendern(fuerAlle ? 'Übergang für alle übernehmen' : 'Übergang', function (d) {
          d.seiten.forEach(function (s) {
            if (ids.indexOf(s.id) < 0) return;
            if (neu) s.uebergang = JSON.parse(JSON.stringify(neu)); else delete s.uebergang;
          });
        }, { seiten: ids });
        return true;
      } }
    ] });
    // Fokus gleich auf den gewählten Übergang (ohne Verzögerung; der Kern lässt einen Fokus im Dialog stehen)
    knoepfe.filter(function (b) { return b.getAttribute('data-art') === art; })[0].focus();
    return !!dlg;
  }
  U.dialog = dialog;

  LW.befehl('uebergang.zeigen', { titel: 'Übergang …', funktion: 'P20', aktiv: grund, ausfuehren: dialog });
})();
(function () { 'use strict'; window.LW.funktionEcht('P20', 'uebergang.zeigen'); })();   // belegt durch tests/test_uebergaenge.py
