/* == 12b-autofit.js: AutoFit für Textrahmen (K-12a «Text verkleinern», K-12b «Form an Text»). Besitzer: Leitung ==
   Rahmenfeld rahmen.autofit: fehlt = aus (wie bisher), 'text' = die Schrift wird verkleinert, bis der Text in den Rahmen passt,
   'form' = der Rahmen wird so hoch wie sein Text (wächst und schrumpft).
   'text': Faktor 50 bis 100 % in ganzen Prozent (Binärsuche, höchstens 6 Messungen; 100 % wird zuerst geprüft). Er steht nur im Speicher
   als CSS-Variable --lw-fs am Rahmen-Element (06-modell.js: Schriftgrösse, Abstand davor/danach und Laufweite der Formatvorlage sind
   calc(Xpt * var(--lw-fs,1))) und nie im Dokument. Nach Laden, Rückgängig oder jeder Änderung wird neu gemessen.
   'form': nach dem Lesen des Textes (Ereignis 'text-gelesen') wird rahmen.h die gemessene Höhe, im selben Rückgängig-Schritt (anhaengen);
   beim Tippen steht die Höhe sofort im DOM. Wächst und schrumpft; nie kleiner als eine Zeile (leerer Rahmen = eine Zeile).
   Nie gerechnet wird während einer Eingabe mit Zusammensetzen (IME); danach (compositionend) kommt 'tippt' und damit die Messung.
   Gesperrt, mit Grund: verkettete Rahmen (rahmen.story), Lernpfad-Seiten, Haupttext eines Dokuments.
   Für Exporte: LW.autofit.faktor(rahmenId) -> 0.5 … 1 (1 = nichts verkleinert; auch ohne Messung). E.rendereSeite wird so umhüllt, dass jede neu
   gezeichnete Seite (Vorschau, Miniatur, Präsentation, Export) den zuletzt gemessenen Faktor trägt, solange der Text derselbe ist. == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, A = LW.autofit = {};
  var merk = {};            // rahmenId -> { sig, f }   (Speicher, nie im Dokument)
  var komponiert = false;   // IME-Eingabe läuft
  var eigen = 0;            // >0 während wir selbst ins Modell schreiben (kein Messen im Echo)
  var MIN = 50;             // Prozent
  var TOL = 1;              // px Toleranz beim Vergleich scrollHeight / clientHeight

  function doc() { return LW.zustand.doc; }
  function bearbeitbar() { return !!doc() && LW.zustand.modus === 'bearbeiten' && !LW.gesperrt(); }
  function sig(r) { return JSON.stringify([r.b, r.h, r.bloecke]); }

  /* Warum geht AutoFit bei diesem Rahmen nicht? true = geht, sonst der Grund */
  A.grund = function (f, d) {
    d = d || doc();
    if (!f || !f.rahmen) return 'Wähle zuerst einen Textrahmen.';
    var r = f.rahmen;
    if (r.typ !== 'text') return 'AutoFit gibt es nur für Textrahmen.';
    if (r.story || (LW.story && LW.story.ist(d, r))) return 'Bei verketteten Rahmen läuft der Text in den nächsten Rahmen; AutoFit ist hier gesperrt.';
    if (f.seite && f.seite.lp) return 'Auf Lernpfad-Seiten ist AutoFit gesperrt.';
    if (d && d.art === 'dokument' && r.rolle === 'haupt') return 'Der Haupttext eines Dokuments läuft über mehrere Seiten; AutoFit ist hier gesperrt.';
    return true;
  };
  /* Entscheid David (28.11.): Platzhalter NEUER Folien haben sofort «Text verkleinern», wie in PowerPoint. Bestehende, importierte und duplizierte
     Folien bleiben, wie sie sind. Gilt nur dort, wo der Benutzer eine Folie neu anlegt: Befehl «Neue Folie» (seite.neu, unten umhüllt) und die erste
     Folie einer neuen Präsentation (LW.neu in 16-rahmen.js ruft A.neueFolie auf: Zeile von der Leitung). Nur Textplatzhalter, nicht verkettet, ohne eigene Einstellung. */
  A.neueFolie = function (seite, d) {
    if (!seite || !d || d.art !== 'praesentation') return seite;
    (seite.rahmen || []).forEach(function (r) {
      if (r && (r.typ || 'text') === 'text' && r.platzhalter && !r.story && r.autofit === undefined) r.autofit = 'text';
    });
    return seite;
  };
  (function neueFolieAnschliessen() {   // seite.neu ist schon registriert (11-seiten.js lädt vorher); LW.neueSeite nur während dieses Befehls ergänzen
    var def = LW.befehle && LW.befehle['seite.neu'], neueSeite = LW.neueSeite, an = false;
    if (!def || typeof neueSeite !== 'function' || def.__autofit) return;
    var aus = def.ausfuehren;
    def.ausfuehren = function () { an = true; try { return aus.apply(this, arguments); } finally { an = false; } };
    def.__autofit = true;
    LW.neueSeite = function (d) { var s = neueSeite.apply(this, arguments); return an ? A.neueFolie(s, d) : s; };
  })();
  A.modus = function (r) { return r && (r.autofit === 'text' || r.autofit === 'form') ? r.autofit : 'aus'; };
  A.faktor = function (rahmenId) {
    var m = merk[rahmenId];
    if (!m) return 1;
    var f = LW.zustand.doc && LW.objekte && LW.objekte.finde ? LW.objekte.finde(rahmenId) : null;
    return f && A.modus(f.rahmen) === 'text' && m.sig === sig(f.rahmen) ? m.f : 1;
  };

  /* ---------- Messen ---------- */
  function ueberPx(rEl) {   // Text unter dem Rahmen in px (>0 = passt nicht); bei Mitte/Unten wird kurz oben ausgerichtet, sonst fehlt der Überstand nach oben
    var flex = rEl.style.display === 'flex', jc = rEl.style.justifyContent;
    if (flex) rEl.style.justifyContent = 'flex-start';
    var u = rEl.scrollHeight - rEl.clientHeight;
    if (flex) rEl.style.justifyContent = jc;
    return u;
  }
  function setzeF(rEl, p) { if (p >= 100) rEl.style.removeProperty('--lw-fs'); else rEl.style.setProperty('--lw-fs', String(p / 100)); }
  function sucheProzent(rEl) {
    setzeF(rEl, 100);
    if (ueberPx(rEl) <= TOL) return 100;
    setzeF(rEl, MIN);
    if (ueberPx(rEl) > TOL) return MIN;
    var lo = MIN, hi = 100;
    while (hi - lo > 1) {
      var mid = Math.floor((lo + hi) / 2);
      setzeF(rEl, mid);
      if (ueberPx(rEl) <= TOL) lo = mid; else hi = mid;
    }
    setzeF(rEl, lo);
    return lo;
  }
  function hoeheMm(rEl, sEl, d) {   // Höhe, die der Text braucht, in mm (Rahmen vorübergehend ohne feste Höhe)
    var alt = rEl.style.height;
    rEl.style.height = 'auto';
    var px = rEl.offsetHeight;
    rEl.style.height = alt;
    return px / sEl.offsetHeight * d.format.h;
  }
  /* Eine Seite durchgehen. Gibt die Rahmen zurück, bei denen 'form' eine andere Höhe verlangt: [{ id, h }] */
  function messeSeite(seite, sEl, d, opt) {
    var form = [];
    if (!sEl || !sEl.offsetHeight || !seite.rahmen) return form;
    var fern = sEl.classList.contains('lw-fern');
    if (fern) sEl.classList.add('lw-misst');
    try {
      seite.rahmen.forEach(function (r) {
        var m = A.modus(r);
        var rEl = sEl.querySelector('.lw-rahmen[data-rahmen="' + r.id + '"]');
        if (!rEl) return;
        if (m === 'aus' || A.grund({ rahmen: r, seite: seite }, d) !== true) { if (rEl.style.getPropertyValue('--lw-fs')) rEl.style.removeProperty('--lw-fs'); delete merk[r.id]; return; }
        if (m === 'text') {
          var p = sucheProzent(rEl);
          merk[r.id] = { sig: sig(r), f: p / 100 };
        } else {   // 'form'
          if (rEl.style.getPropertyValue('--lw-fs')) rEl.style.removeProperty('--lw-fs');
          delete merk[r.id];
          var h = Math.max(4, Math.ceil(hoeheMm(rEl, sEl, d) * 10) / 10);
          if (Math.abs(h - r.h) >= 0.1) {
            rEl.style.height = h + 'mm';
            form.push({ id: r.id, h: h });
          }
        }
      });
    } finally { if (fern) sEl.classList.remove('lw-misst'); }
    return form;
  }
  /* seitenIds: Array oder null = alle. opt.schreibe: Höhen von 'form' ins Modell (im selben Rückgängig-Schritt) */
  function messe(seitenIds, opt) {
    var d = doc();
    if (!d || LW.zustand.ansicht !== 'editor' || komponiert || !E.seiteEl || (E.gezeigtesDoc && E.gezeigtesDoc() !== d)) return;
    var neu = [];
    (d.seiten || []).forEach(function (s) {
      if (seitenIds && seitenIds.indexOf(s.id) < 0) return;
      if (!(s.rahmen || []).some(function (r) { return r.autofit; })) return;
      var f = messeSeite(s, E.seiteEl(s.id), d, opt);
      if (f.length) neu.push({ seite: s.id, rahmen: f });
    });
    if (neu.length && opt && opt.schreibe && bearbeitbar()) {
      var ids = neu.map(function (n) { return n.seite; });
      eigen++;
      var ok = false;
      try {
        ok = LW.aendern('Form an Text', function (dd) {
          neu.forEach(function (n) {
            var s = LW.seite(n.seite);
            n.rahmen.forEach(function (x) { (s.rahmen || []).forEach(function (r) { if (r.id === x.id && A.modus(r) === 'form') r.h = x.h; }); });
          });
        }, { seiten: ids, ausSync: true, ohneRendern: true, anhaengen: true, auchGesperrt: true });
      } finally { eigen--; }
      if (ok === false) neu.forEach(function (n) {   // nicht geschrieben (z. B. nach Rückgängig): Anzeige wieder wie das Modell
        var sEl = E.seiteEl(n.seite), s = LW.seite(n.seite);
        n.rahmen.forEach(function (x) { (s.rahmen || []).forEach(function (r) { var rEl = sEl && r.id === x.id && sEl.querySelector('.lw-rahmen[data-rahmen="' + r.id + '"]'); if (rEl) rEl.style.height = r.h + 'mm'; }); });
      });
    }
  }
  A.messe = function (seitenIds) { messe(seitenIds || null, { schreibe: true }); };

  /* ---------- Ereignisse ---------- */
  var planer = 0;
  function plane() { if (!planer) planer = requestAnimationFrame(function () { planer = 0; try { messe(null, { schreibe: true }); } catch (e) { console.error('LW AutoFit', e); } }); }
  document.addEventListener('compositionstart', function () { komponiert = true; }, true);
  document.addEventListener('compositionend', function () { komponiert = false; }, true);
  LW.an('tippt', function (e) { try { messe(e && e.seitenId ? [e.seitenId] : null, { schreibe: false }); } catch (x) { console.error('LW AutoFit', x); } });   // sofort, nur DOM
  LW.an('text-gelesen', function (e) { if (!eigen) try { messe(e && e.seitenIds ? e.seitenIds : null, { schreibe: true }); } catch (x) { console.error('LW AutoFit', x); } });
  LW.an('doc-geaendert', function (e) {
    if (eigen || (e && e.ohneRendern)) return;   // ohneRendern = Tippen: 'tippt' hat gemessen, 'text-gelesen' schreibt
    try { messe(e && e.seitenIds ? e.seitenIds : null, { schreibe: true }); } catch (x) { console.error('LW AutoFit', x); }
  });
  ['doc-geladen', 'ansicht', 'modus', 'bereit'].forEach(function (ev) { LW.an(ev, plane); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(plane);

  /* Jede gezeichnete Seite trägt den bekannten Faktor (Vorschau, Miniatur, Präsentation, Export); der Editor misst danach neu. */
  var rendereVor = E.rendereSeite;
  E.rendereSeite = function (seite, opt) {
    var s = rendereVor.apply(this, arguments);
    try {
      var d = (opt && opt.doc) || doc();
      (seite.rahmen || []).forEach(function (r) {
        var m = merk[r.id];
        if (!m || A.modus(r) !== 'text' || m.sig !== sig(r) || m.f >= 1) return;
        var rEl = s.querySelector('.lw-rahmen[data-rahmen="' + r.id + '"]');
        if (rEl && A.grund({ rahmen: r, seite: seite }, d) === true) rEl.style.setProperty('--lw-fs', String(m.f));
      });
    } catch (e) { console.error('LW AutoFit', e); }
    return s;
  };

  /* ---------- Befehle ---------- */
  function aktuellerRahmen() {
    var O = LW.objekte, w = O && O.gewaehlt ? O.gewaehlt() : [];
    if (w.length === 1) return O.finde(w[0]);
    if (w.length > 1) return null;
    var a = E.auswahl ? E.auswahl() : null;
    return a && a.rahmenId && O ? O.finde(a.rahmenId) : null;
  }
  function aktivGrund() {
    if (!doc()) return 'Öffne zuerst ein Dokument.';
    if (!bearbeitbar()) return LW.gesperrt() || 'Nur im Modus «Bearbeiten» möglich.';
    var f = aktuellerRahmen();
    var g = A.grund(f);
    if (g !== true) return g;
    if (f.rahmen.gesperrt) return 'Der Rahmen ist gesperrt.';
    return true;
  }
  var TITEL = { text: 'Text bei Überlauf verkleinern', form: 'Form an Text anpassen', aus: 'Nicht automatisch anpassen' };
  A.TITEL = TITEL;
  LW.befehl('rahmen.autofit', {
    titel: 'Textanpassung umschalten', versteckt: true,   // sichtbar sind die drei Einzelbefehle unten
    aktiv: aktivGrund,
    ausfuehren: function (arg) {
      var f = aktuellerRahmen(), g = aktivGrund();
      if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
      var neu = arg === 'text' || arg === 'form' || arg === 'aus' ? arg : (A.modus(f.rahmen) === 'aus' ? 'text' : 'aus');
      if (neu === A.modus(f.rahmen)) return true;
      var id = f.rahmen.id, sid = f.seite.id;
      var ok = LW.aendern(TITEL[neu], function () {
        var r = LW.objekte.finde(id).rahmen;
        if (neu === 'aus') delete r.autofit; else r.autofit = neu;
      }, { seiten: [sid] });
      return ok !== false;
    }
  });
  /* K-12b (Befund Q-01): jede Anpassung einzeln erreichbar, im Befehlsfeld und im Rechtsklick-Menü des Textrahmens */
  ['text', 'form', 'aus'].forEach(function (m) {
    LW.befehl('rahmen.autofit-' + m, { titel: TITEL[m], aktiv: aktivGrund,
      gedrueckt: function () { var f = aktuellerRahmen(); return !!(f && A.modus(f.rahmen) === m); },
      ausfuehren: function () { return LW.fuehreAus('rahmen.autofit', m); } });
  });
  if (LW.objekte && LW.objekte.kontext) LW.objekte.kontext(function (liste) {
    if (!liste || liste.length !== 1 || liste[0].typ !== 'text') return [];
    var g = aktivGrund(), jetzt = A.modus(liste[0]);
    return ['text', 'form', 'aus'].map(function (m) {   // das Menü kennt keine Untermenüs: drei Einträge, der gewählte mit Häkchen
      return { text: (jetzt === m ? '✓ ' : '') + TITEL[m], gesperrt: g === true ? false : g, aktion: function () { LW.fuehreAus('rahmen.autofit', m); } };
    }).concat(['trenner']);
  });
  /* Band: Menü «Textanpassung» im Kontextreiter Objekt (Eintrag in 14c-band-daten.js); wie PowerPoint, der gewählte Modus ist markiert */
  A.menuEintraege = function () {
    var f = aktuellerRahmen(), g = aktivGrund(), jetzt = f ? A.modus(f.rahmen) : 'aus';
    return ['aus', 'text', 'form'].map(function (m) {
      return { text: TITEL[m], gewaehlt: jetzt === m, gesperrt: g === true ? false : g, aktion: function () { LW.fuehreAus('rahmen.autofit-' + m); } };
    });
  };
  A.imBand = function () { var f = aktuellerRahmen(); return !!(f && f.rahmen.typ === 'text'); };
  A.zustand = function (rahmenId) {
    var f = LW.objekte && LW.objekte.finde ? LW.objekte.finde(rahmenId) : null;
    return f ? { modus: A.modus(f.rahmen), faktor: A.faktor(rahmenId), grund: A.grund(f) } : null;
  };
})();
