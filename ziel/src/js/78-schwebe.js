/* == 78-schwebe.js: Nur in der installierten App: schwebendes Fenster (Notizen, Uhr, Stoppuhr) und Laserpunkt und Stift
   über dem ganzen Bildschirm (Paket F, Etappe 5). Befehle: schwebe.fenster, schwebe.laser.
   Zugang zur App NUR über LW.app.roh() und LW.app.recht(). window.setOptions mit anderen Optionen lädt die Seite neu:
   darum steht der Zustand (Modus, Dokument, Folie, Stoppuhr) vorher in LW.ablage.merke und wird nach dem Laden wiederhergestellt.
   Den Modus, in dem die Seite gerade läuft, liest das Modul aus den echten Fensteroptionen (getOptions().applied).
   Geprüft nur gegen einen Nachbau der App-Schnittstelle (tests/test_schwebe.py); in der echten App ungeprüft. */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var F = LW.schwebe = { fertig: false };
  var NUR_APP = 'Das geht nur in der installierten App.';
  var KUERZEL = { laser: 'Alt+Shift+L', stift: 'Alt+Shift+S', notaus: 'Alt+Shift+X' };
  F.KUERZEL = KUERZEL;
  var FENSTER = { frame: false, transparent: false, alwaysOnTop: true, dragHeight: 0, width: 380, height: 560 };
  var LASER = { frame: false, transparent: true, alwaysOnTop: true, dragHeight: 0, hasShadow: false };
  var FARBEN = [['#E5484D', 'Rot'], ['#F5C400', 'Gelb'], ['#2F80ED', 'Blau'], ['#1F9D55', 'Grün'], ['#FFFFFF', 'Weiss'], ['#111111', 'Schwarz']];
  var aktuell = 'normal';          // Modus, in dem die Seite gerade läuft
  var angemeldet = [];             // eigene globale Kürzel
  var uhren = [];                  // setInterval-Zeiger
  var wurzel = null;

  function D() { return LW.app && LW.app.roh ? LW.app.roh() : null; }
  function msg(e) { return e && e.message ? e.message : String(e); }
  function fehler(t) { var e = new Error(t); e.lw = true; return e; }
  function stand() { var s = LW.ablage.gemerkt('schwebe', null); return s && typeof s === 'object' ? s : { modus: 'normal' }; }
  function merke(s) { LW.ablage.merke('schwebe', s); }
  function aendereStand(fn) { var s = stand(); fn(s); merke(s); return s; }
  function versuch(fn) { try { return Promise.resolve(fn()); } catch (e) { return Promise.reject(e); } }
  function modusAus(o) {
    if (!o) return 'normal';
    if (o.transparent && o.alwaysOnTop) return 'laser';
    if (o.alwaysOnTop && o.frame === false) return 'fenster';
    return 'normal';
  }
  F.modusAus = modusAus;
  F.modus = function () { return aktuell; };
  function grundSatz(e) {
    var m = msg(e), c = /^([A-Z]{3,})\b/.exec(m);
    if (e && e.lw) return m;
    if (c && c[1] === 'EPERM') return 'Die App hat dafür kein Recht. Prüfe unter «App und Dateien», welche Rechte sie hat.';
    if (c && c[1] === 'ENOTSUP') return 'Das Fenster kann das gerade nicht, zum Beispiel weil die App nicht installiert ist.';
    console.warn('LW Schwebe:', e);
    return 'Die App konnte das nicht ausführen.';   // nur der Grund: die Aufrufer setzen ihn in einen Satz mit eigenem «was tun» ein
  }

  /* ---------- Rechte ---------- */
  function brauche(name) {
    return LW.app.recht(name, true).then(function (ok) {
      if (ok) return true;
      if (name === 'overlay') throw fehler('Der App fehlt das Recht «Schwebendes Fenster». Ohne dieses Recht bleibt das Fenster normal. Unter «App und Dateien» kannst du die Rechte verwalten.');
      throw fehler('Der App fehlt das Recht «Tastenkürzel». Laserpunkt und Stift brauchen es, damit du sie jederzeit mit einem Kürzel wieder ausschalten kannst. Unter «App und Dateien» kannst du die Rechte verwalten.');
    });
  }

  /* ---------- Wechsel in einen Modus (Seite lädt danach meist neu) ---------- */
  function wechsle(ziel) {
    var d = D();
    if (!d) { ui.toast(NUR_APP, 'hinweis'); return Promise.resolve(false); }
    var doc = LW.zustand.doc;
    return brauche('overlay')
      .then(function () { return ziel === 'laser' ? brauche('shortcuts') : true; })
      .then(function () { return LW.jetztSpeichern ? LW.jetztSpeichern(true) : true; })
      .then(function (gespeichert) {
        if (gespeichert === false) throw fehler('Das Dokument ist noch nicht gespeichert. Das Fenster wird erst umgebaut, wenn alles gespeichert ist.');
        return versuch(function () { return d.window.getOptions(); }).then(null, function () { return null; });
      })
      .then(function (o) {
        var alt = stand();
        var vorher = o && modusAus(o.applied) === 'normal' ? (o.options || {}) : (alt.vorher || {});
        merke({ modus: ziel, vorher: vorher, docId: doc ? doc.id : alt.docId || null, seitenId: LW.zustand.seitenId || alt.seitenId || null,
          stoppuhr: alt.stoppuhr || { basis: 0, seit: null }, werkzeug: 'laser', farbe: alt.farbe || FARBEN[0][0], zeit: Date.now() });
        return versuch(function () { return d.window.setOptions(ziel === 'laser' ? LASER : FENSTER); });
      })
      .then(function (r) {
        if (r && r.applied === 'next_open') {
          var s = stand();
          aendereStand(function (x) { x.modus = 'normal'; });
          return versuch(function () { return d.window.setOptions(s.vorher || {}); }).then(null, function () {}).then(function () {
            throw fehler('Die App hat das Fenster nur für das nächste Öffnen umgestellt. Versuche es gleich nochmals.');
          });
        }
        if (!r || !r.reloading) return richteEin();   // keine neue Seite: gleich hier einrichten
        return true;
      })
      .catch(function (e) {
        aendereStand(function (x) { x.modus = 'normal'; });
        ui.toast(grundSatz(e) + (e && e.lw ? '' : ' Das Fenster bleibt normal.'), 'fehler', { dauer: 12000 });
        return false;
      });
  }

  /* ---------- Zurück zum normalen Fenster (auch Notausgang) ---------- */
  F.zurueck = function (meldung) {
    var d = D(), s = stand();
    stoppeUhren();
    merke({ modus: 'normal', vorher: s.vorher || {}, docId: s.docId || null, seitenId: s.seitenId || null, stoppuhr: s.stoppuhr, farbe: s.farbe,
      zurueck: true, versuch: Date.now(), meldung: meldung || null });
    if (!d) { entferneAnsicht(); aktuell = 'normal'; return Promise.resolve(false); }
    return versuch(function () { return d.window.setIgnoreMouseEvents(false); }).then(null, function () {})
      .then(function () { return Promise.all(angemeldet.splice(0).map(function (k) { return versuch(function () { return d.globalShortcut.unregister(k); }).then(null, function () {}); })); })
      .then(function () { return versuch(function () { return d.window.setOptions(s.vorher || {}); }); })
      .then(function (r) {
        if (!r || !r.reloading) { entferneAnsicht(); aktuell = 'normal'; nachRueckkehr(); }
        return true;
      }, function (e) {
        var text = 'Das normale Fenster liess sich nicht wiederherstellen: ' + grundSatz(e) + ' Schliesse die App und öffne sie neu.';
        zeigeFehler(text);
        ui.toast(text, 'fehler', { dauer: 15000 });
        return false;
      });
  };
  function nachRueckkehr() {
    var s = stand();
    if (s.meldung) ui.toast(s.meldung, 'hinweis', { dauer: 12000 });
    var zeige = function () { if (s.seitenId && LW.seite(s.seitenId) && LW.zustand.ansicht === 'editor') { try { LW.editor.zeige(s.seitenId); } catch (e) { /* egal */ } } };
    delete s.meldung; delete s.zurueck; merke(s);
    if (s.docId && (!LW.zustand.doc || LW.zustand.doc.id !== s.docId)) return LW.oeffne(s.docId).then(function () { zeige(); });
    zeige();
    return Promise.resolve();
  }

  /* ---------- Ansicht ---------- */
  function stoppeUhren() { uhren.forEach(function (u) { clearInterval(u); }); uhren = []; }
  function entferneAnsicht() {
    stoppeUhren();
    document.removeEventListener('mousemove', beiMaus, true);
    window.removeEventListener('resize', passeFlaeche);
    lz = null;
    if (wurzel) { wurzel.remove(); wurzel = null; }
    document.documentElement.removeAttribute('data-lw-fenster');
    var app = document.getElementById('lw-app'); if (app) app.removeAttribute('inert');
  }
  function baueWurzel(modus) {
    entferneAnsicht();
    document.documentElement.setAttribute('data-lw-fenster', modus);
    var app = document.getElementById('lw-app'); if (app) app.setAttribute('inert', '');
    wurzel = el('div', { id: 'lw-fm', class: 'lw-hell', data: { modus: modus }, tabindex: '-1', role: 'region', 'aria-label': modus === 'laser' ? 'Laserpunkt und Stift' : 'Schwebendes Fenster' });
    document.body.insertBefore(wurzel, document.getElementById('lw-dialoge'));
    return wurzel;
  }
  function zeigeFehler(text) {
    if (!wurzel) baueWurzel(aktuell === 'normal' ? 'fenster' : aktuell);
    var f = wurzel.querySelector('.lw-fm-fehler');
    if (!f) {
      f = el('div', { class: 'lw-fm-fehler', role: 'alert' });
      var ziel = wurzel.querySelector('.lw-fm-rand') || wurzel.querySelector('.lw-fm-fuss') || wurzel;
      ziel.insertBefore(f, ziel.firstChild);
    }
    f.textContent = text;
  }
  function knopf(text, art, aktion, extra) {
    var k = ui.knopf(text, art, aktion);
    if (extra) Object.keys(extra).forEach(function (n) { k.setAttribute(n, extra[n]); });
    return k;
  }

  /* --- Schwebendes Fenster: Titel, Uhr, Stoppuhr, Notizen der gewählten Folie --- */
  function zweistellig(n) { return ('0' + n).slice(-2); }
  function stoppText(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 3600) + ':' + zweistellig(Math.floor(s / 60) % 60) + ':' + zweistellig(s % 60); }
  F.stoppuhrMs = function () { var u = stand().stoppuhr || {}; return (u.basis || 0) + (u.seit ? Date.now() - u.seit : 0); };
  function stoppuhr(art) {
    aendereStand(function (s) {
      var u = s.stoppuhr || { basis: 0, seit: null };
      if (art === 'start' && !u.seit) u.seit = Date.now();
      else if (art === 'pause' && u.seit) { u.basis += Date.now() - u.seit; u.seit = null; }
      else if (art === 'null') { u.basis = 0; u.seit = null; }
      s.stoppuhr = u;
    });
  }
  function zeigeFenster(doc) {
    var w = baueWurzel('fenster'), s = stand(), wo = doc && doc.art === 'praesentation' ? 'Folie' : 'Seite';
    var uhr = el('span', { class: 'lw-fm-uhr', 'aria-label': 'Uhrzeit' });
    w.appendChild(el('header', { class: 'lw-fm-kopf' }, [el('h1', { text: doc ? (doc.titel || 'Ohne Titel') : 'Kein Dokument' }), uhr]));
    var zeit = el('span', { class: 'lw-fm-zeit', role: 'timer', 'aria-label': 'Stoppuhr' });
    var startPause = knopf('Start', 'ghost', function () { stoppuhr((stand().stoppuhr || {}).seit ? 'pause' : 'start'); tick(); }, { 'data-fm': 'stoppuhr' });
    var nullen = knopf('Zurücksetzen', 'ghost', function () { stoppuhr('null'); tick(); }, { 'data-fm': 'zuruecksetzen' });
    startPause.classList.add('lw-knopf--klein'); nullen.classList.add('lw-knopf--klein');
    w.appendChild(el('div', { class: 'lw-fm-stoppuhr' }, [zeit, startPause, nullen]));
    var stelle = el('span', { class: 'lw-fm-stelle', 'aria-live': 'polite' });
    var zurueck = ui.symbolknopf('pfeil-links', 'Vorherige ' + wo, function () { blaettere(-1); });
    var vor = ui.symbolknopf('pfeil-rechts', 'Nächste ' + wo, function () { blaettere(1); });
    zurueck.setAttribute('data-fm', 'zurueck'); vor.setAttribute('data-fm', 'vor');
    w.appendChild(el('div', { class: 'lw-fm-blaettern' }, [zurueck, stelle, vor]));
    var titel = el('h2', { class: 'lw-fm-titel' });
    var notizen = el('div', { class: 'lw-fm-notizen', 'aria-label': 'Notizen' });
    w.appendChild(titel); w.appendChild(notizen);
    var notaus = el('p', { class: 'lw-text-leise lw-fm-notaus' });
    w.appendChild(el('footer', { class: 'lw-fm-fuss' }, [knopf('Zurück zum normalen Fenster', 'haupt', function () { F.zurueck(); }, { 'data-fm': 'normal' }), notaus]));
    function index() {
      if (!doc || !doc.seiten.length) return -1;
      var sid = stand().seitenId, i = 0;
      doc.seiten.forEach(function (x, j) { if (x.id === sid) i = j; });
      return i;
    }
    function blaettere(d) {
      var i = index(); if (i < 0) return;
      var n = Math.max(0, Math.min(doc.seiten.length - 1, i + d));
      aendereStand(function (x) { x.seitenId = doc.seiten[n].id; });
      zeigeNotizen();
    }
    function zeigeNotizen() {
      var i = index();
      notizen.textContent = '';
      if (i < 0) { stelle.textContent = ''; titel.textContent = ''; notizen.appendChild(el('p', { text: doc ? 'Das Dokument hat keine ' + wo + 'n.' : 'Das Dokument ist nicht mehr da. Gehe zurück zum normalen Fenster.' })); return; }
      var seite = doc.seiten[i], t = LW.schau && LW.schau.titelVon ? LW.schau.titelVon(seite) : '';
      stelle.textContent = wo + ' ' + (i + 1) + ' von ' + doc.seiten.length;
      titel.textContent = t || wo + ' ' + (i + 1);
      var text = LW.zustand.modus !== 'lernende' && typeof seite.notizen === 'string' ? seite.notizen.trim() : '';
      if (!text) notizen.appendChild(el('p', { class: 'lw-text-leise', text: 'Keine Notizen zu dieser ' + wo + '.' }));
      else text.split(/\n+/).forEach(function (abs) { if (abs.trim()) notizen.appendChild(el('p', { text: abs })); });
      zurueck.setAttribute('aria-disabled', i === 0 ? 'true' : 'false');
      vor.setAttribute('aria-disabled', i === doc.seiten.length - 1 ? 'true' : 'false');
    }
    function tick() {
      var j = new Date();
      uhr.textContent = zweistellig(j.getHours()) + ':' + zweistellig(j.getMinutes());
      zeit.textContent = stoppText(F.stoppuhrMs());
      var laeuft = !!(stand().stoppuhr || {}).seit;
      if (startPause.getAttribute('data-laeuft') !== String(laeuft)) { startPause.setAttribute('data-laeuft', String(laeuft)); startPause.lastChild.textContent = laeuft ? 'Pause' : 'Start'; }
    }
    F.zeigeNotiz = zeigeNotizen;
    w.addEventListener('keydown', function (e) {
      if (e.target.closest && e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); blaettere(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); blaettere(-1); }
    });
    F.setzeNotaus = function (an) { notaus.textContent = an ? 'Notausgang jederzeit: ' + KUERZEL.notaus + ' bringt das normale Fenster zurück.' : 'Das Fenster bleibt vorn, bis du «Zurück zum normalen Fenster» drückst.'; };
    F.setzeNotaus(false);
    zeigeNotizen(); tick();
    uhren.push(setInterval(tick, 500));
    w.focus();
    return w;
  }

  /* --- Laserpunkt und Stift --- */
  var lz = null;   // { bounds, werkzeug, farbe, ctx, … }
  function zeigeLaser() {
    var w = baueWurzel('laser'), s = stand();
    lz = { bounds: null, werkzeug: 'laser', farbe: s.farbe || FARBEN[0][0], zieht: false };
    var flaeche = el('canvas', { class: 'lw-fm-flaeche', 'aria-hidden': 'true' });
    var punkt = el('div', { class: 'lw-fm-punkt', 'aria-hidden': 'true' });
    w.appendChild(flaeche); w.appendChild(punkt);
    lz.flaeche = flaeche; lz.punkt = punkt;
    function kbd(t) { return el('kbd', { text: t }); }
    var bLaser = knopf('Laser', 'ghost', function () { F.werkzeug('laser'); }, { 'data-fm': 'laser' });
    var bStift = knopf('Stift', 'ghost', function () { F.werkzeug('stift'); }, { 'data-fm': 'stift' });
    var bLoeschen = knopf('Löschen', 'ghost', function () { F.loeschen(); }, { 'data-fm': 'loeschen' });
    var bEnde = knopf('Beenden', 'haupt', function () { F.zurueck(); }, { 'data-fm': 'beenden' });
    [bLaser, bStift, bLoeschen, bEnde].forEach(function (b) { b.classList.add('lw-knopf--klein'); });
    bLoeschen.classList.add('lw-fm-nurstift');
    var farben = el('div', { class: 'lw-fm-reihe lw-fm-nurstift', role: 'group', 'aria-label': 'Farbe des Stifts' });
    FARBEN.forEach(function (f) {
      farben.appendChild(el('button', { type: 'button', class: 'lw-fm-farbe', style: '--fm-farbe:' + f[0], 'aria-label': f[1], title: f[1], 'aria-pressed': f[0] === lz.farbe ? 'true' : 'false', data: { farbe: f[0] },
        on: { click: function () { lz.farbe = f[0]; aendereStand(function (x) { x.farbe = f[0]; }); Array.prototype.forEach.call(farben.children, function (k) { k.setAttribute('aria-pressed', k.getAttribute('data-farbe') === f[0] ? 'true' : 'false'); }); } } }));
    });
    var rand = el('div', { class: 'lw-fm-rand', role: 'toolbar', 'aria-label': 'Laser und Stift' }, [
      el('div', { class: 'lw-fm-reihe' }, [bLaser, bStift, bLoeschen, bEnde]),
      farben,
      el('div', {}, ['Laser ', kbd(KUERZEL.laser), ' · Stift ', kbd(KUERZEL.stift), ' · Notausgang ', kbd(KUERZEL.notaus), ' (bringt immer das normale Fenster zurück)']),
      el('div', { class: 'lw-text-leise', text: 'Klicks gehen beim Laser durch zu den anderen Programmen. Zeichnungen hier werden nicht gespeichert.' })
    ]);
    w.appendChild(rand);
    lz.knoepfe = { laser: bLaser, stift: bStift };
    // Über dem Rand fängt das Fenster die Maus, damit «Beenden» und die Knöpfe klickbar sind (auch im Laser).
    rand.addEventListener('mouseenter', function () { lz.ueberRand = true; mausFangen(true); });
    rand.addEventListener('mouseleave', function () { lz.ueberRand = false; if (lz.werkzeug === 'laser') mausFangen(false); });
    // Laserpunkt folgt der Maus (weitergeleitete Mausbewegung, dazu Abfrage der Zeigerposition)
    document.addEventListener('mousemove', beiMaus, true);
    uhren.push(setInterval(frageZeiger, 40));
    // Stift
    flaeche.addEventListener('pointerdown', function (e) { if (lz.werkzeug !== 'stift') return; lz.zieht = true; lz.letzter = [e.clientX, e.clientY]; try { flaeche.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } strich(e.clientX, e.clientY); });
    flaeche.addEventListener('pointermove', function (e) { if (lz.zieht) strich(e.clientX, e.clientY); });
    ['pointerup', 'pointercancel'].forEach(function (n) { flaeche.addEventListener(n, function () { lz.zieht = false; }); });
    w.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); F.zurueck(); } });
    passeFlaeche();
    window.addEventListener('resize', passeFlaeche);
    return w;
  }
  function passeFlaeche() {
    if (!lz || !lz.flaeche) return;
    var r = window.devicePixelRatio || 1, c = lz.flaeche;
    c.width = Math.max(1, Math.round(innerWidth * r)); c.height = Math.max(1, Math.round(innerHeight * r));
    lz.ctx = c.getContext('2d'); lz.ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  function strich(x, y) {
    var g = lz.ctx; if (!g) return;
    g.strokeStyle = lz.farbe; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(lz.letzter[0], lz.letzter[1]); g.lineTo(x + 0.01, y + 0.01); g.stroke();
    lz.letzter = [x, y];
  }
  function setzePunkt(x, y) { if (lz && lz.punkt) { lz.punkt.style.left = x + 'px'; lz.punkt.style.top = y + 'px'; } }
  function beiMaus(e) { if (lz) setzePunkt(e.clientX, e.clientY); }
  function frageZeiger() {
    var d = D(); if (!lz || !lz.bounds || lz.fragt || !d || !d.screen || !d.screen.getCursorScreenPoint) return;
    lz.fragt = true;
    versuch(function () { return d.screen.getCursorScreenPoint(); }).then(function (p) { if (lz && lz.bounds && p) setzePunkt(p.x - lz.bounds.x, p.y - lz.bounds.y); }, function () {}).then(function () { if (lz) lz.fragt = false; });
  }
  function mausFangen(an) {
    var d = D(); if (!d) return Promise.resolve();
    return versuch(function () { return an ? d.window.setIgnoreMouseEvents(false) : d.window.setIgnoreMouseEvents(true, { forward: true }); });
  }
  /* Werkzeug: 'laser' (Klicks gehen durch) | 'stift' (Fenster fängt die Maus). Schlägt es fehl: zurück zum normalen Fenster. */
  F.werkzeug = function (w) {
    if (!lz) return Promise.resolve(false);
    lz.werkzeug = w === 'stift' ? 'stift' : 'laser';
    if (wurzel) wurzel.setAttribute('data-werkzeug', lz.werkzeug);
    if (lz.knoepfe) { lz.knoepfe.laser.setAttribute('aria-pressed', lz.werkzeug === 'laser' ? 'true' : 'false'); lz.knoepfe.stift.setAttribute('aria-pressed', lz.werkzeug === 'stift' ? 'true' : 'false'); }
    aendereStand(function (x) { x.werkzeug = lz.werkzeug; });
    return mausFangen(lz.werkzeug === 'stift' || lz.ueberRand).then(function () { return true; }, function (e) {
      return F.zurueck('Laserpunkt und Stift gehen gerade nicht: ' + grundSatz(e) + ' Das Fenster ist wieder normal.').then(function () { return false; });
    });
  };
  F.loeschen = function () { if (lz && lz.ctx) lz.ctx.clearRect(0, 0, innerWidth, innerHeight); };

  function melde(k, fn) {
    var d = D();
    return versuch(function () { return d.globalShortcut.register(k, fn); }).then(function (ok) {
      if (ok === false) throw fehler('Das Kürzel ' + k + ' ist schon belegt (vielleicht von einem anderen Programm).');
      angemeldet.push(k);
    });
  }
  function notausgang() { return F.zurueck(); }

  /* ---------- Einrichten nach dem Laden (oder direkt, wenn die Seite nicht neu lädt) ---------- */
  function richteEin() {
    var s = stand();
    aktuell = s.modus;
    if (s.modus === 'fenster') return richteFensterEin(s);
    if (s.modus === 'laser') return richteLaserEin(s);
    return Promise.resolve(true);
  }
  function richteFensterEin(s) {
    var d = D();
    var offen = LW.zustand.doc && LW.zustand.doc.id === s.docId ? Promise.resolve(LW.zustand.doc) : s.docId ? LW.oeffne(s.docId) : Promise.resolve(null);
    return offen.then(function (doc) {
      zeigeFenster(doc);
      versuch(function () { return d.window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); }).then(null, function (e) {
        ui.toast('Das Fenster bleibt nur auf dieser Arbeitsfläche vorn: ' + grundSatz(e), 'hinweis');
      });
      if (d.window.place) versuch(function () { return d.window.place({ anchor: 'top_right', margin: 16 }); }).then(null, function () { /* Lage ist nicht wichtig */ });
      return LW.app.recht('shortcuts', false).then(function (darf) {
        if (!darf) return false;
        return melde(KUERZEL.notaus, notausgang).then(function () { return true; }, function () { return false; });
      }).then(function (an) { if (F.setzeNotaus) F.setzeNotaus(an); return true; });
    });
  }
  function richteLaserEin(s) {
    var d = D();
    zeigeLaser();
    return LW.app.recht('shortcuts', false).then(function (darf) { if (!darf) throw fehler('Der App fehlt das Recht «Tastenkürzel».'); })
      .then(function () { return melde(KUERZEL.notaus, notausgang); })
      .then(function () { return melde(KUERZEL.laser, function () { F.werkzeug('laser'); }); })
      .then(function () { return melde(KUERZEL.stift, function () { F.werkzeug('stift'); }); })
      .then(function () { return versuch(function () { return d.screen.getAllDisplays(); }); })
      .then(function (alle) {
        return versuch(function () { return d.screen.getCursorScreenPoint(); }).then(null, function () { return null; }).then(function (p) {
          alle = alle || [];
          var b = p ? alle.filter(function (x) { var r = x.bounds; return p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height; })[0] : null;
          b = b || alle[0];
          if (!b) throw fehler('Die App findet keinen Bildschirm.');
          return versuch(function () { return d.window.setBounds(b.bounds); }).then(function () { return versuch(function () { return d.window.getBounds(); }).then(null, function () { return b.bounds; }); });
        });
      })
      .then(function (bounds) { lz.bounds = bounds; return versuch(function () { return d.window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); }); })
      .then(function () { return F.werkzeug(s.werkzeug === 'stift' ? 'stift' : 'laser'); })
      .then(function (ok) { if (ok && wurzel) wurzel.focus(); return ok; })
      .catch(function (e) { return F.zurueck('Laserpunkt und Stift gehen gerade nicht: ' + grundSatz(e) + ' Das Fenster ist wieder normal.').then(function () { return false; }); });
  }

  /* ---------- Start: welcher Modus läuft wirklich? ---------- */
  function starte() {
    var d = D(), s = stand();
    if (!d) { if (s.modus !== 'normal') aendereStand(function (x) { x.modus = 'normal'; }); return Promise.resolve(); }
    return versuch(function () { return d.window.getOptions(); }).then(function (o) { return o && o.applied; }, function () { return null; }).then(function (applied) {
      var ist = modusAus(applied);
      if (ist === 'normal') {
        aktuell = 'normal';
        if (s.modus !== 'normal') {   // der Wechsel ist nicht angekommen
          aendereStand(function (x) { x.modus = 'normal'; });
          ui.toast('Das Fenster liess sich nicht umbauen. Versuche es nochmals.', 'hinweis');
          return;
        }
        if (s.zurueck || s.meldung) return nachRueckkehr();
        return;
      }
      if (s.modus === ist) return richteEin();
      // Das Fenster steht schwebend, aber gewollt ist etwas anderes: nie ein unbedienbares Fenster stehen lassen
      if (s.modus === 'normal' && s.versuch && Date.now() - s.versuch < 20000) {
        aktuell = ist;
        return versuch(function () { return d.window.setIgnoreMouseEvents(false); }).then(null, function () {}).then(function () {
          var text = 'Das normale Fenster liess sich nicht wiederherstellen. Schliesse die App und öffne sie neu.';
          if (ist === 'laser') { zeigeLaser(); lz.werkzeug = 'stift'; if (wurzel) wurzel.setAttribute('data-werkzeug', 'stift'); } else zeigeFenster(LW.zustand.doc);
          zeigeFehler(text); ui.toast(text, 'fehler', { dauer: 15000 });
        });
      }
      aktuell = ist;
      return F.zurueck('Das Fenster stand noch schwebend. Es ist wieder normal.');
    });
  }
  var bereit = new Promise(function (ok) { LW.an('bereit', ok); });
  F.bereit = Promise.all([bereit, LW.app && LW.app.bereit]).then(starte).catch(function (e) { console.warn('Schwebendes Fenster:', msg(e)); })
    .then(function () { F.fertig = true; });

  /* ---------- Befehle ---------- */
  function aktivFenster() {
    if (!D()) return NUR_APP;
    if (aktuell === 'fenster') return true;
    if (aktuell !== 'normal') return 'Gehe zuerst zurück zum normalen Fenster.';
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.schau && LW.schau.laeuft()) return 'Beende zuerst die Vorführung.';
    return true;
  }
  function aktivLaser() {
    if (!D()) return NUR_APP;
    if (aktuell === 'laser') return true;
    if (aktuell !== 'normal') return 'Gehe zuerst zurück zum normalen Fenster.';
    if (LW.schau && LW.schau.laeuft()) return 'Beende zuerst die Vorführung.';
    return true;
  }
  function dialogLaser() {
    var inhalt = el('div', { class: 'lw-fm-erklaerung' }, [
      el('p', { text: 'Das Fenster wird durchsichtig und liegt über dem ganzen Bildschirm, auch über anderen Programmen. Ein roter Punkt folgt der Maus; Klicks gehen durch.' }),
      el('ul', {}, [
        el('li', {}, [el('kbd', { text: KUERZEL.stift }), document.createTextNode(' Stift: zeichnen über allem (Farben, Löschen)')]),
        el('li', {}, [el('kbd', { text: KUERZEL.laser }), document.createTextNode(' zurück zum Laserpunkt')]),
        el('li', {}, [el('kbd', { text: KUERZEL.notaus }), document.createTextNode(' Notausgang: bringt immer das normale Fenster zurück')])
      ]),
      el('p', { class: 'lw-text-leise', text: 'Oben rechts steht ein kleiner Knopf «Beenden». Zeichnungen werden nicht gespeichert. Das Fenster lädt beim Umbauen neu; das Dokument wird vorher gespeichert.' })
    ]);
    ui.dialog({ titel: 'Laserpunkt und Stift über dem Bildschirm', inhalt: inhalt, breite: 480, knoepfe: [
      { text: 'Abbrechen', art: 'ghost' },
      { text: 'Starten', art: 'haupt', aktion: function () { wechsle('laser'); } }
    ] });
    return true;
  }
  LW.befehl('schwebe.fenster', { titel: 'Schwebendes Fenster mit Notizen, Uhr und Stoppuhr (nur in der App)', aktiv: aktivFenster,
    ausfuehren: function () { return aktuell === 'fenster' ? F.zurueck() : wechsle('fenster'); } });
  LW.befehl('schwebe.laser', { titel: 'Laserpunkt und Stift über dem ganzen Bildschirm (nur in der App)', aktiv: aktivLaser,
    ausfuehren: function () { return aktuell === 'laser' ? F.zurueck() : dialogLaser(); } });
})();
