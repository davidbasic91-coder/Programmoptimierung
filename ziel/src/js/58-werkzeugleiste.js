/* == 58-werkzeugleiste.js: Werkzeugleiste am linken Rand der Dokumentfläche (Paket W, W2: an das Studio angeglichen).
   Reihenfolge und Gruppen wie im Studio (ui/werkzeugleiste.js): Auswahl V, Text T, Lücke U | Textfeld, Bild, Leere Seite | Format übertragen | Hand H, Lupe Z.
   Regeln aus ui/werkzeuge_kern.js (Studio, eigener Code von David, umgeschrieben: LIZENZEN.md «Werkzeugleiste W2»):
   Buchstaben nur ohne Umschalt/Strg/Alt/Cmd und nie beim Tippen oder im Dialog; Leertaste gehalten = Hand, Loslassen bringt die Art davor zurück;
   kurzes Tippen der Leertaste (höchstens 300 ms, ohne Mausdruck) blättert eine Fensterhöhe (Umschalt: zurück); Esc führt zur Auswahl.
   Lupe (werkzeug_buehne.js): Klick eine Zoomstufe grösser, Alt-Klick kleiner, die Stelle unter dem Zeiger bleibt stehen. Hand zieht die Fläche.
   «Lücke» (id 'abstand'; Studio ui/luecke.js, luecke_kern.js): Griff zwischen zwei Blöcken; Ziehen oder ↑ ↓ ändert den Abstand in ganzen mm
   (Umschalt: 5 mm), ← → springt zur nächsten Lücke, Esc bricht das Ziehen ab. Lernpfad-Block (typ 'lp'): props.abstand_mm.nach des OBEREN Blocks,
   die Lücke wird an der Seite gemessen (Ränder können verschmelzen). Normaler Absatz, Tabelle, fester Block: Blockfeld `davor` (pt) des unteren
   Blocks (LW kennt kein «nach»), gezeichnet über ein eigenes <style id="lw-wl-abstand">. Immer über LW.aendern (Rückgängig).
   Kurzbefehle zu vorhandenen Befehlen: Textfeld (textrahmen.neu), Bild (bild.frei), Seite (seite.neu, mit Umschalt: seitenvorlage.zeigen),
   Format übertragen (format.uebertragen). Symbole: aus dem Studio (ui/werkzeug_symbole.svg).
   Besitzer: Paket W. == */
