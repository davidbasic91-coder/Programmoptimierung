/* == 73-animationen.js: Animationen auf der Folie (P21). Besitzer: Paket B (Etappe 5) ==
   Modell (AUFBAU §17): seite.animationen = [ { id, ziel: rahmenId, absatz: null | blockId, gruppe, effekt, start, dauer (s), verzoegerung (s), richtung } ]
   Die Reihenfolge der Liste ist die Reihenfolge des Ablaufs. Zwölf Effekte: Eingang erscheinen, einblenden, einfliegen, zoomen;
   Betonung pulsieren, farbe, vergroessern, wackeln; Ausgang verschwinden, ausblenden, hinausfliegen, verkleinern.
   Schritte: jeder Eintrag mit Start «klick» beginnt einen neuen Schritt, «mit» läuft gleichzeitig mit dem vorherigen, «nach» im Anschluss.
   LW.schau.ablauf(fn) liefert der Bühne { schritte, zeige(k, sofort) }. Ziele ohne Rahmen oder Absatz werden übersprungen.
   Befehl: animation.zeigen (Dialog «Animationen dieser Folie»). Nicht gebaut: Bewegungspfade, Auslöser durch Klick auf ein anderes Objekt.
   Beginnt die Liste mit «mit» oder «nach», läuft der erste Schritt beim Betreten der Folie von selbst (ablauf.auto, die Bühne ruft zeige(1)). Vereinfachung:
   «vergrössern» bleibt bestehen (Faktor 1,25), die anderen Betonungen kehren zurück. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el, S = LW.schau, E = LW.editor, O = LW.objekte;
  var A = LW.animationen = {};

  var EFFEKTE = [
    ['erscheinen', 'Erscheinen', 'eingang'], ['einblenden', 'Einblenden', 'eingang'], ['einfliegen', 'Einfliegen', 'eingang'], ['zoomen', 'Zoomen', 'eingang'],
    ['pulsieren', 'Pulsieren', 'betonung'], ['farbe', 'Farbe wechseln', 'betonung'], ['vergroessern', 'Vergrössern', 'betonung'], ['wackeln', 'Wackeln', 'betonung'],
    ['verschwinden', 'Verschwinden', 'ausgang'], ['ausblenden', 'Ausblenden', 'ausgang'], ['hinausfliegen', 'Hinausfliegen', 'ausgang'], ['verkleinern', 'Verkleinern', 'ausgang']];
  var GRUPPEN = [['eingang', 'Eingang'], ['betonung', 'Betonung'], ['ausgang', 'Ausgang']];
  var STARTS = [['klick', 'Bei Klick'], ['mit', 'Mit vorherigem'], ['nach', 'Nach vorherigem']];
  var RICHTUNGEN = [['links', 'Links'], ['rechts', 'Rechts'], ['oben', 'Oben'], ['unten', 'Unten']];
  A.EFFEKTE = EFFEKTE.map(function (e) { return e[0]; });
  function effektDef(id) { for (var i = 0; i < EFFEKTE.length; i++) if (EFFEKTE[i][0] === id) return EFFEKTE[i]; return null; }
  function name(liste, id) { for (var i = 0; i < liste.length; i++) if (liste[i][0] === id) return liste[i][1]; return id; }
  function zahl(v, min, max, vorgabe) { v = parseFloat(String(v).replace(',', '.')); if (!isFinite(v)) return vorgabe; return Math.max(min, Math.min(max, v)); }
  function reduziert() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function fliegt(effekt) { return effekt === 'einfliegen' || effekt === 'hinausfliegen'; }
  function sel(id) { return String(id).replace(/["\\]/g, ''); }

  /* Sauberer Eintrag (oder null, wenn der Effekt unbekannt ist). Die Gruppe folgt immer dem Effekt. */
  function norm(a) {
    if (!a || typeof a !== 'object') return null;
    var d = effektDef(a.effekt); if (!d) return null;
    return { id: a.id, ziel: a.ziel, absatz: a.absatz || null, gruppe: d[2], effekt: d[0], start: ['klick', 'mit', 'nach'].indexOf(a.start) >= 0 ? a.start : 'klick',
      dauer: zahl(a.dauer, 0.1, 10, 0.5), verzoegerung: zahl(a.verzoegerung, 0, 10, 0), richtung: ['links', 'rechts', 'oben', 'unten'].indexOf(a.richtung) >= 0 ? a.richtung : 'unten' };
  }
  A.normiere = norm;
  function zielEl(folie, a) {
    var r = folie.querySelector('[data-rahmen="' + sel(a.ziel) + '"]'); if (!r) return null;
    if (!a.absatz) return r;
    return r.querySelector('[data-block="' + sel(a.absatz) + '"]');
  }

  /* ---------- Abspielen ---------- */
  var instanzen = [], aktuellerAblauf = null;
  /* Baut den Ablauf einer Folie. folieEl ist die gezeichnete Seite (Bühne oder Vorschau). Gibt null zurück, wenn es nichts zu tun gibt. */
  A.baueAblauf = function (seite, folieEl, doc) {
    var eintraege = [];
    (seite.animationen || []).forEach(function (a0) {
      var a = norm(a0); if (!a) return;
      var z = zielEl(folieEl, a); if (z) eintraege.push({ a: a, el: z, t0: 0, t1: 0 });
    });
    if (!eintraege.length) return null;
    var schritte = [];
    eintraege.forEach(function (e, i) { if (i === 0 || e.a.start === 'klick') schritte.push([]); schritte[schritte.length - 1].push(e); });
    schritte.forEach(function (st) {   // Zeiten im Schritt (Sekunden ab dem Klick)
      st.forEach(function (e, i) {
        var base = i === 0 ? 0 : e.a.start === 'nach' ? st[i - 1].t1 : st[i - 1].base;
        e.base = base; e.t0 = base + e.a.verzoegerung; e.t1 = e.t0 + (e.a.effekt === 'erscheinen' || e.a.effekt === 'verschwinden' ? 0.001 : e.a.dauer);
      });
    });
    var ziele = [], anfang = [];
    eintraege.forEach(function (e) { if (ziele.indexOf(e.el) < 0) { ziele.push(e.el); anfang.push(e.a.gruppe !== 'eingang'); } });
    var n = schritte.length, aktuell = 0, laufende = [], timer = null, tot = false;

    function stoppe() {
      clearTimeout(timer); timer = null;
      laufende.forEach(function (x) { try { x.cancel(); } catch (e) { /* schon weg */ } });
      laufende = [];
    }
    /* Zustand nach k Schritten, ohne Bewegung */
    function stelle(k) {
      var sicht = anfang.slice(), gross = ziele.map(function () { return false; });
      for (var i = 0; i < k && i < n; i++) schritte[i].forEach(function (e) {
        var zi = ziele.indexOf(e.el);
        if (e.a.gruppe === 'eingang') sicht[zi] = true; else if (e.a.gruppe === 'ausgang') sicht[zi] = false;
        else if (e.a.effekt === 'vergroessern') gross[zi] = true;
      });
      ziele.forEach(function (z, zi) { z.style.visibility = sicht[zi] ? '' : 'hidden'; z.style.scale = gross[zi] ? '1.25' : ''; });
    }
    function weg(e) {   // Strecke bis ausserhalb der Folie in px der Folie
      var fr = folieEl.getBoundingClientRect(), r = e.el.getBoundingClientRect(), f = folieEl.offsetWidth ? fr.width / folieEl.offsetWidth : 1;
      if (!f) f = 1;
      var d = e.a.richtung;
      if (d === 'links') return [-(r.right - fr.left) / f - 8, 0];
      if (d === 'rechts') return [(fr.right - r.left) / f + 8, 0];
      if (d === 'oben') return [0, -(r.bottom - fr.top) / f - 8];
      return [0, (fr.bottom - r.top) / f + 8];
    }
    function bewegung(e) {   // -> { kf, ms }
      var ms = Math.round(e.a.dauer * 1000), w;
      switch (e.a.effekt) {
        case 'erscheinen': return { kf: [{ opacity: 0 }, { opacity: 1 }], ms: 1 };
        case 'einblenden': return { kf: [{ opacity: 0 }, { opacity: 1 }], ms: ms, lin: true };
        case 'einfliegen': w = weg(e); return { kf: [{ translate: w[0] + 'px ' + w[1] + 'px' }, { translate: '0px 0px' }], ms: ms };
        case 'zoomen': return { kf: [{ scale: '0.2', opacity: 0 }, { scale: '1', opacity: 1 }], ms: ms };
        case 'pulsieren': return { kf: [{ scale: '1' }, { scale: '1.12', offset: 0.5 }, { scale: '1' }], ms: ms };
        case 'farbe': return { kf: [{ filter: 'none' }, { filter: 'hue-rotate(150deg) saturate(1.8)', offset: 0.5 }, { filter: 'none' }], ms: ms, lin: true };
        case 'vergroessern': return { kf: [{ scale: '1' }, { scale: '1.25' }], ms: ms };
        case 'wackeln': return { kf: [{ rotate: '0deg' }, { rotate: '-5deg', offset: 0.17 }, { rotate: '5deg', offset: 0.5 }, { rotate: '-3deg', offset: 0.83 }, { rotate: '0deg' }], ms: ms, lin: true };
        case 'verschwinden': return { kf: [{ opacity: 1 }, { opacity: 0 }], ms: 1 };
        case 'ausblenden': return { kf: [{ opacity: 1 }, { opacity: 0 }], ms: ms, lin: true };
        case 'hinausfliegen': w = weg(e); return { kf: [{ translate: '0px 0px' }, { translate: w[0] + 'px ' + w[1] + 'px' }], ms: ms };
        default: return { kf: [{ scale: '1', opacity: 1 }, { scale: '0', opacity: 0 }], ms: ms };   // verkleinern
      }
    }
    function spiele(k) {
      stoppe(); stelle(k - 1);
      var st = schritte[k - 1], ende = 0, fertig = [];
      st.forEach(function (e) { if (e.a.gruppe === 'eingang') e.el.style.visibility = ''; });
      st.forEach(function (e) {
        var b = bewegung(e);
        if (!e.el.animate) return;
        var an = e.el.animate(b.kf, { duration: b.ms, delay: Math.round(e.t0 * 1000), easing: b.lin ? 'linear' : 'ease-in-out', fill: 'both' });
        laufende.push(an); fertig.push(an.finished);
        ende = Math.max(ende, e.t1);
      });
      var fertigStellen = function () { if (tot) return; stoppe(); stelle(k); };
      timer = setTimeout(fertigStellen, Math.round(ende * 1000) + 400);   // Sicherheit, falls das Fenster im Hintergrund steht
      Promise.all(fertig).then(function () { if (aktuell === k && laufende.length) fertigStellen(); }, function () { /* abgebrochen */ });
    }
    var ablauf = {
      schritte: n,
      auto: eintraege[0].a.start !== 'klick',   // erste Animation ohne Klick: Die Bühne spielt Schritt 1 beim Betreten von selbst
      zeige: function (k, sofort) {
        if (tot) return;
        k = Math.max(0, Math.min(n, k | 0));
        var vor = aktuell; aktuell = k;
        if (sofort || reduziert() || k === 0 || k !== vor + 1) { stoppe(); stelle(k); return; }
        spiele(k);
      },
      /* Dauer eines Schrittes in Sekunden (für die Vorschau) */
      schrittDauer: function (k) { var st = schritte[k - 1]; return st ? st.reduce(function (m, e) { return Math.max(m, e.t1); }, 0) : 0; },
      laeuft: function () { return laufende.length > 0; },
      ende: function () { tot = true; stoppe(); }
    };
    stelle(0);
    return ablauf;
  };
  A.reduziert = reduziert;

  if (S && S.ablauf) S.ablauf(function (seite, folieEl, doc) {
    var ab = A.baueAblauf(seite, folieEl, doc);
    if (ab) instanzen.push(ab);
    aktuellerAblauf = ab;
    return ab;
  });
  function raeumeAuf(behalte) {
    instanzen = instanzen.filter(function (x) { if (x === behalte) return true; x.ende(); return false; });
  }
  LW.an('schau-folie', function () { raeumeAuf(aktuellerAblauf); });
  LW.an('schau-ende', function () { raeumeAuf(null); aktuellerAblauf = null; });
  LW.an('schau-start', function () { raeumeAuf(null); aktuellerAblauf = null; });

  /* ---------- Namen ---------- */
  function kurz(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function rahmenName(r) {
    if (!r) return null;
    if (r.typ === 'text') {
      var t = (r.bloecke || []).map(function (b) { return LW.textAus(b.html || ''); }).join(' ').trim();
      var l = r.rolle === 'titel' ? 'Titel' : r.rolle === 'inhalt' ? 'Inhalt' : 'Textrahmen';
      return t ? l + ' «' + kurz(t, 26) + '»' : l + ' (leer)';
    }
    var d = LW.rahmentypen && LW.rahmentypen[r.typ], n = (d && d.name) || 'Objekt', tx = '';
    try { tx = d && d.text ? d.text(r) : ''; } catch (e) { tx = ''; }
    return tx ? n + ' «' + kurz(tx, 22) + '»' : n;
  }
  function zielName(seite, a) {
    var r = null; (seite.rahmen || []).forEach(function (x) { if (x.id === a.ziel) r = x; });
    if (!r) return null;
    if (!a.absatz) return rahmenName(r);
    var b = null; (r.bloecke || []).forEach(function (x) { if (x.id === a.absatz) b = x; });
    if (!b) return null;
    return 'Absatz «' + kurz(LW.textAus(b.html || '') || (b.typ === 'tabelle' ? 'Tabelle' : b.typ), 26) + '» in ' + rahmenName(r);
  }
  A.zielName = zielName;

  /* ---------- Änderungen am Modell (je Handlung ein Schritt) ---------- */
  function seiteVon(sid) { return LW.seite(sid); }
  function neueAnim(rahmenId, absatz, effekt, start) {
    var d = effektDef(effekt);
    return { id: LW.neueId('a'), ziel: rahmenId, absatz: absatz || null, gruppe: d[2], effekt: effekt, start: start, dauer: 0.5, verzoegerung: 0, richtung: 'unten' };
  }
  function aendereListe(titel, sid, fn) {
    return LW.aendern(titel, function () { var s = seiteVon(sid); if (!Array.isArray(s.animationen)) s.animationen = []; fn(s.animationen, s); if (!s.animationen.length) delete s.animationen; }, { seiten: [sid] });
  }
  A.hinzufuegen = function (sid, eintraege) { return aendereListe('Animation hinzufügen', sid, function (l) { eintraege.forEach(function (e) { l.push(e); }); }); };
  A.setze = function (sid, id, werte) {
    return aendereListe('Animation ändern', sid, function (l) { l.forEach(function (a) { if (a.id === id) { Object.keys(werte).forEach(function (k) { a[k] = werte[k]; }); if (werte.effekt) a.gruppe = effektDef(werte.effekt)[2]; } }); });
  };
  A.verschiebe = function (sid, id, d) {
    return aendereListe('Animation verschieben', sid, function (l) {
      var i = -1; l.forEach(function (a, k) { if (a.id === id) i = k; });
      var j = i + d; if (i < 0 || j < 0 || j >= l.length) return;
      var x = l[i]; l[i] = l[j]; l[j] = x;
    });
  };
  A.loesche = function (sid, id) { return aendereListe('Animation löschen', sid, function (l) { for (var i = l.length - 1; i >= 0; i--) if (l[i].id === id) l.splice(i, 1); }); };

  /* Löscht die Nutzerin Objekte, fallen deren Animationen im selben Rückgängig-Schritt mit weg (sonst bliebe «Ziel fehlt» stehen). */
  var raeumt = false;
  LW.an('doc-geaendert', function (ev) {
    if (raeumt || !ev || ev.verlauf || !ev.titel || !/löschen/.test(ev.titel) || !LW.zustand.doc) return;
    var tote = [];
    (ev.seitenIds || []).forEach(function (sid) {
      var s = seiteVon(sid); if (!s || !s.animationen) return;
      var ids = {}; (s.rahmen || []).forEach(function (r) { ids[r.id] = 1; });
      if (s.animationen.some(function (a) { return !ids[a.ziel]; })) tote.push(sid);
    });
    if (!tote.length) return;
    raeumt = true;
    try {
      LW.aendern('Animationen des gelöschten Objekts', function () {
        tote.forEach(function (sid) {
          var s = seiteVon(sid), ids = {}; (s.rahmen || []).forEach(function (r) { ids[r.id] = 1; });
          s.animationen = s.animationen.filter(function (a) { return ids[a.ziel]; });
          if (!s.animationen.length) delete s.animationen;
        });
      }, { seiten: tote, anhaengen: true });
    } finally { raeumt = false; }
  });

  /* ---------- Zeichen an der Folie in der Anzeige ---------- */
  var markeTimer = null;
  function markiere() {
    var b = document.getElementById('lw-seiten'), d = LW.zustand.doc; if (!b || !d) return;
    var an = LW.zustand.modus === 'bearbeiten' && LW.zustand.ansicht === 'editor';
    Array.prototype.forEach.call(b.querySelectorAll('.lw-seite[data-seite]'), function (sEl) {
      var s = LW.seite(sEl.getAttribute('data-seite')), n = s && Array.isArray(s.animationen) ? s.animationen.length : 0, m = sEl.querySelector(':scope > .lw-ani-marke');
      if (!n || !an) { if (m) m.remove(); return; }
      var text = n === 1 ? 'Diese Folie hat eine Animation' : 'Diese Folie hat ' + n + ' Animationen';
      if (!m) { m = el('div', { class: 'lw-ani-marke lw-beigabe', contenteditable: 'false', role: 'img' }); sEl.appendChild(m); }
      if (m.getAttribute('aria-label') !== text) { m.setAttribute('aria-label', text); m.title = text; }
      if (m.textContent !== 'Anim. ' + n) m.textContent = 'Anim. ' + n;
    });
  }
  function planeMarke() { clearTimeout(markeTimer); markeTimer = setTimeout(markiere, 40); }
  /* P1 (PERF-07): gemeinsamer Beobachter (00-kern.js); das Zeichen hängt direkt an der Seite, darum nur Änderungen auf Seitenebene, nicht jedes Tippen */
  LW.beobachteSeiten(function (liste) { if (LW.seitenEbene(liste)) planeMarke(); });
  ['doc-geaendert', 'doc-geladen', 'modus'].forEach(function (e) { LW.an(e, planeMarke); });

  /* ---------- Dialog «Animationen dieser Folie» ---------- */
  var offenerDialog = null;
  function wort() { var d = LW.zustand.doc; return d && d.art === 'praesentation' ? 'Folie' : 'Seite'; }
  function grund() {
    var g = O ? O.grund() : true; if (g !== true) return g;
    if (LW.zustand.ansicht !== 'editor') return 'Öffne zuerst das Dokument im Editor.';
    return true;
  }
  function aktuelleSeite() { var d = LW.zustand.doc; return LW.seite(LW.zustand.seitenId) || (d && d.seiten[0]); }
  /* Rahmen der Folie, für die neue Animationen gedacht sind: die gewählten Objekte, sonst der Textrahmen mit der Schreibmarke */
  function zielRahmen(seite) {
    var ids = O ? O.gewaehlt() : [], out = [];
    ids.forEach(function (id) { (seite.rahmen || []).forEach(function (r) { if (r.id === id) out.push(r.id); }); });
    if (!out.length) {
      var a = E.auswahl ? E.auswahl() : null;
      if (a && a.rahmenId && a.seitenId === seite.id) (seite.rahmen || []).forEach(function (r) { if (r.id === a.rahmenId) out.push(r.id); });
    }
    return out;
  }

  function dialog() {
    var g = grund(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
    var doc = LW.zustand.doc, seite0 = aktuelleSeite(); if (!seite0) return false;
    if (offenerDialog) return true;
    var sid = seite0.id, nr = doc.seiten.indexOf(seite0) + 1;
    var ziele = zielRahmen(seite0), gewaehlt = null, vorschauTimer = null, vorschauBox = null, vorschauAblauf = null;
    function seite() { return seiteVon(sid) || seite0; }
    function liste() { return (seite().animationen || []).filter(function (a) { return a && a.id; }); }

    var ul = el('ol', { class: 'lw-ani-liste', 'aria-label': 'Animationen in der Reihenfolge des Ablaufs' });
    var leer = ui.leer ? ui.leer({ klein: true, titel: 'Noch keine Animation', text: 'Auf dieser ' + wort() + ' bewegt sich noch nichts. Wähle einen Effekt und klicke auf «Hinzufügen».' }) : el('p', { class: 'lw-text-leise lw-ani-leer', text: 'Noch keine Animation auf dieser ' + wort() + '.' });
    var feld = el('div', { class: 'lw-ani-feld lw-feldgruppe' });
    var knopfOben = ui.knopf('Nach oben', 'ghost', function () { if (gewaehlt) A.verschiebe(sid, gewaehlt, -1); });
    var knopfUnten = ui.knopf('Nach unten', 'ghost', function () { if (gewaehlt) A.verschiebe(sid, gewaehlt, 1); });
    var knopfWeg = ui.knopf('Löschen', 'ghost', function () {
      if (!gewaehlt) return;
      var l = liste(), i = -1; l.forEach(function (a, k) { if (a.id === gewaehlt) i = k; });
      var nach = l[i + 1] ? l[i + 1].id : l[i - 1] ? l[i - 1].id : null;
      if (A.loesche(sid, gewaehlt) && ui.geloescht) ui.geloescht('Animation gelöscht.'); waehle(nach, false);
    });
    var knopfVor = ui.knopf('Vorschau', 'ghost', function () { vorschau(); });
    [[knopfOben, 'oben'], [knopfUnten, 'unten'], [knopfWeg, 'loeschen'], [knopfVor, 'vorschau']].forEach(function (x) { x[0].setAttribute('data-knopf', x[1]); });
    var werkzeuge = el('div', { class: 'lw-ani-werkzeuge', role: 'group', 'aria-label': 'Eintrag bearbeiten' }, [knopfOben, knopfUnten, knopfWeg, knopfVor]);

    function zeileText(a, i) {
      var zn = zielName(seite(), a);
      return (i + 1) + '. ' + (zn || 'Ziel fehlt') + ' · ' + name(EFFEKTE.map(function (e) { return [e[0], e[1]]; }), a.effekt) + ' · ' + name(STARTS, a.start);
    }
    function waehle(id, fokus) {
      gewaehlt = id; zeichneListe(); zeichneFeld();
      if (fokus) { var b = Array.prototype.filter.call(ul.querySelectorAll('button[data-id]'), function (x) { return x.getAttribute('data-id') === id; })[0]; if (b) b.focus(); }
    }
    function zeichneListe() {
      var af = document.activeElement, merkId = af && ul.contains(af) ? af.getAttribute('data-id') : null;
      var l = liste(); ul.textContent = ''; leer.hidden = l.length > 0;
      if (gewaehlt && !l.some(function (a) { return a.id === gewaehlt; })) gewaehlt = l.length ? l[0].id : null;
      if (!gewaehlt && l.length) gewaehlt = l[0].id;
      l.forEach(function (a, i) {
        var fehlt = !zielName(seite(), a);
        var b = el('button', { type: 'button', class: 'lw-ani-zeile lw-wahlkarte lw-licht' + (fehlt ? ' ist-fehlt' : ''), 'aria-pressed': a.id === gewaehlt ? 'true' : 'false', 'aria-label': zeileText(a, i), data: { id: a.id },
          on: { click: function () { waehle(a.id, false); } } }, [
          el('span', { class: 'lw-ani-nr', text: String(i + 1) }),
          el('span', { class: 'lw-ani-ziel', text: fehlt ? 'Ziel fehlt' : zielName(seite(), a) }),
          el('span', { class: 'lw-ani-art', text: name(EFFEKTE.map(function (e) { return [e[0], e[1]]; }), a.effekt) }),
          el('span', { class: 'lw-ani-start', text: name(STARTS, a.start) })]);
        ul.appendChild(el('li', {}, b));
      });
      var i = -1; l.forEach(function (a, k) { if (a.id === gewaehlt) i = k; });
      knopfOben.disabled = i <= 0; knopfUnten.disabled = i < 0 || i >= l.length - 1; knopfWeg.disabled = i < 0;
      knopfVor.disabled = !l.length;
      if (merkId) { var w = Array.prototype.filter.call(ul.querySelectorAll('button[data-id]'), function (x) { return x.getAttribute('data-id') === merkId; })[0]; if (w) w.focus(); }
    }
    ul.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
      var l = liste(), i = -1; l.forEach(function (a, k) { if (a.id === gewaehlt) i = k; });
      if (i < 0) return;
      var z = e.key === 'ArrowDown' ? Math.min(l.length - 1, i + 1) : e.key === 'ArrowUp' ? Math.max(0, i - 1) : e.key === 'Home' ? 0 : l.length - 1;
      e.preventDefault(); if (z !== i) waehle(l[z].id, true);
    });

    /* Felder des gewählten Eintrags: jede Änderung ist ein Schritt */
    function optionen(werte) { return werte.map(function (w) { return el('option', { value: w[0], text: w[1] }); }); }
    function zeichneFeld() {
      var af = document.activeElement, merk = af && feld.contains(af) ? af.getAttribute('data-feld') : null;
      feld.textContent = '';
      var a = null; liste().forEach(function (x) { if (x.id === gewaehlt) a = x; });
      if (!a) { feld.appendChild(el('p', { class: 'lw-text-leise', text: 'Wähle einen Eintrag, um ihn zu ändern.' })); return; }
      var n = norm(a) || a;
      var fEff = el('select', { class: 'lw-auswahl', 'data-feld': 'effekt', 'aria-label': 'Effekt' }, GRUPPEN.map(function (gr) {
        return el('optgroup', { label: gr[1] }, EFFEKTE.filter(function (e) { return e[2] === gr[0]; }).map(function (e) { return el('option', { value: e[0], text: e[1] }); }));
      }));
      fEff.value = n.effekt;
      var fStart = el('select', { class: 'lw-auswahl', 'data-feld': 'start', 'aria-label': 'Start' }, optionen(STARTS)); fStart.value = n.start;
      var fDauer = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '0.1', max: '10', step: '0.1', 'data-feld': 'dauer', 'aria-label': 'Dauer in Sekunden' }); fDauer.value = String(n.dauer);
      var fVerz = el('input', { class: 'lw-eingabe lw-eingabe--zahl', type: 'number', min: '0', max: '10', step: '0.1', 'data-feld': 'verzoegerung', 'aria-label': 'Verzögerung in Sekunden' }); fVerz.value = String(n.verzoegerung);
      var fRich = el('select', { class: 'lw-auswahl', 'data-feld': 'richtung', 'aria-label': 'Richtung' }, optionen(RICHTUNGEN)); fRich.value = n.richtung;
      var zRich = el('label', { class: 'lw-feld' }, [el('span', { text: n.effekt === 'hinausfliegen' ? 'Fliegt nach' : 'Kommt von' }), fRich]);
      zRich.hidden = !fliegt(n.effekt);
      function setze(werte) { A.setze(sid, a.id, werte); }
      fEff.addEventListener('change', function () { zRich.hidden = !fliegt(fEff.value); zRich.firstChild.textContent = fEff.value === 'hinausfliegen' ? 'Fliegt nach' : 'Kommt von'; setze({ effekt: fEff.value }); });
      fStart.addEventListener('change', function () { setze({ start: fStart.value }); });
      fDauer.addEventListener('change', function () { var v = zahl(fDauer.value, 0.1, 10, 0.5); fDauer.value = String(v); setze({ dauer: v }); });
      fVerz.addEventListener('change', function () { var v = zahl(fVerz.value, 0, 10, 0); fVerz.value = String(v); setze({ verzoegerung: v }); });
      fRich.addEventListener('change', function () { setze({ richtung: fRich.value }); });
      feld.appendChild(el('div', { class: 'lw-ani-gitter' }, [
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Effekt' }), fEff]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Start' }), fStart]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Dauer (s)' }), fDauer]),
        el('label', { class: 'lw-feld' }, [el('span', { text: 'Verzögerung (s)' }), fVerz]),
        zRich]));
      if (merk) { var w = feld.querySelector('[data-feld="' + merk + '"]'); if (w) w.focus(); }
    }

    /* Hinzufügen */
    var neuEffekt = el('select', { class: 'lw-auswahl', 'data-feld': 'neu-effekt', 'aria-label': 'Effekt für das Neue' }, GRUPPEN.map(function (gr) {
      return el('optgroup', { label: gr[1] }, EFFEKTE.filter(function (e) { return e[2] === gr[0]; }).map(function (e) { return el('option', { value: e[0], text: e[1] }); }));
    }));
    neuEffekt.value = 'einblenden';
    var hatText = ziele.some(function (id) { var r = null; (seite0.rahmen || []).forEach(function (x) { if (x.id === id) r = x; }); return r && r.typ === 'text'; });
    var rGanz = el('input', { type: 'radio', name: 'lw-ani-text', value: 'ganz', checked: 'checked' });
    var rAbs = el('input', { type: 'radio', name: 'lw-ani-text', value: 'absatz' });
    var textWahl = el('fieldset', { class: 'lw-feldgruppe lw-ani-textwahl' }, [el('legend', { text: 'Text' }),
      el('label', { class: 'lw-schalter-zeile' }, [rGanz, document.createTextNode('Ganzer Rahmen')]),
      el('label', { class: 'lw-schalter-zeile' }, [rAbs, document.createTextNode('Absatzweise (ein Eintrag je Absatz)')])]);
    textWahl.hidden = !hatText;
    var zielText = ziele.length ? 'Neu für: ' + ziele.map(function (id) { var r = null; (seite0.rahmen || []).forEach(function (x) { if (x.id === id) r = x; }); return rahmenName(r); }).join(', ')
      : 'Wähle zuerst ein Objekt auf der ' + wort() + ' oder setze die Schreibmarke in einen Textrahmen, bevor du diesen Dialog öffnest.';
    var knopfNeu = ui.knopf('Hinzufügen', 'ghost', function () {
      var s = seite(), effekt = neuEffekt.value, abs = hatText && rAbs.checked, neue = [], erstes = null, erste = true;
      ziele.forEach(function (id) {
        var r = null; (s.rahmen || []).forEach(function (x) { if (x.id === id) r = x; });
        if (!r) return;
        if (abs && r.typ === 'text') {
          (r.bloecke || []).forEach(function (b) {
            if (!b || !b.id || (b.typ === 'absatz' && !LW.textAus(b.html || '').trim())) return;
            neue.push(neueAnim(r.id, b.id, effekt, 'klick')); erste = false;
          });
        } else { neue.push(neueAnim(r.id, null, effekt, erste ? 'klick' : 'mit')); erste = false; }
      });
      if (!neue.length) { ui.toast('Hier gibt es nichts zu animieren. Wähle zuerst ein Objekt.', 'hinweis'); return; }
      if (A.hinzufuegen(sid, neue)) { erstes = neue[0].id; waehle(erstes, false); }
    });
    knopfNeu.setAttribute('data-knopf', 'hinzu');
    knopfNeu.disabled = !ziele.length;
    var neuBereich = el('div', { class: 'lw-ani-neu lw-feldgruppe' }, [
      el('h3', { text: 'Animation hinzufügen' }),
      el('p', { class: 'lw-text-leise lw-ani-ziel-text', text: zielText }),
      el('div', { class: 'lw-feld-reihe' }, [el('label', { class: 'lw-feld' }, [el('span', { text: 'Effekt' }), neuEffekt]), knopfNeu]),
      textWahl]);

    /* Vorschau: dieselbe Mechanik wie in der Vorführung, auf einer kleinen Kopie der Folie */
    var vorschauFlaeche = el('div', { class: 'lw-ani-vorschau', 'aria-hidden': 'true' });
    function vorschauStopp() {
      clearTimeout(vorschauTimer); vorschauTimer = null;
      if (vorschauAblauf) { vorschauAblauf.ende(); vorschauAblauf = null; }
    }
    function vorschau() {
      vorschauStopp();
      var s = seite(); vorschauFlaeche.textContent = '';
      var mini = S && S.vorschau ? S.vorschau(s, LW.zustand.doc, 320) : null; if (!mini) return;
      vorschauFlaeche.appendChild(mini);
      var folie = mini.querySelector('.lw-seite'); if (!folie) return;
      var ab = A.baueAblauf(s, folie, LW.zustand.doc);
      if (!ab) { vorschauFlaeche.appendChild(el('p', { class: 'lw-text-leise', text: 'Alle Ziele fehlen: Es gibt nichts zu zeigen.' })); return; }
      vorschauAblauf = ab; var k = 0;
      function weiter() {
        if (vorschauAblauf !== ab) return;
        k += 1;
        if (k > ab.schritte) { vorschauTimer = setTimeout(function () { if (vorschauAblauf === ab) { ab.zeige(ab.schritte, true); } }, 300); return; }
        ab.zeige(k, false);
        vorschauTimer = setTimeout(weiter, Math.round(ab.schrittDauer(k) * 1000) + 500);
      }
      vorschauTimer = setTimeout(weiter, 400);
    }

    var inhalt = el('div', { class: 'lw-ani-dialog lw-feldgruppe' }, [
      el('p', { class: 'lw-text-leise', text: 'Animationen von ' + wort() + ' ' + nr + ' in der Reihenfolge des Ablaufs. Jeder Eintrag mit «Bei Klick» beginnt einen neuen Schritt der Vorführung. Änderungen gelten sofort; ⌘Z nimmt sie zurück.' }),
      el('div', { class: 'lw-ani-hauptteil' }, [
        el('div', { class: 'lw-ani-links' }, [ul, leer, werkzeuge, feld]),
        el('div', { class: 'lw-ani-rechts' }, [vorschauFlaeche])]),
      neuBereich]);
    var dlg = ui.dialog({ titel: 'Animationen dieser ' + wort(), breite: 760, klasse: 'lw-dialog--animationen', inhalt: inhalt,
      beimSchliessen: function () { vorschauStopp(); offenerDialog = null; },
      knoepfe: [{ text: 'Schliessen', art: 'ghost', aktion: function () {
        var f = document.activeElement; if (f && inhalt.contains(f) && f.blur) f.blur();   // eine noch offene Eingabe wird übernommen
        return true;
      } }] });
    offenerDialog = { aktualisiere: function (eigen) { zeichneListe(); if (!eigen) zeichneFeld(); } };
    var l0 = liste(); if (l0.length) gewaehlt = l0[0].id;
    zeichneListe(); zeichneFeld();
    // Fokus gleich auf den gewählten Eintrag, sonst auf «Hinzufügen» (ohne verzögerten Sprung)
    var fb = ul.querySelector('button[aria-pressed="true"]') || (!knopfNeu.disabled ? neuEffekt : null);
    if (fb) fb.focus();
    return !!dlg;
  }
  A.dialog = dialog;
  LW.an('doc-geaendert', function () { if (offenerDialog) offenerDialog.aktualisiere(false); });

  LW.befehl('animation.zeigen', { titel: 'Animationen …', funktion: 'P21', aktiv: grund, ausfuehren: dialog });
})();
(function () { 'use strict'; window.LW.funktionEcht('P21', 'animation.zeigen'); })();   // belegt durch tests/test_animationen.py
