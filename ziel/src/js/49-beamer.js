/* == 49-beamer.js: «Beamer einrichten» (Wunschfunktion, Vorbau; Nummer: siehe EINBAU-beamer.md, Punkt 1) ==
   Erkennt die Bildschirme, schickt AUF KLICK (nie automatisch) ein zweites Fenster oder dieses Fenster auf den Beamer-Bildschirm, merkt die Wahl
   (LW.ablage 'beamer'), tauscht Referenten- und Beamer-Bildschirm und gibt, wo die Schnittstelle fehlt, eine Anleitung zum Selbermachen.
   Mittel, in dieser Reihenfolge (docs/laufzeit/desktop.txt, docs/APP.md):
     'app'    installierte App: desktop.screen.getAllDisplays() (braucht das Recht «overlay») und desktop.window.getBounds/setBounds. Ein zweites Fenster
              kann die App-Schnittstelle NICHT öffnen; sie verschiebt nur das eigene Fenster.
     'fenster' Browser: window.getScreenDetails() (Window-Management, braucht Erlaubnis), window.open mit left/top/width/height (im Artefakt meist gesperrt:
              desktop.txt/seiten-regeln.txt), requestFullscreen({screen}).
     'zahl'   nur screen.isExtended (ja/nein, ohne Namen und Lage) -> Anleitung zum Selbermachen.
     'keine'  nichts -> Anleitung.
   Das zweite Fenster, das sich öffnet, trägt «#lw-beamer=<Dokument-ID>» in der Adresse: Es öffnet das Dokument und folgt von selbst (referent.folgen, 71-referent.js).
   Alle Zugriffe laufen über eine Fassade (B.setzeFassade), damit Tests sie durch eine Attrappe ersetzen können. Nur gegen Attrappen geprüft; am echten Gerät
   mit zwei Bildschirmen NICHT geprüft. Der Zugang zur App läuft nur über LW.app.roh() und LW.app.recht() (wie 78-schwebe.js). */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, el = ui.el;
  var B = LW.beamer = {};
  var MERKER = 'beamer', FENSTER = 'lw-beamer-fenster', MARKE = '#lw-beamer=';

  /* ---------- Texte (Status -> Satz) ---------- */
  var ANLEITUNG = [
    'Öffne dasselbe Dokument in einem zweiten Fenster (derselbe Browser, neues Fenster).',
    'Ziehe dieses zweite Fenster an der Titelleiste auf den Beamer-Bildschirm.',
    'Wähle dort «Vorführen» und dann «Als Beamer-Fenster folgen». Lasse «Ganzer Bildschirm» eingeschaltet (Mac: Control + Befehl + F, Windows: F11).',
    'Starte im ersten Fenster die Referentenansicht. Die Folien erscheinen von selbst auf dem Beamer.',
    'Zeigen beide Bildschirme dasselbe? Dann sind sie gespiegelt. Stelle sie in den Systemeinstellungen (Bildschirme) auf «Erweitern» statt «Spiegeln».'
  ];
  var TEXT = {
    eingerichtet: 'Eingerichtet: Der Beamer-Bildschirm ist gemerkt.',
    getauscht: 'Getauscht: Referenten- und Beamer-Bildschirm haben die Plätze gewechselt.',
    getauscht_halb: 'Das Beamer-Fenster ist auf dem anderen Bildschirm. Ziehe dieses Fenster selbst auf den Beamer-Bildschirm.',
    nur_von_hand: 'Tauschen geht hier nur von Hand: Ziehe das Beamer-Fenster auf den anderen Bildschirm und dieses Fenster auf den ersten.',
    schnittstelle_fehlt: 'Dieses Fenster kann die Bildschirme nicht abfragen oder verschieben. Du kannst es von Hand einrichten.',
    ein_bildschirm: 'Es ist nur ein Bildschirm zu sehen. Schliesse den Beamer an und stelle die Bildschirme auf «Erweitern».',
    erlaubnis_verweigert: 'Die Erlaubnis für die Bildschirme fehlt. Erlaube sie in den Einstellungen des Browsers oder unter «App und Dateien» (Recht «Schwebendes Fenster») und versuche es noch einmal.',
    popup_blockiert: 'Das Fenster kann von hier aus nicht geöffnet werden (der Browser oder das Werkzeug sperrt neue Fenster). Ziehe ein zweites Fenster von Hand auf den Beamer-Bildschirm.',
    fehler: 'Das ging nicht. Du kannst den Beamer von Hand einrichten.',
    bereit: 'Bildschirme erkannt.'
  };
  function satz(status) { return TEXT[status] || TEXT.fehler; }

  /* ---------- Reine Logik ---------- */
  function zahl(x) { return typeof x === 'number' && isFinite(x); }
  function ganz(x, v) { return zahl(x) ? Math.round(x) : v; }
  /* Einheitliche Form: { label, x, y, b, h, intern, dieser } */
  function normal(r) {
    if (!r || typeof r !== 'object') return null;
    var x = ganz(r.x, null), y = ganz(r.y, null), b = ganz(r.b, null), h = ganz(r.h, null);
    if (x === null || y === null || b === null || h === null || b <= 0 || h <= 0) return null;
    return { label: typeof r.label === 'string' ? r.label : '', x: x, y: y, b: b, h: h, intern: !!r.intern, dieser: !!r.dieser };
  }
  function gleich(a, b) {
    if (!a || !b) return false;
    if (a.label && b.label && a.label === b.label) return true;
    return a.x === b.x && a.y === b.y && a.b === b.b && a.h === b.h;
  }
  /* Welcher Bildschirm soll der Beamer sein? Gemerkter (Name, sonst Lage) vor erstem externen vor erstem anderen. Nie der Bildschirm dieses Fensters. */
  B.wahl = function (liste, gemerkt) {
    var alle = (liste || []).map(normal).filter(Boolean);
    var andere = alle.filter(function (s) { return !s.dieser; });
    if (!andere.length) return null;
    var m = gemerkt && typeof gemerkt === 'object' ? gemerkt : null;
    if (m) {
      var ml = normal(m) || { label: typeof m.label === 'string' ? m.label : '', x: NaN, y: 0, b: 0, h: 0 };
      var t = andere.filter(function (s) { return ml.label && s.label === ml.label; })[0] || andere.filter(function (s) { return zahl(ml.x) && ml.b > 0 && s.x === ml.x && s.y === ml.y && s.b === ml.b && s.h === ml.h; })[0];
      if (t) return t;
    }
    return andere.filter(function (s) { return !s.intern; })[0] || andere[0];
  };
  /* Merkmale für window.open */
  B.merkmale = function (l) {
    var s = normal(l);
    return s ? 'left=' + s.x + ',top=' + s.y + ',width=' + s.b + ',height=' + s.h + ',popup=yes' : 'popup=yes';
  };
  function ausAnleitung() { return ANLEITUNG.slice(); }

  /* ---------- Fassade (alle Zugriffe auf Browser und App) ---------- */
  var roh = {};   // id (Lagetext) -> rohes ScreenDetailed, für requestFullscreen({screen})
  function schluessel(s) { return s.x + ',' + s.y + ',' + s.b + ',' + s.h; }
  function fehlerStatus(e) {
    var n = e && e.name ? e.name : '', m = e && e.message ? e.message : '';
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError' || /^EPERM/.test(m)) return 'erlaubnis_verweigert';
    return 'fehler';
  }
  function standardFassade() {
    function app() { return LW.app && LW.app.roh ? LW.app.roh() : null; }
    function weiter(x) { return Promise.resolve(x); }
    return {
      lese: function () {
        var D = app();
        if (D && D.screen && D.screen.getAllDisplays) {
          return LW.app.recht('overlay', true).then(function (ok) {
            if (!ok) return { weg: 'app', status: 'erlaubnis_verweigert', erweitert: null, bildschirme: [] };
            return weiter(D.window && D.window.getBounds ? D.window.getBounds() : null).then(function (fb) { return fb; }, function () { return null; }).then(function (fb) {
              return D.screen.getAllDisplays().then(function (ds) {
                var liste = (ds || []).map(function (d) { var bd = d.bounds || {}; return { label: d.label || ('Bildschirm ' + d.id), x: bd.x, y: bd.y, b: bd.width, h: bd.height, intern: !!d.internal }; });
                var mx = fb ? fb.x + fb.width / 2 : NaN, my = fb ? fb.y + fb.height / 2 : NaN;
                liste.forEach(function (s) { s.dieser = zahl(mx) && mx >= s.x && mx < s.x + s.b && my >= s.y && my < s.y + s.h; });
                if (liste.length && !liste.some(function (s) { return s.dieser; })) liste[0].dieser = true;
                return { weg: 'app', erweitert: liste.length > 1, bildschirme: liste };
              });
            });
          }).catch(function (e) { return { weg: 'app', status: fehlerStatus(e), erweitert: null, bildschirme: [] }; });
        }
        var erweitert = null;
        try { erweitert = typeof screen !== 'undefined' && 'isExtended' in screen ? !!screen.isExtended : null; } catch (e) { erweitert = null; }
        if (typeof window.getScreenDetails === 'function') {
          return weiter(window.getScreenDetails()).then(function (det) {
            roh = {};
            var liste = ((det && det.screens) || []).map(function (s) {
              var l = { label: s.label || '', x: ganz(s.left, ganz(s.availLeft, null)), y: ganz(s.top, ganz(s.availTop, null)), b: ganz(s.width, null), h: ganz(s.height, null), intern: !!(s.isInternal) };
              l.dieser = !!(det.currentScreen && (det.currentScreen === s || (det.currentScreen.label && det.currentScreen.label === s.label && det.currentScreen.left === s.left && det.currentScreen.top === s.top)));
              roh[schluessel(l)] = s; return l;
            });
            if (liste.length && !liste.some(function (s) { return s.dieser; })) liste[0].dieser = true;
            return { weg: 'fenster', erweitert: liste.length > 1 || erweitert === true, bildschirme: liste };
          }, function (e) { return { weg: 'fenster', status: fehlerStatus(e), erweitert: erweitert, bildschirme: [] }; });
        }
        return weiter({ weg: erweitert === null ? 'keine' : 'zahl', erweitert: erweitert, bildschirme: [] });
      },
      /* Dieses Fenster auf die Fläche des Beamers (nur App) */
      verschiebeDieses: function (l) {
        var D = app();
        if (!(D && D.window && D.window.setBounds)) return weiter(false);
        return weiter(D.window.setBounds({ x: l.x, y: l.y, width: l.b, height: l.h })).then(function () { return true; }, function () { return false; });
      },
      /* Ganzer Bildschirm auf einem bestimmten Bildschirm (Browser, braucht Klick) */
      vollbild: function (l) {
        var wurzel = document.documentElement, r = roh[schluessel(l)];
        if (!wurzel.requestFullscreen) return weiter(false);
        return weiter(r ? wurzel.requestFullscreen({ screen: r }) : wurzel.requestFullscreen()).then(function () { return true; }, function () { return false; });
      },
      url: function () {
        try { var p = location.protocol; return (p === 'http:' || p === 'https:' || p === 'file:') ? location.href.split('#')[0] : null; } catch (e) { return null; }
      },
      oeffne: function (url, name, l) {
        try { return typeof window.open === 'function' ? window.open(url, name, B.merkmale(l)) : null; } catch (e) { return null; }
      },
      verschiebe: function (f, l) {
        try { if (!f || f.closed || !f.moveTo || !f.resizeTo) return false; f.moveTo(l.x, l.y); f.resizeTo(l.b, l.h); return true; } catch (e) { return false; }
      }
    };
  }
  var F = null;
  function fassade() { return F || (F = standardFassade()); }
  B.setzeFassade = function (f) { F = f || null; };

  /* ---------- Zustand ---------- */
  var z = { zweites: null, rolle: null, bildschirme: [] };   // rolle: 'zweites' | 'dieses' | null
  B.zuruecksetzen = function () { z = { zweites: null, rolle: null, bildschirme: [] }; };
  B.gemerkt = function () { var m = LW.ablage.gemerkt(MERKER, null); return m && typeof m === 'object' ? m : null; };
  function merke(l) { LW.ablage.merke(MERKER, { label: l.label, x: l.x, y: l.y, b: l.b, h: l.h }); }
  function ergebnis(ok, status, mehr) { var r = { ok: ok, status: status, text: satz(status) }; if (mehr) for (var k in mehr) r[k] = mehr[k]; return r; }

  /* ---------- Erkennen (liest nur, ändert nichts) ---------- */
  B.erkennen = function () {
    return Promise.resolve(fassade().lese()).then(function (r) {
      var liste = ((r && r.bildschirme) || []).map(normal).filter(Boolean);
      var res = { weg: (r && r.weg) || 'keine', erweitert: r ? r.erweitert : null, bildschirme: liste, ziel: null, anleitung: [], status: 'bereit', gemerkt: B.gemerkt() };
      if (r && r.status) res.status = r.status;
      else if (liste.length >= 2) { res.ziel = B.wahl(liste, res.gemerkt); if (!res.ziel) res.status = 'ein_bildschirm'; }
      else res.status = res.weg === 'keine' || res.weg === 'zahl' ? (res.erweitert === false ? 'ein_bildschirm' : 'schnittstelle_fehlt') : 'ein_bildschirm';
      if (!res.ziel) res.anleitung = ausAnleitung();
      z.bildschirme = liste;
      return res;
    }, function (e) { return { weg: 'keine', erweitert: null, bildschirme: [], ziel: null, status: fehlerStatus(e), anleitung: ausAnleitung(), gemerkt: B.gemerkt() }; });
  };

  /* ---------- Aktionen (nur aus einem Klick aufrufen) ---------- */
  /* Zweites Fenster öffnen und auf den Beamer legen. Läuft synchron bis window.open (Klick-Erlaubnis des Browsers). */
  B.zweitesOeffnen = function (ziel) {
    var l = normal(ziel), f = fassade(), url = f.url ? f.url() : null, d = LW.zustand.doc;
    if (!l) return Promise.resolve(ergebnis(false, 'fehler'));
    if (!url) return Promise.resolve(ergebnis(false, 'popup_blockiert', { anleitung: ausAnleitung() }));
    var fenster = f.oeffne(url + MARKE + (d && d.id ? encodeURIComponent(d.id) : ''), FENSTER, l);
    if (!fenster || fenster.closed) return Promise.resolve(ergebnis(false, 'popup_blockiert', { anleitung: ausAnleitung() }));
    z.zweites = fenster; z.rolle = 'zweites';
    f.verschiebe(fenster, l);   // falls der Browser die Lage aus den Merkmalen nicht übernommen hat
    merke(l);
    return Promise.resolve(ergebnis(true, 'eingerichtet', { ziel: l }));
  };
  /* Dieses Fenster wird das Beamer-Fenster: App: Fenster auf den Bildschirm legen; Browser: ganzer Bildschirm dort. Danach folgt es (referent.folgen). */
  B.diesesAufBeamer = function (ziel) {
    var l = normal(ziel), f = fassade();
    if (!l) return Promise.resolve(ergebnis(false, 'fehler'));
    return Promise.resolve(f.verschiebeDieses ? f.verschiebeDieses(l) : false).then(function (ok) {
      if (ok) return true;
      return f.vollbild ? f.vollbild(l) : false;
    }).then(function (ok) {
      if (!ok) return ergebnis(false, 'schnittstelle_fehlt', { anleitung: ausAnleitung() });
      z.rolle = 'dieses'; z.zweites = null; merke(l);
      return ergebnis(true, 'eingerichtet', { ziel: l });
    }, function (e) { return ergebnis(false, fehlerStatus(e), { anleitung: ausAnleitung() }); });
  };
  /* Tauschen: Beamer-Fenster -> Referentenbildschirm, Referentenfenster -> Beamer-Bildschirm. */
  B.tauschen = function () {
    var f = fassade();
    return B.erkennen().then(function (e) {
      var liste = e.bildschirme;
      if (liste.length < 2) return ergebnis(false, e.status === 'bereit' ? 'ein_bildschirm' : e.status, { anleitung: ausAnleitung() });
      var hier = liste.filter(function (s) { return s.dieser; })[0] || liste[0];
      var beamer = e.gemerkt && B.wahl(liste.filter(function (s) { return z.rolle !== 'dieses' || !s.dieser; }), e.gemerkt);
      if (z.rolle === 'dieses') {
        var anderer = liste.filter(function (s) { return !gleich(s, hier); })[0];
        if (!anderer) return ergebnis(false, 'nur_von_hand', { anleitung: ausAnleitung() });
        return Promise.resolve(f.verschiebeDieses ? f.verschiebeDieses(anderer) : false).then(function (ok) { return ok || (f.vollbild ? f.vollbild(anderer) : false); }).then(function (ok) {
          if (!ok) return ergebnis(false, 'nur_von_hand', { anleitung: ausAnleitung() });
          merke(anderer); return ergebnis(true, 'getauscht', { ziel: anderer });
        });
      }
      if (z.rolle === 'zweites' && z.zweites && !z.zweites.closed) {
        var altBeamer = beamer || B.wahl(liste, null);
        if (!altBeamer) return ergebnis(false, 'nur_von_hand', { anleitung: ausAnleitung() });
        if (!f.verschiebe(z.zweites, hier)) return ergebnis(false, 'nur_von_hand', { anleitung: ausAnleitung() });
        return Promise.resolve(f.verschiebeDieses ? f.verschiebeDieses(altBeamer) : false).then(function (ok) {
          merke(hier);
          return ergebnis(true, ok ? 'getauscht' : 'getauscht_halb', { ziel: hier });
        });
      }
      return ergebnis(false, 'nur_von_hand', { anleitung: ausAnleitung() });
    });
  };

  /* ---------- Dialog ---------- */
  function schrittliste(schritte) {
    return el('ol', { class: 'lw-beamer-schritte' }, schritte.map(function (t) { return el('li', { text: t }); }));
  }
  function malGroesse(s) { return s.b + ' × ' + s.h; }
  var dlg = null;
  B.einrichten = function () {
    if (dlg && dlg.el && dlg.el.isConnected) return true;
    var inhalt = el('div', { class: 'lw-beamer' }, el('p', { class: 'lw-text-leise', role: 'status', text: 'Ich suche deine Bildschirme …' }));
    var meldung = el('p', { class: 'lw-beamer-meldung', role: 'status' });
    var knoepfe = [{ text: 'Schliessen', art: 'ghost' }];
    var hatTausch = z.rolle !== null;
    if (hatTausch) knoepfe.unshift({ text: 'Bildschirme tauschen', art: 'ghost', id: 'tauschen', aktion: function () { return B.tauschen().then(function (r) { zeige(r); return false; }); } });
    var auswahl = null;
    function gewaehlt() {
      var r = inhalt.querySelector('input[name="lw-beamer-ziel"]:checked'), i = r ? +r.value : -1;
      return auswahl && auswahl[i] ? auswahl[i] : null;
    }
    function zeige(r) {
      meldung.textContent = r.text || '';
      meldung.className = 'lw-beamer-meldung' + (r.ok ? ' lw-beamer-ok' : '');
      var alt = inhalt.querySelector('.lw-beamer-schritte-box'); if (alt) alt.remove();
      if (r.anleitung && r.anleitung.length) inhalt.appendChild(el('div', { class: 'lw-beamer-schritte-box' }, [el('h3', { text: 'So geht es von Hand' }), schrittliste(r.anleitung)]));
      if (r.ok && r.ziel) ui.toast(r.text + ' (' + (r.ziel.label || malGroesse(r.ziel)) + ')', 'ok');
    }
    dlg = ui.dialog({ titel: 'Beamer einrichten', inhalt: [inhalt, meldung], breite: 520, knoepfe: knoepfe });
    B.erkennen().then(function (e) {
      inhalt.textContent = '';
      auswahl = e.bildschirme;
      if (e.bildschirme.length < 2 || !e.ziel) {
        inhalt.appendChild(el('p', { text: satz(e.status) }));
        inhalt.appendChild(el('div', { class: 'lw-beamer-schritte-box' }, [el('h3', { text: 'So geht es von Hand' }), schrittliste(e.anleitung.length ? e.anleitung : ausAnleitung())]));
        return;
      }
      var g = el('fieldset', { class: 'lw-feldgruppe' }, el('legend', { text: 'Welcher Bildschirm ist der Beamer?' }));
      e.bildschirme.forEach(function (s, i) {
        if (s.dieser) { g.appendChild(el('div', { class: 'lw-beamer-zeile lw-beamer-dieser', text: (s.label || 'Bildschirm') + ', ' + malGroesse(s) + ' (hier ist dieses Fenster, deine Referentenansicht)' })); return; }
        var rb = el('input', { type: 'radio', name: 'lw-beamer-ziel', value: String(i) });
        if (gleich(s, e.ziel)) rb.checked = true;
        g.appendChild(el('label', { class: 'lw-schalter-zeile' }, [rb, document.createTextNode(' ' + (s.label || 'Bildschirm') + ', ' + malGroesse(s) + (s.intern ? ' (eingebaut)' : ''))]));
      });
      inhalt.appendChild(g);
      inhalt.appendChild(el('p', { class: 'lw-text-leise', text: 'Es passiert nur etwas, wenn du unten einen Knopf drückst. Die Wahl wird gemerkt.' }));
      var fuss = dlg.fuss;
      function knopf(text, id, art, tu) {
        var b = ui.knopf(text, art, function () { var l = gewaehlt(); if (!l) { zeige({ text: 'Wähle zuerst den Beamer-Bildschirm.' }); return; } tu(l); });
        b.setAttribute('data-knopf', id); fuss.insertBefore(b, fuss.firstChild);
      }
      /* Reihenfolge im Fuss: «Zweites Fenster» (Hauptknopf) zuletzt eingefügt = zuvorderst; window.open läuft synchron im Klick */
      knopf('Nur merken', 'merken', 'ghost', function (l) { merke(l); zeige(ergebnis(true, 'eingerichtet', { ziel: l })); });
      knopf('Dieses Fenster auf den Beamer', 'dieses', 'ghost', function (l) { B.diesesAufBeamer(l).then(zeige); });
      knopf('Zweites Fenster auf den Beamer', 'zweites', 'haupt', function (l) { B.zweitesOeffnen(l).then(zeige); });
    });
    return true;
  };

  /* ---------- Das geöffnete Beamer-Fenster folgt von selbst ---------- */
  function folgeMarke() {
    var h = ''; try { h = location.hash || ''; } catch (e) { h = ''; }
    if (h.indexOf(MARKE) !== 0) return null;
    try { return decodeURIComponent(h.slice(MARKE.length)); } catch (e) { return null; }
  }
  function startFolgen() {
    var id = folgeMarke(); if (id === null) return;
    var pruefe = function (doc) {
      if (!doc) { ui.toast('Das Dokument für den Beamer liess sich nicht öffnen. Öffne es von Hand und wähle «Als Beamer-Fenster folgen».', 'hinweis'); return; }
      if (LW.fuehreAus('referent.folgen')) {
        var m = B.gemerkt();
        ui.toast('Dieses Fenster ist das Beamer-Fenster. Für den ganzen Bildschirm drücke den Knopf.', 'hinweis', { dauer: 15000, knoepfe: [{ text: 'Ganzer Bildschirm', aktion: function () { if (m) fassade().vollbild(m); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); } }] });
      }
    };
    if (!id) { pruefe(LW.zustand.doc || null); return; }
    LW.oeffne(id).then(pruefe);
  }
  LW.an('bereit', startFolgen);
  if (LW.bereit) startFolgen();

  /* ---------- Befehle ---------- */
  LW.befehl('beamer.einrichten', { titel: 'Beamer einrichten (zweiter Bildschirm)', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; }, ausfuehren: function () { return B.einrichten(); } });
  LW.befehl('beamer.tauschen', { titel: 'Referenten- und Beamer-Bildschirm tauschen', aktiv: function () { return LW.zustand.doc ? true : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () { B.tauschen().then(function (r) { ui.toast(r.text, r.ok ? 'ok' : 'hinweis', { dauer: 8000 }); }); return true; } });
})();