(function () {
  'use strict';
  var LW = window.LW, ui = LW.ui, E = LW.editor;
  var MODI = ['auswahl', 'text', 'textrahmen', 'form', 'abstand', 'hand', 'lupe'];
  var PT_JE_MM = 72 / 25.4;
  var STUFEN = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];   // Zoomstufen des Studios (band.js ZOOM_STUFEN)
  var TIPP_MS = 300, LANG_MS = 400, BLAETTER_ANTEIL = 0.87;
  var TEXT_TEXT = 'Zuerst Text auf der Seite markieren';                    // Grund wie im Studio (Format übertragen)
  var gehalten = false, seit = 0, rueck = false, mausDa = false;           // Leertaste: gehalten, Zeit, Umschalt, Mausdruck dazwischen
  var modus = 'auswahl', vorher = null;   // vorher: Art vor der vorübergehenden Hand (Leertaste)
  var aktiveFormId = 'rechteck';
  var gruppenWahl = { text: 'text', form: 'rechteck', ansicht: 'lupe' };
  var leiste = null, knoepfe = {}, reihenfolge = [];
  var fl = null;                           // #lw-arbeitsflaeche
  var griff = null, luecke = null, zieht = null, cssText = '';

  /* Symbole aus dem Studio (ui/werkzeug_symbole.svg, Davids eigene Zeichnung, 24er Raster) */
  var SYM = {
    auswahl: '<path d="M6.5 4.5l11 6.2-4.9 1.5-2.2 4.8z"/><path d="M12.6 12.2l4.2 4.8"/>',
    text: '<path d="M6 6.5h12"/><path d="M12 6.5v12"/><path d="M9.5 18.5h5"/>',
    abstand: '<rect x="4.5" y="3.5" width="15" height="5" rx="1.2"/><rect x="4.5" y="15.5" width="15" height="5" rx="1.2"/><path d="M12 10v4"/><path d="M10.2 11.6L12 10l1.8 1.6"/><path d="M10.2 12.4L12 14l1.8-1.6"/>',
    textfeld: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M8.5 9.5h7"/><path d="M12 9.5v6"/>',
    bild: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17.5l5-4.5 3.5 3 2.5-2 5 4"/>',
    seite: '<path d="M6.5 3.5h7l4 4v13h-11z"/><path d="M13.5 3.5v4h4"/><path d="M12 11.5v6"/><path d="M9 14.5h6"/>',
    uebertragen: '<rect x="4" y="4.5" width="12" height="5" rx="1.2"/><path d="M16 7h3v5h-7v2.5"/><rect x="10.5" y="14.5" width="3" height="5.5" rx="1"/>',
    hand: '<path d="M8 13V6.5a1.4 1.4 0 0 1 2.8 0V11"/><path d="M10.8 10.5V5a1.4 1.4 0 0 1 2.8 0v5.5"/><path d="M13.6 10.5V6.5a1.4 1.4 0 0 1 2.8 0v7.5a6 6 0 0 1-6 6h-.6a5 5 0 0 1-4.1-2.2L4.3 14.4a1.4 1.4 0 0 1 2.2-1.7L8 14.3"/>',
    lupe: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/><path d="M8 10.5h5"/><path d="M10.5 8v5"/>'
  };
  function symbol(name) {
    if (!SYM[name]) return ui.sym(name);
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('class', 'lw-sym lw-wl-sym24'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = SYM[name];
    return s;
  }

  /* ---------- Hilfen ---------- */
  function inEditor() { return LW.zustand.ansicht === 'editor' && !!LW.zustand.doc; }
  function tippt(e) {
    var t = e && e.target && e.target.nodeType === 1 ? e.target : document.activeElement;
    if (!t || !t.closest) return false;
    if (t.isContentEditable || t.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"]')) return true;
    return !!document.querySelector('.lw-dialog');
  }
  function bearbeitbar() { return !LW.gesperrt(); }
  function merkeGruppe(gruppe, wert) {
    gruppenWahl[gruppe] = wert;
    if (LW.ablage && LW.ablage.merke) LW.ablage.merke('werkzeug-gruppe-' + gruppe, wert);
  }
  function ladeGruppen() {
    if (!LW.ablage || !LW.ablage.gemerkt) return;
    var gt = LW.ablage.gemerkt('werkzeug-gruppe-text', 'text');
    if (['text', 'textrahmen', 'abstand'].indexOf(gt) >= 0) gruppenWahl.text = gt;
    var gf = LW.ablage.gemerkt('werkzeug-gruppe-form', 'rechteck');
    if (FORM_OPTIONEN.some(function (f) { return f.form === gf; })) { gruppenWahl.form = gf; aktiveFormId = gf; }
    var ga = LW.ablage.gemerkt('werkzeug-gruppe-ansicht', 'lupe');
    if (['lupe', 'hand'].indexOf(ga) >= 0) gruppenWahl.ansicht = ga;
  }

  /* ---------- Arten ---------- */
  function setze(neu, vorlaeufig) {
    if (MODI.indexOf(neu) < 0) return false;
    if (!vorlaeufig) {
      vorher = null;
      if (['text', 'textrahmen', 'abstand'].indexOf(neu) >= 0) merkeGruppe('text', neu);
      else if (['lupe', 'hand'].indexOf(neu) >= 0) merkeGruppe('ansicht', neu);
    }
    if (neu === modus) { zeichne(); return true; }
    modus = neu;
    document.body.setAttribute('data-lw-werkzeug', modus);
    if (modus === 'abstand') zeigeRuhe(); else versteckeGriff();
    zeichne();
    LW.melde('werkzeug', { art: modus, form: aktiveFormId });
    return true;
  }
  function waehleArt(neu) {
    if (!inEditor()) return false;
    if ((neu === 'textrahmen' || neu === 'form' || neu === 'abstand') && !bearbeitbar()) {
      ui.toast(typeof LW.gesperrt() === 'string' ? LW.gesperrt() : 'Das geht gerade nicht.', 'hinweis');
      return false;
    }
    setze(neu);
    if (neu === 'text') {
      var a = E.auswahl();
      if (!a.rahmenId) { var r = document.querySelector('#lw-seiten .lw-rahmen[contenteditable="true"]') || document.querySelector('#lw-seiten [data-lp-edit]'); if (r) r.focus({ preventScroll: true }); }
    } else if (neu === 'auswahl') {
      var b = E.auswahl();
      if (b.rahmenId && LW.befehle['objekt.waehlen'] && LW.befehlAktiv('objekt.waehlen') === true) {
        var f = LW.objekte && LW.objekte.finde ? LW.objekte.finde(b.rahmenId) : null;
        if (f && LW.objekte.beweglich && LW.objekte.beweglich(f.rahmen)) LW.fuehreAus('objekt.waehlen');
      }
    }
    return true;
  }
  function befehl(id, arg) { return LW.fuehreAus(id, arg); }

  var FORM_OPTIONEN = [
    { id: 'form:rechteck', form: 'rechteck', name: 'Rechteck' },
    { id: 'form:rund-rechteck', form: 'rund-rechteck', name: 'Abgerundetes Rechteck' },
    { id: 'form:dreieck', form: 'dreieck', name: 'Dreieck' },
    { id: 'form:ellipse', form: 'ellipse', name: 'Ellipse' },
    { id: 'form:linie', form: 'linie', name: 'Linie' },
    { id: 'form:pfeil-linie', form: 'pfeil-linie', name: 'Linie mit Pfeil' }
  ];
  var TEXT_OPTIONEN = [
    { id: 'text', name: 'Text bearbeiten', taste: 'T', sym: 'text', bearbeiten: false },
    { id: 'textrahmen', name: 'Textrahmen zeichnen', taste: null, sym: 'textfeld', bearbeiten: true, zusatz: 'Auf der Seite aufziehen oder klicken' },
    { id: 'abstand', name: 'Lücke', taste: 'U', sym: 'abstand', bearbeiten: true, zusatz: 'Abstand zum nächsten Block: ziehen oder Pfeiltasten, Umschalt in 5 mm' }
  ];
  var ANSICHT_OPTIONEN = [
    { id: 'lupe', name: 'Lupe', taste: 'Z', sym: 'lupe', zusatz: 'Klick vergrössert, Alt-Klick verkleinert' },
    { id: 'hand', name: 'Hand', taste: 'H', sym: 'hand' }
  ];

  var AKTIONEN = {
    stift: function () { return befehl('zeichnen.zeigen'); },
    bild: function () { return befehl('bild.frei'); },
    seite: function (e) { return e && e.shiftKey && LW.befehle['seitenvorlage.zeigen'] ? befehl('seitenvorlage.zeigen') : befehl('seite.neu'); },
    uebertragen: function () { var r = befehl('format.uebertragen'); zeichne(); return r; }
  };

  /* O-06: Gruppen Auswahl, Text (mit Textrahmen/Lücke), Form (6 Grundformen), Stift, Bild/Seite, Format übertragen, Lupe/Hand.
     E11: Alle 11 Material-Knöpfe bleiben unten in der Werkzeugleiste. */
  var EINTRAEGE = [
    { id: 'auswahl', name: 'Auswahl', taste: 'V', art: 'modus', sym: 'auswahl' },
    { id: 'text', name: 'Text', taste: 'T', art: 'gruppe', gruppe: 'text', unter: TEXT_OPTIONEN },
    { id: 'form', name: 'Form zeichnen', taste: null, art: 'gruppe', gruppe: 'form', bearbeiten: true, unter: FORM_OPTIONEN },
    { id: 'stift', name: 'Stift', taste: null, art: 'aktion', sym: 'stift', zusatz: 'Vorführung mit Stift starten' },
    null,
    { id: 'bild', name: 'Bild einfügen', taste: null, art: 'aktion', bearbeiten: true, sym: 'bild' },
    { id: 'seite', name: 'Leere Seite einfügen', taste: null, art: 'aktion', bearbeiten: true, sym: 'seite', zusatz: 'Umschalt: Seitenvorlage wählen' },
    null,
    { id: 'uebertragen', name: 'Format übertragen', taste: null, art: 'schalter', bearbeiten: true, sym: 'uebertragen' },
    null,
    { id: 'lupe', name: 'Lupe', taste: 'Z', art: 'gruppe', gruppe: 'ansicht', unter: ANSICHT_OPTIONEN }
  ];
  /* Runde 2 (M15, Wunsch David): die Material-Arten als eigene Knöpfe mit Wort. Darüberfahren (200 ms) zeigt die 10 häufig
     genutzten zum direkten Einfügen (LW.material.schwebe), Klick öffnet das Fenster bei dieser Art (LW.material.zeige).
     Symbole wie im Band (14-band.js, Reiter «Material»). */
  var MATERIAL = [
    ['fotos', 'Fotos', 'bild'], ['illustrationen', 'Illustrationen', 'pinsel'], ['icons', 'Icons', 'stern'],
    ['piktogramme', 'Piktogramme', 'sprechblase'], ['emojis', 'Emojis', 'mat-smiley'], ['figuren', 'Figuren', 'mat-figur'],
    ['formen', 'Formen', 'formen'], ['schaubilder', 'Schaubilder', 'organigramm'], ['diagramme', 'Diagramme', 'diagramm-balken'],
    ['muster', 'Muster', 'raster'], ['farben', 'Farben', 'palette']
  ];
  function materialKnopf(m) {
    var b = document.createElement('button'), uhr = null;
    b.type = 'button'; b.className = 'lw-wl-mat lw-w'; b.setAttribute('data-material', m[0]);
    b.setAttribute('aria-label', m[1] + ' zeigen'); b.setAttribute('aria-haspopup', 'dialog'); b.tabIndex = -1;
    b.appendChild(ui.sym(m[2]));
    var w = document.createElement('span'); w.className = 'lw-wl-wort'; w.textContent = m[1]; b.appendChild(w);
    function geht() { return !!(LW.material && LW.material.schwebe) && !(ui.dialogOffen && ui.dialogOffen()); }
    b.addEventListener('click', function () {
      clearTimeout(uhr);
      if (LW.material && LW.material.schwebeZu) LW.material.schwebeZu(false);
      if (LW.material && LW.material.zeige) LW.material.zeige(m[0]); else ui.toast('Das Material ist noch nicht geladen.', 'hinweis');
    });
    b.addEventListener('mouseenter', function () {
      clearTimeout(uhr);
      if (geht() && LW.material.vorbereiten) LW.material.vorbereiten(m[0]);
      uhr = setTimeout(function () { if (b.matches(':hover') && geht()) LW.material.schwebe(b, m[0], { seite: 'rechts' }); }, 200);
    });
    b.addEventListener('mouseleave', function () { clearTimeout(uhr); if (LW.material && LW.material.schwebeWeg) LW.material.schwebeWeg(b); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' || !geht()) return;
      e.preventDefault(); e.stopPropagation(); LW.material.schwebe(b, m[0], { tastatur: true, seite: 'rechts' });
    });
    return b;
  }

  function gruppeAktivObjekt(d) {
    var wahl = gruppenWahl[d.gruppe];
    for (var i = 0; i < d.unter.length; i++) {
      var u = d.unter[i];
      if ((d.gruppe === 'form' ? u.form : u.id) === wahl) return u;
    }
    return d.unter[0];
  }
  function gruppeAn(d) {
    if (d.gruppe === 'form') return modus === 'form';
    return d.unter.some(function (u) { return u.id === modus; });
  }
  function waehleGruppeEintrag(d, u) {
    if (d.gruppe === 'form') {
      aktiveFormId = u.form;
      merkeGruppe('form', u.form);
      waehleArt('form');
    } else {
      merkeGruppe(d.gruppe, u.id);
      waehleArt(u.id);
    }
    zeichne();
  }
  function oeffneFlyoutFuer(d, tastatur) {
    var knopf = knoepfe[d.id];
    if (!knopf || !LW.werkzeug || !LW.werkzeug._zeigeFlyout) return false;
    var akt = d.gruppe === 'form' ? 'form:' + aktiveFormId : gruppenWahl[d.gruppe];
    var extra = d.gruppe === 'form' ? [{
      trenner: true
    }, {
      id: 'form-alle',
      name: 'Alle Formen …',
      sym: 'formen',
      aktion: function () {
        if (LW.material && LW.material.zeige) LW.material.zeige('formen');
        else befehl('form.einfuegen');
      }
    }] : null;
    LW.werkzeug._zeigeFlyout(knopf, d.unter, akt, function (u) { waehleGruppeEintrag(d, u); }, { tastatur: !!tastatur, extra: extra, gruppe: d.gruppe });
    return true;
  }
  function langKlick(knopf, d) {
    var uhr = null;
    knopf.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      clearTimeout(uhr);
      uhr = setTimeout(function () {
        uhr = null;
        if (oeffneFlyoutFuer(d, false)) knopf.setAttribute('data-lang', '1');
      }, LANG_MS);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) {
      knopf.addEventListener(n, function () { clearTimeout(uhr); uhr = null; });
    });
    knopf.addEventListener('click', function (e) {
      if (knopf.getAttribute('data-lang')) {
        knopf.removeAttribute('data-lang');
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
    knopf.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      clearTimeout(uhr); uhr = null;
      oeffneFlyoutFuer(d, false);
    });
    knopf.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight') return;
      e.preventDefault(); e.stopPropagation();
      oeffneFlyoutFuer(d, true);
    });
  }
  function setzeKnopfSymbol(b, symName) {
    var alt = b.querySelector('.lw-sym');
    if (alt) alt.remove();
    var ecke = b.querySelector('.lw-wl-ecke');
    var s = symbol(symName);
    if (ecke) b.insertBefore(s, ecke); else b.appendChild(s);
    b.setAttribute('data-sym', symName);
  }

  function baue() {
    var rail = document.createElement('div');
    rail.id = 'lw-werkzeugleiste';
    rail.className = 'lw-glas lw-glas--aussen';
    rail.setAttribute('role', 'toolbar'); rail.setAttribute('aria-orientation', 'vertical'); rail.setAttribute('aria-label', 'Werkzeuge');
    var kopf = document.createElement('div'); kopf.className = 'lw-wl-kopf'; rail.appendChild(kopf);
    EINTRAEGE.forEach(function (d) {
      if (!d) { var s = document.createElement('i'); s.className = 'lw-wl-strich'; s.setAttribute('aria-hidden', 'true'); kopf.appendChild(s); return; }
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'lw-wl-knopf lw-w' + (d.art === 'gruppe' ? ' lw-wl-knopf--gruppe' : '');
      b.setAttribute('data-werkzeug', d.id);
      if (d.gruppe) b.setAttribute('data-gruppe', d.gruppe);
      var tipp = d.name + (d.taste ? ' (' + d.taste + ')' : '') + (d.zusatz ? ': ' + d.zusatz : '');
      b.setAttribute('aria-label', tipp); b.setAttribute('data-tipp', tipp); b.setAttribute('data-tipp-grund', tipp); b.setAttribute('data-tipp-lage', 'rechts');
      if (d.taste) b.setAttribute('aria-keyshortcuts', d.taste);
      if (d.art === 'gruppe') { b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); }
      b.setAttribute('aria-pressed', 'false'); b.tabIndex = -1;
      b.appendChild(symbol(d.sym || (d.gruppe === 'form' ? 'formen' : d.id)));
      if (d.art === 'gruppe') {
        var ecke = document.createElement('i'); ecke.className = 'lw-wl-ecke'; ecke.setAttribute('aria-hidden', 'true');
        b.appendChild(ecke);
        langKlick(b, d);
      }
      b.addEventListener('click', function (e) {
        if (b.getAttribute('aria-disabled') === 'true') { ui.toast(b.getAttribute('data-grund') || 'Das geht gerade nicht.', 'hinweis'); return; }
        if (LW.werkzeug && LW.werkzeug.schliesseFlyout) LW.werkzeug.schliesseFlyout();
        if (d.art === 'modus') waehleArt(d.id);
        else if (d.art === 'gruppe') {
          var akt = gruppeAktivObjekt(d);
          waehleGruppeEintrag(d, akt);
        } else AKTIONEN[d.id](e);
      });
      kopf.appendChild(b); knoepfe[d.id] = b; reihenfolge.push(b);
    });
    var st = document.createElement('i'); st.className = 'lw-wl-strich lw-wl-strich--gruppe'; st.setAttribute('aria-hidden', 'true'); rail.appendChild(st);
    var gruppe = document.createElement('div'); gruppe.className = 'lw-wl-material'; gruppe.setAttribute('role', 'group'); gruppe.setAttribute('aria-label', 'Material einfügen');
    MATERIAL.forEach(function (m) { var k = materialKnopf(m); gruppe.appendChild(k); reihenfolge.push(k); });
    rail.appendChild(gruppe);
    rail.addEventListener('keydown', function (e) {
      var i = reihenfolge.indexOf(document.activeElement), n = reihenfolge.length;
      if (i < 0) return;
      var ziel = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
      if (ziel < 0) return;
      e.preventDefault(); reihenfolge.forEach(function (k) { k.tabIndex = -1; }); reihenfolge[ziel].tabIndex = 0; reihenfolge[ziel].focus();
    });
    rail.addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest('button')) e.preventDefault(); });
    rail.addEventListener('focusin', function (e) { if (reihenfolge.indexOf(e.target) >= 0) reihenfolge.forEach(function (k) { k.tabIndex = k === e.target ? 0 : -1; }); });
    return rail;
  }
  function sa(e, n, v) { if (e.getAttribute(n) !== v) e.setAttribute(n, v); }   // nur schreiben, was sich ändert (spart Stilberechnung)
  function zeichne() {
    if (!leiste) return;
    var g = LW.gesperrt();
    EINTRAEGE.forEach(function (d) {
      if (!d) return;
      var b = knoepfe[d.id];
      var an = false, grund = null, tipp = '';
      if (d.art === 'gruppe') {
        var akt = gruppeAktivObjekt(d);
        an = gruppeAn(d);
        var zielSym = d.gruppe === 'form' ? 'formen' : (akt.sym || akt.id);
        if (b.getAttribute('data-sym') !== zielSym) setzeKnopfSymbol(b, zielSym);
        tipp = (d.gruppe === 'form' ? 'Form zeichnen: ' + akt.name : akt.name + (akt.taste ? ' (' + akt.taste + ')' : '')) +
          (akt.zusatz ? ': ' + akt.zusatz : '') + ' · Gedrückt halten für Untermenü';
        sa(b, 'data-tipp-grund', tipp);
        sa(b, 'aria-label', tipp);
        if ((d.bearbeiten || akt.bearbeiten) && g) grund = typeof g === 'string' ? g : 'Das geht gerade nicht.';
      } else {
        an = d.art === 'modus' ? modus === d.id : d.art === 'schalter' ? !!(LW.pinselAktiv && LW.pinselAktiv()) : false;
        if (d.bearbeiten && g) grund = typeof g === 'string' ? g : 'Das geht gerade nicht.';
        if (!grund && d.id === 'uebertragen' && !an && LW.befehlAktiv('format.uebertragen') !== true) grund = TEXT_TEXT;
        if (!grund && d.id === 'stift' && LW.befehlAktiv && LW.befehlAktiv('zeichnen.zeigen') !== true) {
          var zg = LW.befehlAktiv('zeichnen.zeigen');
          grund = typeof zg === 'string' ? zg : 'Öffne zuerst ein Dokument.';
        }
        tipp = b.getAttribute('data-tipp-grund') || '';
      }
      sa(b, 'aria-pressed', an ? 'true' : 'false');
      if (grund) { sa(b, 'aria-disabled', 'true'); sa(b, 'data-grund', grund); } else { if (b.hasAttribute('aria-disabled')) b.removeAttribute('aria-disabled'); if (b.hasAttribute('data-grund')) b.removeAttribute('data-grund'); }
      if (tipp) sa(b, 'data-tipp', tipp + (grund ? ' · ' + grund : ''));
    });
    /* A1: «Leere Seite» oder «Leere Folie», je nach Dokumentart */
    var ks = knoepfe.seite, d0 = LW.zustand.doc, w0 = d0 && d0.art === 'praesentation' ? 'Folie' : 'Seite';
    if (ks) {
      var ts = 'Leere ' + w0 + ' einfügen' + (w0 === 'Seite' ? ': Umschalt öffnet die Seitenvorlagen' : '');
      if (ks.getAttribute('data-tipp-grund') !== ts) { ks.setAttribute('data-tipp-grund', ts); ks.setAttribute('aria-label', ts); ks.setAttribute('data-tipp', ts + (ks.getAttribute('data-grund') ? ' · ' + ks.getAttribute('data-grund') : '')); }
    }
    var aktiv = reihenfolge.some(function (k) { return k.tabIndex === 0; });
    if (!aktiv && reihenfolge.length) reihenfolge[0].tabIndex = 0;
  }

  /* ---------- Hand und Lupe auf der Arbeitsfläche (Studio: werkzeug_buehne.js) ---------- */
  function naechsteStufe(z, r) {
    var gr = E.ZOOM || { min: 0.4, max: 2 }, e = 1e-6, i;
    if (r > 0) { for (i = 0; i < STUFEN.length; i++) if (STUFEN[i] > z + e) return Math.min(gr.max, STUFEN[i]); return gr.max; }
    for (i = STUFEN.length - 1; i >= 0; i--) if (STUFEN[i] < z - e) return Math.max(gr.min, STUFEN[i]);
    return gr.min;
  }
  /* Eine Stufe weiter; die Stelle der Seite unter dem Zeiger bleibt unter dem Zeiger (Studio: scrollFuerPunkt). */
  function zoomeAuf(r, e) {
    var z1 = LW.zustand.zoom || 1, ziel = naechsteStufe(E.zoomZiel ? E.zoomZiel() : z1, r);
    if (Math.abs(ziel - z1) < 1e-6) return;
    var b = fl.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, sx = fl.scrollLeft, sy = fl.scrollTop;
    E.setzeZoom(ziel);
    var f = (LW.zustand.zoom || ziel) / z1;
    fl.scrollTo({ left: Math.max(0, (sx + px) * f - px), top: Math.max(0, (sy + py) * f - py), behavior: 'instant' });
  }
  function beiMausAb(e) {
    if (e.button !== 0) return;
    if (gehalten) mausDa = true;
    if (e.target.closest && e.target.closest('.lw-wl-griff')) return;
    if (modus === 'abstand' && !zieht && bearbeitbar() && sucheLuecke(e.clientX, e.clientY)) { e.preventDefault(); e.stopPropagation(); return; }   // ein Druck in die Lücke tut sonst nichts
    if (modus !== 'hand' && modus !== 'lupe') return;
    e.preventDefault(); e.stopPropagation();
    if (modus === 'lupe') { zoomeAuf(e.altKey ? -1 : 1, e); return; }
    var x0 = e.clientX, y0 = e.clientY, sx = fl.scrollLeft, sy = fl.scrollTop;
    fl.style.scrollBehavior = 'auto'; document.body.setAttribute('data-lw-zieht', 'hand');
    function bewege(m) { fl.scrollLeft = sx - (m.clientX - x0); fl.scrollTop = sy - (m.clientY - y0); }
    function los() {
      window.removeEventListener('mousemove', bewege, true); window.removeEventListener('mouseup', los, true);
      fl.style.scrollBehavior = ''; document.body.removeAttribute('data-lw-zieht');
    }
    window.addEventListener('mousemove', bewege, true); window.addEventListener('mouseup', los, true);
  }
  function beiKlickSperre(e) {
    var imGriff = e.target.closest && e.target.closest('.lw-wl-griff');
    if ((modus === 'hand' || modus === 'lupe') && !imGriff) { e.preventDefault(); e.stopPropagation(); }
    else if (modus === 'abstand' && !zieht && !imGriff && bearbeitbar() && sucheLuecke(e.clientX, e.clientY)) { e.preventDefault(); e.stopPropagation(); }
  }

  /* ---------- Lücke (Abstand zwischen Blöcken) ---------- */
  function findeBlock(doc, id) {
    for (var i = 0; i < doc.seiten.length; i++) {
      var rs = doc.seiten[i].rahmen || [];
      for (var j = 0; j < rs.length; j++) { var bl = rs[j].bloecke || []; for (var k = 0; k < bl.length; k++) if (bl[k].id === id) return bl[k]; }
    }
    return null;
  }
  /* Zwischenspeicher je Seite: Bei einer Änderung auf bekannten Seiten (ids) werden nur diese neu gerechnet; sonst (ids = null) alle. */
  var cssSeite = {}, cssDoc = null;
  function cssVonSeite(s) {
    var t = '';
    (s.rahmen || []).forEach(function (r) { (r.bloecke || []).forEach(function (b) {
      if (b.typ !== 'lp' && typeof b.davor === 'number' && b.davor >= 0) {
        var id = String(b.id).replace(/[^A-Za-z0-9_-]/g, '');
        t += '.lw-seite [data-block="' + id + '"]{margin-top:' + b.davor + 'pt}\n.lw-seite .lw-rahmen>:has(+ [data-block="' + id + '"]){margin-bottom:0}\n';
      }
    }); });
    return t;
  }
  function baueCss(ids) {
    var d = LW.zustand.doc, t = '';
    if (d) {
      var teil = ids && cssDoc === d;   // nur bei demselben Dokumentobjekt und bekannter Seitenliste
      if (!teil) cssSeite = {};
      cssDoc = d;
      var da = {};
      d.seiten.forEach(function (s) {
        da[s.id] = 1;
        if (!teil || cssSeite[s.id] === undefined || ids.indexOf(s.id) >= 0) cssSeite[s.id] = cssVonSeite(s);
        t += cssSeite[s.id];
      });
      Object.keys(cssSeite).forEach(function (k) { if (!da[k]) delete cssSeite[k]; });
    } else { cssSeite = {}; cssDoc = null; }
    if (t === cssText) return;
    cssText = t;
    var st = document.getElementById('lw-wl-abstand');
    if (!st) { st = document.createElement('style'); st.id = 'lw-wl-abstand'; document.head.appendChild(st); }
    st.textContent = t;
  }
  function pxJeMm() { return (LW.zustand.zoom || 1) * LW.MM; }
  function runde(mm) { var r = Math.round(mm * 100) / 100; return r === 0 ? 0 : r; }
  function mmText(mm) { var r = Math.round(mm * 10) / 10; return (r === 0 ? 0 : r).toFixed(1).replace('.', ',') + ' mm'; }
  function wertText(l, mm) { return l.istLp ? mmText(mm) : Math.round(mm * PT_JE_MM) + ' pt'; }
  function elVon(id) { return id ? fl.querySelector('.lw-seite [data-block="' + String(id).replace(/["\\]/g, '') + '"]') : null; }
  function kinderVon(r) { return Array.prototype.filter.call(r.children, function (k) { return k.hasAttribute('data-block'); }); }
  function paareVon(r) {
    var k = kinderVon(r), p = [];
    for (var i = 1; i < k.length; i++) { var q = { oben: k[i - 1], unten: k[i], rahmen: r }; if (luckeMm(q) >= -0.05) p.push(q); }   // übereinanderliegende Blöcke (Deckblatt) haben keine Lücke
    return p;
  }
  function allePaare() {
    var p = [];
    Array.prototype.forEach.call(document.querySelectorAll('#lw-seiten .lw-seite .lw-rahmen'), function (r) { if (!r.classList.contains('lw-master')) p = p.concat(paareVon(r)); });
    return p;
  }
  function paarIds(l) { return { o: l.oben.getAttribute('data-block'), u: l.unten.getAttribute('data-block') }; }
  function paarNeu(ids) {   // nach dem Neuzeichnen der Seite: dasselbe Paar an den neuen Elementen
    var o = elVon(ids.o), u = elVon(ids.u);
    return o && u && o.parentNode === u.parentNode ? { oben: o, unten: u, rahmen: o.parentNode } : null;
  }
  function istLpPaar(l) { return l.oben.getAttribute('data-typ') === 'lp' && l.unten.getAttribute('data-typ') === 'lp'; }
  function luckeMm(l) { var a = l.oben.getBoundingClientRect(), b = l.unten.getBoundingClientRect(); return (b.top - a.bottom) / pxJeMm(); }
  function versteckeGriff() { if (griff && !zieht) { griff.hidden = true; griff.tabIndex = -1; luecke = null; } }
  function sucheLuecke(x, y) {
    var t = document.elementFromPoint(x, y), r = t && t.closest ? t.closest('.lw-rahmen') : null;
    if (!r || !r.closest('.lw-seite') || r.classList.contains('lw-master')) return null;
    var kinder = kinderVon(r), best = null, bd = 1e9;
    for (var i = 1; i < kinder.length; i++) {
      var a = kinder[i - 1].getBoundingClientRect(), b = kinder[i].getBoundingClientRect();
      if (b.top < a.bottom - 0.5) continue;
      var mitte = (a.bottom + b.top) / 2, d = Math.abs(y - mitte), halb = Math.max(5, (b.top - a.bottom) / 2 + 3);
      if (d <= halb && d < bd) { bd = d; best = { oben: kinder[i - 1], unten: kinder[i], rahmen: r }; }
    }
    return best;
  }
  function platziere(l) {
    var a = l.oben.getBoundingClientRect(), b = l.unten.getBoundingClientRect(), r = l.rahmen.getBoundingClientRect();
    griff.hidden = false; griff.tabIndex = 0;
    griff.style.left = r.left + 'px'; griff.style.width = r.width + 'px';
    griff.style.top = ((a.bottom + b.top) / 2 - (griff.offsetHeight || 24) / 2) + 'px';   // Griff 24 px hoch (C11), mittig in der Lücke
    var mm = luckeMm(l); l.istLp = istLpPaar(l); if (!l.ids) l.ids = paarIds(l);
    griff.querySelector('span').textContent = wertText(l, mm);
    griff.setAttribute('aria-valuetext', wertText(l, mm));
  }
  /* Der Griff wartet für die Tastatur: bei der Lücke unter dem gewählten Block, sonst bei der ersten sichtbaren (Studio: ruheplatz). */
  function zeigeRuhe() {
    if (modus !== 'abstand' || zieht || !bearbeitbar()) return;
    var alle = allePaare(); if (!alle.length) { versteckeGriff(); return; }
    var id = E.auswahl && E.auswahl().blockIds && E.auswahl().blockIds[0], r = fl.getBoundingClientRect(), p = null;
    alle.forEach(function (x) { if (!p && id && x.oben.getAttribute('data-block') === id) p = x; });
    alle.forEach(function (x) { if (!p) { var y = x.unten.getBoundingClientRect(); if (y.bottom >= r.top && y.top <= r.bottom) p = x; } });
    luecke = p || alle[0]; platziere(luecke);
  }
  function folgeGriff() {   // nach Neuzeichnen, Zoom, Scrollen: den Griff am selben Paar halten
    if (modus !== 'abstand' || zieht) return;
    var n = luecke && luecke.ids ? paarNeu(luecke.ids) : null;
    if (n) { n.ids = luecke.ids; luecke = n; platziere(n); } else zeigeRuhe();
  }

  /* findeNach aus luecke_kern.js (Studio): der Wert für `nach`, der die gewünschte Lücke gibt; g(n) setzt n und misst die Lücke (mm). */
  function findeNach(g, ziel, start, gemessen) {
    var tol = 0.05, nahe = function (x) { return Math.abs(x - ziel) <= tol; };
    var n0 = Math.max(0, runde(start + (ziel - gemessen))), g0 = g(n0);
    if (nahe(g0)) return { nach: n0, luecke: g0 };
    var unten = g(0);
    if (unten >= ziel - tol) return { nach: 0, luecke: unten };
    var hi = Math.max(n0, ziel, 1), gh = g(hi);
    for (var i = 0; i < 4 && gh < ziel - tol; i++) { hi *= 2; gh = g(hi); }
    if (gh < ziel - tol) return { nach: n0, luecke: g(n0) };
    var lo = 0, best = { nach: hi, luecke: gh };
    for (i = 0; i < 14 && hi - lo > 0.004; i++) {
      var mid = runde((lo + hi) / 2), gm = g(mid);
      if (gm < ziel - 0.005) lo = mid; else { hi = mid; best = { nach: mid, luecke: gm }; }
    }
    return best;
  }
  function stelleEin(l, n) { l.oben.style.marginBottom = n + 'mm'; return luckeMm(l); }
  function startNach(l) {   // heutiger Wert von abstand_mm.nach des oberen Blocks (mm)
    var bl = findeBlock(LW.zustand.doc, l.oben.getAttribute('data-block')), v = bl && bl.props && bl.props.abstand_mm && bl.props.abstand_mm.nach;
    return typeof v === 'number' ? v : (parseFloat(getComputedStyle(l.oben).marginBottom) || 0) / LW.MM;
  }
  function zielZug(gemessen, mmZug, schritt) { return Math.max(0, Math.round((gemessen + mmZug) / schritt) * schritt); }
  function zielTaste(gemessen, r, schritt) {
    return r > 0 ? (Math.floor((gemessen + 0.05) / schritt) + 1) * schritt : Math.max(0, (Math.ceil((gemessen - 0.05) / schritt) - 1) * schritt);
  }

  function bauGriff() {
    griff = document.createElement('div');
    griff.className = 'lw-wl-griff'; griff.hidden = true; griff.tabIndex = -1; griff.setAttribute('role', 'separator'); griff.setAttribute('aria-orientation', 'horizontal');
    griff.setAttribute('aria-label', 'Abstand zum nächsten Block: ziehen oder Pfeiltasten, Umschalt in 5 mm');
    griff.setAttribute('aria-valuemin', '0'); griff.setAttribute('aria-valuemax', '1000');
    griff.innerHTML = '<i class="lw-wl-linie"></i><b class="lw-wl-pille"><svg class="lw-sym" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v11M5.5 5L8 2.5 10.5 5M5.5 11L8 13.5 10.5 11"/></svg><span></span></b>';
    document.body.appendChild(griff);
    griff.addEventListener('pointerdown', function (e) {
      if (!luecke || e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      if (!bearbeitbar()) { ui.toast(LW.gesperrt(), 'hinweis'); return; }
      var l = luecke, lp = istLpPaar(l), px = pxJeMm(), g0 = luckeMm(l); l.istLp = lp;
      zieht = { l: l, ids: paarIds(l), y0: e.clientY, shift: e.shiftKey, px: px, gemessen: g0, luecke: g0, bewegt: false, wert: null,
                start: lp ? startNach(l) : Math.max(0, g0 * PT_JE_MM), altOben: l.oben.style.marginBottom, altUnten: l.unten.style.marginTop };
      try { griff.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
      griff.setAttribute('data-zieht', 'ja'); document.body.setAttribute('data-lw-zieht', 'abstand');
      window.addEventListener('keydown', beiZugTaste, true);
    });
    griff.addEventListener('pointermove', function (e) {
      if (!zieht) return;
      var z = zieht, l = z.l, dmm = (e.clientY - z.y0) / z.px;
      z.shift = e.shiftKey;
      if (!z.bewegt && Math.abs(e.clientY - z.y0) < 2) return;
      z.bewegt = true;
      if (z.l.istLp) {
        var ziel = zielZug(z.gemessen, dmm, z.shift ? 5 : 1);
        var r = findeNach(function (n) { return stelleEin(l, n); }, ziel, z.start, z.gemessen);
        stelleEin(l, r.nach); z.wert = r.nach; z.luecke = r.luecke;
      } else {
        var w = Math.max(0, Math.round(z.start + dmm * PT_JE_MM));
        l.unten.style.marginTop = w + 'pt'; l.oben.style.marginBottom = '0'; z.wert = w; z.luecke = luckeMm(l);
      }
      platziere(l);
    });
    function ende(e) {
      if (!zieht) return;
      var z = zieht; zieht = null;
      window.removeEventListener('keydown', beiZugTaste, true);
      griff.removeAttribute('data-zieht'); document.body.removeAttribute('data-lw-zieht');
      try { griff.releasePointerCapture(e.pointerId); } catch (x) { /* egal */ }
      z.l.unten.style.marginTop = z.altUnten; z.l.oben.style.marginBottom = z.altOben;
      var geaendert = z.bewegt && z.wert !== null && e.type !== 'pointercancel' && e.type !== 'abbruch' && Math.abs(z.luecke - z.gemessen) > 0.05
        && (!z.l.istLp || Math.abs(z.wert - z.start) > 0.004);
      if (geaendert) { setzeLuecke(z.ids, z.wert, z.l.istLp); }
      luecke = paarNeu(z.ids) || null;
      if (luecke) { luecke.ids = z.ids; platziere(luecke); } else zeigeRuhe();
    }
    griff.addEventListener('pointerup', ende); griff.addEventListener('pointercancel', ende);
    griff.abbrechen = function () { ende({ type: 'abbruch', pointerId: 0 }); };
    griff.addEventListener('keydown', beiGriffTaste);
  }
  function beiZugTaste(e) {   // Esc bricht das Ziehen ab, das Werkzeug bleibt (Studio)
    if (!zieht) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); griff.abbrechen(); }
    else if (e.key === 'Shift') zieht.shift = true;
  }
  /* Tasten auf dem Griff: ↑ ↓ ändern die Lücke (ein Schritt je Druck), ← → gehen zur vorigen/nächsten Lücke. */
  function beiGriffTaste(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); griff.blur(); try { fl.focus({ preventScroll: true }); } catch (x) { /* egal */ } return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) < 0) return;
    e.preventDefault(); e.stopPropagation();
    if (zieht || modus !== 'abstand' || !luecke || !bearbeitbar()) return;
    var l = luecke, ids = l.ids || paarIds(l);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      var alle = allePaare(), i = -1;
      alle.forEach(function (p, j) { if (p.oben.getAttribute('data-block') === ids.o && p.unten.getAttribute('data-block') === ids.u) i = j; });
      var n = alle[i + (e.key === 'ArrowRight' ? 1 : -1)];
      if (n) { n.ids = paarIds(n); luecke = n; platziere(n); try { n.unten.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (x) { /* egal */ } platziere(n); }
      return;
    }
    var richtung = e.key === 'ArrowDown' ? 1 : -1, schritt = e.shiftKey ? 5 : 1, g0 = luckeMm(l);
    l.istLp = istLpPaar(l);
    var ziel = zielTaste(g0, richtung, schritt);
    if (l.istLp) {
      var start = startNach(l), altStil = l.oben.style.marginBottom;
      var r = findeNach(function (nn) { return stelleEin(l, nn); }, ziel, start, g0);
      l.oben.style.marginBottom = altStil;
      if (Math.abs(r.nach - start) <= 0.004 || Math.abs(r.luecke - g0) <= 0.05) return;
      setzeLuecke(ids, r.nach, true);
    } else {
      var pt = Math.max(0, Math.round(ziel * PT_JE_MM));
      if (Math.abs(ziel - g0) <= 0.05) return;
      setzeLuecke(ids, pt, false);
    }
    window.requestAnimationFrame(function () { folgeGriff(); if (griff && !griff.hidden) griff.focus({ preventScroll: true }); });
  }
  /* Eine Änderung = ein Schritt für Rückgängig. lp: nach des oberen Blocks (mm); sonst davor des unteren Blocks (pt). */
  function setzeLuecke(ids, wert, istLp) {
    E.syncAusDom();
    var ok = LW.aendern('Abstand zwischen Blöcken', function (doc) {
      var b = findeBlock(doc, istLp ? ids.o : ids.u); if (!b) return;
      if (istLp) { b.props = b.props || {}; b.props.abstand_mm = b.props.abstand_mm || {}; b.props.abstand_mm.nach = runde(wert); }
      else b.davor = wert;
    });
    baueCss();
    return ok;
  }
  /* Kurzform für Aufrufe von aussen: id = Block, dessen Abstand geändert wird (lp: oberer Block, nach in mm; sonst unterer Block, davor in pt). */
  function setzeAbstand(id, wert, istLp) {
    return istLp ? setzeLuecke({ o: id }, wert, true) : setzeLuecke({ u: id }, wert, false);
  }
  function beiMausBewegt(e) {
    if (modus !== 'abstand' || zieht) return;
    if (e.target.closest && e.target.closest('.lw-wl-griff')) return;
    var l = bearbeitbar() ? sucheLuecke(e.clientX, e.clientY) : null;
    if (!l) { if (!luecke) zeigeRuhe(); return; }
    l.ids = paarIds(l); luecke = l; platziere(l);
  }

  /* ---------- Tasten (Studio: werkzeuge_kern.js tasteAb, werkzeugleiste.js fokusOk) ---------- */
  var BEDIENBAR = 'button, input, select, textarea, summary, a[href], [contenteditable], [tabindex], [role="button"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"]';
  /* Die Tasten gehören uns auf: Körper, Leiste, Arbeitsfläche, Seite/Rahmen. Jedes andere Bedienelement behält Leertaste und Buchstaben. */
  function fokusOk() {
    var a = document.activeElement;
    if (!a || a === document.body || a === document.documentElement || (leiste && leiste.contains(a))) return true;
    if (!a.closest || !a.closest('#lw-arbeitsflaeche')) return false;
    if (a.id === 'lw-arbeitsflaeche' || a.matches('.lw-rahmen, [data-lp-edit]')) return true;   // Schreibstellen: tippt() urteilt über die Schreibmarke
    return !a.matches(BEDIENBAR);
  }
  var ART_VON_TASTE = { v: 'auswahl', t: 'text', u: 'abstand', h: 'hand', z: 'lupe' };
  var escFrei = null, escPinsel = false;
  function beiTaste(e) {
    if (e.key === 'Alt') document.body.setAttribute('data-lw-alt', 'an');
    if (e.defaultPrevented || e.isComposing) return;
    if (e.key === 'Escape') { escFrei = inEditor() && !tippt(e) && fokusOk() ? e : null; escPinsel = !!(LW.pinselAktiv && LW.pinselAktiv()); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!inEditor() || tippt(e) || !fokusOk()) return;
    if (e.key === ' ') {
      if (leiste && leiste.contains(document.activeElement)) return;   // Leertaste drückt den Knopf der Leiste
      e.preventDefault();
      if (e.repeat || gehalten || modus === 'hand') return;
      gehalten = true; seit = e.timeStamp; rueck = e.shiftKey; mausDa = false;
      vorher = modus; setze('hand', true);
      return;
    }
    if (e.shiftKey) return;                       // ⇧T ist nicht «Text»
    var art = ART_VON_TASTE[e.key.length === 1 ? e.key.toLowerCase() : ''];
    if (!art) return;
    if (art === 'abstand' && !bearbeitbar()) return;   // gesperrt: U bleibt eine gewöhnliche Taste
    e.preventDefault();
    if (e.repeat || gehalten || art === modus) return;
    waehleArt(art);
  }
  function beiTasteLos(e) {
    if (e.key === 'Alt') document.body.removeAttribute('data-lw-alt');
    if (e.key === ' ' && gehalten) { e.preventDefault(); laesseLos(!mausDa && e.timeStamp - seit >= 0 && e.timeStamp - seit <= TIPP_MS ? (rueck ? -1 : 1) : 0); }
  }
  function laesseLos(blaettern) {   // die Leertaste ist los: die Art davor kommt zurück; ein kurzes Tippen blättert
    gehalten = false; mausDa = false;
    var v = vorher || 'auswahl'; vorher = null; setze(v, true);
    if (blaettern && fl) fl.scrollBy({ top: blaettern * Math.round(fl.clientHeight * BLAETTER_ANTEIL), behavior: 'instant' });
  }
  /* Esc: nach den anderen Esc-Behandlern (Dialog, Format übertragen, Auswahl); hat einer es genommen, bleibt die Art. */
  function beiEscapeSpaet(e) {
    var frei = escFrei === e, pinsel = escPinsel; escFrei = null; escPinsel = false;
    if (!frei || e.defaultPrevented || pinsel) return;
    if (gehalten) laesseLos(0); else if (modus !== 'auswahl') setze('auswahl');
  }

  function flyoutOeffnen(id) {
    for (var i = 0; i < EINTRAEGE.length; i++) {
      var d = EINTRAEGE[i];
      if (d && d.art === 'gruppe' && (d.id === id || d.gruppe === id)) return oeffneFlyoutFuer(d, false);
    }
    return false;
  }
  LW.werkzeug = {
    art: function () { return modus; },
    setze: waehleArt,
    aktiveForm: function (id) {
      if (id && FORM_OPTIONEN.some(function (f) { return f.form === id; })) {
        aktiveFormId = id; merkeGruppe('form', id); zeichne();
      }
      return aktiveFormId;
    },
    flyout: flyoutOeffnen,
    schliesseFlyout: function () {},
    setzeAbstand: setzeAbstand,
    _symbol: symbol
  };

  LW.an('start', function () {
    var mitte = document.querySelector('.lw-ed-mitte'); fl = document.getElementById('lw-arbeitsflaeche');
    if (!mitte || !fl) return;
    ladeGruppen();
    leiste = baue();
    mitte.insertBefore(leiste, fl);
    bauGriff();
    document.body.setAttribute('data-lw-werkzeug', modus);
    fl.addEventListener('mousedown', beiMausAb, true);
    fl.addEventListener('click', beiKlickSperre, true);
    fl.addEventListener('mousemove', beiMausBewegt);
    fl.addEventListener('dblclick', beiKlickSperre, true);
    fl.addEventListener('scroll', function () { folgeGriff(); }, { passive: true });
    document.addEventListener('keydown', beiTaste, true);
    document.addEventListener('keyup', beiTasteLos, true);
    document.addEventListener('mousedown', function () { if (gehalten) mausDa = true; }, true);
    window.addEventListener('keydown', beiEscapeSpaet);
    window.addEventListener('resize', function () { folgeGriff(); });
    window.addEventListener('blur', function () { document.body.removeAttribute('data-lw-alt'); if (gehalten) laesseLos(0); });
    zeichne(); baueCss();
  });
  /* Das Zeichnen der Knöpfe und das Nachführen des Griffs werden gebündelt (auswahl + doc-geaendert kurz nacheinander = ein Lauf im nächsten Bild).
     Die Abstands-Regeln (baueCss) bleiben sofort, sonst stünde ein Bild lang der falsche Abstand auf der Seite. */
  var zeichneRaf = 0, griffNoetig = false;
  function zeichneGebuendelt() {
    zeichneRaf = 0; zeichne();
    if (griffNoetig) { griffNoetig = false; if (modus === 'abstand' && !zieht) folgeGriff(); }
  }
  ['doc-geladen', 'doc-geaendert', 'auswahl', 'modus', 'ansicht', 'zoom'].forEach(function (n) {
    LW.an(n, function (d) {
      if (n !== 'auswahl' && n !== 'ansicht' && n !== 'zoom') baueCss(n === 'doc-geaendert' && d && d.seitenIds && !d.kopf ? d.seitenIds : null);
      if (n === 'ansicht' && modus !== 'auswahl') setze('auswahl');
      if (!zeichneRaf) zeichneRaf = window.requestAnimationFrame(zeichneGebuendelt);
      if (modus === 'abstand' && !zieht) griffNoetig = true;
    });
  });
})();
