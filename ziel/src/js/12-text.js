/* == 12-text.js: Zeichenformat, Textmarker (W21), Formatvorlagen (W17), Format übertragen (W18), Listen (W19),
   Zwischenablage, Ausrichtung und die Werte der Formatvorlage des aktuellen Absatzes (für das Menüband). Besitzer: Paket Band == */
(function () {
  'use strict';
  var LW = window.LW, E = LW.editor, el = LW.ui.el, ui = LW.ui;
  function imText() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    return E.auswahl().rahmenId ? true : 'Setze zuerst die Schreibmarke in einen Text.';
  }
  /* M-06: Steht die Schreibmarke in einem Lernpfad-Text (59-lernpfad.js)? Dort gelten Formatvorlagen, Zeilenabstand und Listenebenen des Werkzeugs nicht.
     Wortlaut ENTWURF, von David freizugeben. */
  var LP_GRUND = 'Im Lernpfad-Dossier hat jede Seite ihre eigene Gestaltung. Formatvorlagen, Zeilenabstand und Listenebenen des Werkzeugs gelten dort nicht.';
  function imLernpfadText() { return !!(LW.lernpfad && LW.lernpfad.imText && LW.lernpfad.imText()); }
  LW.LP_GRUND = LP_GRUND;
  function mitMarkierung() {
    var g = imText(); if (g !== true) return g;
    return E.auswahl().text ? true : 'Markiere zuerst Text.';
  }

  /* ---------- Textstücke der Auswahl einzeln formatieren ---------- */
  /* Hülle eines Textstücks: Absatz oder Tabellenzelle im Rahmen; im Lernpfad jedes beschreibbare Feld (bs-t[data-lp-edit]), denn dort
     liegt Text oft nicht in einem <p> (Hinweis, Merken, Merksatz, Liste, Fuss …: M-04/M-06 Nachtrag) */
  var HUELLE = '.lw-rahmen p, .lw-rahmen td, .lw-rahmen th, [data-lp-edit]';
  LW.TEXT_HUELLE = HUELLE;
  function textKnoten(range) {
    var sc = range.startContainer, ec = range.endContainer;
    if (ec.nodeType === 3 && range.endOffset < ec.nodeValue.length) ec.splitText(range.endOffset);
    if (sc.nodeType === 3 && range.startOffset > 0) sc.splitText(range.startOffset);
    var wurzel = range.commonAncestorContainer.nodeType === 3 ? range.commonAncestorContainer.parentNode : range.commonAncestorContainer;
    var w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT, null), n, out = [];
    while ((n = w.nextNode())) {
      if (!n.nodeValue.length) continue;
      var p = n.parentNode.closest(HUELLE);
      if (!p) continue;
      var r2 = document.createRange(); r2.selectNodeContents(n);
      if (range.compareBoundaryPoints(Range.START_TO_START, r2) <= 0 && range.compareBoundaryPoints(Range.END_TO_END, r2) >= 0) out.push(n);
    }
    return out;
  }
  function loeseAus(k, vorfahr) {
    var cur = k;
    for (;;) {
      var p = cur.parentNode, links = p.cloneNode(false), rechts = p.cloneNode(false), gp = p.parentNode;
      while (p.firstChild !== cur) links.appendChild(p.firstChild);
      while (cur.nextSibling) rechts.appendChild(cur.nextSibling);
      if (links.firstChild) gp.insertBefore(links, p);
      gp.insertBefore(cur, p);
      if (rechts.firstChild) gp.insertBefore(rechts, p);
      gp.removeChild(p);
      if (p === vorfahr) break;
      var h = p.cloneNode(false); gp.replaceChild(h, cur); h.appendChild(cur); cur = h;
    }
  }
  /* opt.entferne: ['MARK','B',…]; opt.huellen: [['mark', {'data-farbe':'gelb'}], ['b']] */
  function formatiere(range, opt) {
    var knoten = textKnoten(range);
    knoten.forEach(function (k) {
      (opt.entferne || []).forEach(function (tag) {
        var grenze = k.parentNode.closest(HUELLE), v;
        while ((v = k.parentNode.closest(tag.toLowerCase())) && grenze.contains(v) && v !== grenze) loeseAus(k, v);
      });
      (opt.huellen || []).forEach(function (h) {
        var e = document.createElement(h[0]);
        Object.keys(h[1] || {}).forEach(function (a) { e.setAttribute(a, h[1][a]); });
        k.parentNode.replaceChild(e, k); e.appendChild(k);
      });
    });
    if (knoten.length) {
      var r = document.createRange();
      r.setStart(knoten[0], 0); r.setEnd(knoten[knoten.length - 1], knoten[knoten.length - 1].nodeValue.length);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    }
    return knoten.length;
  }
  LW.textFormatiere = formatiere;
  LW.textKnoten = textKnoten; LW.textLoeseAus = loeseAus;   // für «Direkt formatieren» (Modul direktformat)

  /* ---------- fett, kursiv, unterstrichen ---------- */
  function zeichenBefehl(id, titel, kommando, kuerzel) {
    LW.befehl(id, {
      titel: titel, kuerzel: kuerzel, aktiv: imText,
      gedrueckt: function () { try { return E.auswahl().rahmenId ? document.queryCommandState(kommando) : false; } catch (e) { return false; } },
      ausfuehren: function () {
        var a0 = E.auswahl(), f0 = a0.blockIds[0] && LW.block(a0.blockIds[0]), v0 = f0 && f0.block.typ === 'absatz' && LW.zustand.doc.vorlagen[f0.block.vorlage];
        if (v0 && ((kommando === 'bold' && v0.fett) || (kommando === 'italic' && v0.kursiv))) {
          ui.toast('Die Formatvorlage «' + v0.name + '» ist schon ' + (kommando === 'bold' ? 'fett' : 'kursiv') + '. Wähle eine andere Formatvorlage, wenn der Text das nicht sein soll.', 'hinweis');
          return false;
        }
        if (!E.auswahl().text) { document.execCommand(kommando); LW.melde('auswahl'); return true; } // gilt fürs Weitertippen
        return E.domBefehl(titel, function () { document.execCommand(kommando); });
      }
    });
  }
  zeichenBefehl('text.fett', 'Fett', 'bold', '⌘B');
  zeichenBefehl('text.kursiv', 'Kursiv', 'italic', '⌘I');
  zeichenBefehl('text.unterstrichen', 'Unterstrichen', 'underline', '⌘U');

  /* ---------- W21 Textmarker ---------- */
  var markerFarbe = 'gelb';
  LW.MARKERNAMEN = { gelb: 'Gelb', gruen: 'Grün', blau: 'Blau', rosa: 'Rosa', orange: 'Orange' };
  LW.befehl('text.marker', {
    titel: 'Textmarker', funktion: 'W21', aktiv: mitMarkierung,
    ausfuehren: function (farbe) {
      if (farbe && farbe !== 'keine' && LW.MARKERFARBEN.indexOf(farbe) < 0) farbe = null;
      farbe = farbe || markerFarbe;
      if (farbe !== 'keine') markerFarbe = farbe;
      return E.domBefehl(farbe === 'keine' ? 'Textmarker entfernen' : 'Textmarker', function (a) {
        formatiere(a.range, { entferne: ['MARK'], huellen: farbe === 'keine' ? [] : [['mark', { 'data-farbe': farbe }]] });
      });
    }
  });
  LW.befehl('text.marker-weg', { titel: 'Textmarker entfernen', aktiv: mitMarkierung, ausfuehren: function () { return LW.fuehreAus('text.marker', 'keine'); } });
  LW.markerFarbe = function () { return markerFarbe; };
  LW.funktionEcht('W21', 'text.marker');

  /* ---------- Blöcke der Auswahl im Modell ändern ---------- */
  function aendereBloecke(titel, fn) {
    E.syncAusDom();
    var a = E.auswahl();
    if (!a.blockIds.length) { ui.toast('Setze zuerst die Schreibmarke in einen Text.', 'hinweis'); return false; }
    if (imLernpfadText() && !a.blockIds.some(function (id) { var f = LW.block(id); return f && f.block.typ === 'absatz'; })) {   // M-06: kein Werkzeug-Absatz gewählt: Grund nennen, nichts ändern
      ui.toast(LP_GRUND, 'hinweis'); return false;
    }
    return LW.aendern(titel, function () {
      a.blockIds.forEach(function (id) { var f = LW.block(id); if (f && f.block.typ === 'absatz') fn(f.block, f); });
    }, { seiten: [a.seitenId] });
  }
  LW.aendereBloecke = aendereBloecke;

  /* ---------- W19 Listen ---------- */
  function listenBefehl(id, titel, art) {
    LW.befehl(id, {
      titel: titel, funktion: art === 'punkt' ? 'W19' : null, aktiv: imText,
      gedrueckt: function () { var a = E.auswahl(), f = a.blockIds[0] && LW.block(a.blockIds[0]); return !!(f && f.block.liste && f.block.liste.art === art); },
      ausfuehren: function () {
        var la = art === 'punkt' ? 'aufzaehlung' : 'nummerierung';   // M-06: im Lernpfad-Text das Absatzformat der Studio-Absätze
        var lp = LW.lernpfad && LW.lernpfad.absatzAendern ? LW.lernpfad.absatzAendern(titel, function (fm, alle) {
          if (alle.every(function (x) { return x.liste && x.liste.art === la; })) delete fm.liste; else fm.liste = { art: la, ebene: (fm.liste && fm.liste.ebene) || 1 };
        }) : null;
        if (lp !== null) return lp;
        var a = E.auswahl(), erster = a.blockIds[0] && LW.block(a.blockIds[0]);
        var aus = !!(erster && erster.block.liste && erster.block.liste.art === art);
        return aendereBloecke(aus ? 'Liste entfernen' : titel, function (b) {
          if (aus) b.liste = null;
          else { var l = b.liste || { ebene: 0 }; if (l.def && l.art !== art) { delete l.def; delete l.neu; } l.art = art; b.liste = l; }   // Runde 7, M2-B: andere Listenart verlässt die Definition
        });
      }
    });
  }
  listenBefehl('liste.punkt', 'Aufzählung', 'punkt');
  listenBefehl('liste.nummer', 'Nummerierung', 'nummer');
  function ebene(id, titel, d) {
    LW.befehl(id, { titel: titel, kuerzel: d > 0 ? 'Tab' : '⇧Tab', aktiv: function () {
      var g = imText(); if (g !== true) return g;
      if (imLernpfadText()) return LP_GRUND;   // M-06
      var a = E.auswahl(), f = a.blockIds[0] && LW.block(a.blockIds[0]);
      return f && f.block.liste ? true : 'Die Schreibmarke steht nicht in einer Liste.';
    }, ausfuehren: function () {
      return aendereBloecke(titel, function (b) { if (b.liste) b.liste.ebene = Math.max(0, Math.min(3, (b.liste.ebene || 0) + d)); });
    } });
  }
  ebene('liste.einruecken', 'Liste einrücken', 1);
  ebene('liste.ausruecken', 'Liste ausrücken', -1);
  LW.funktionEcht('W19', 'liste.punkt');

  /* ---------- Ausrichtung ---------- */
  /* Runde 3: Eine Formatvorlage kann eine Ausrichtung vorgeben (vorlage.ausrichtung). Die Ausrichtung am Absatz gewinnt; «links» wird darum
     nur dann ausdrücklich gemerkt, wenn die Vorlage etwas anderes vorgibt (sonst wie bisher null). */
  function vorlagenAusrichtung(b) { var d = LW.zustand.doc, v = d && b && d.vorlagen[b.vorlage]; return v && ['mitte', 'rechts', 'block'].indexOf(v.ausrichtung) >= 0 ? v.ausrichtung : null; }
  LW.blockAusrichtung = function (b) { return (b && b.ausrichtung) || vorlagenAusrichtung(b) || 'links'; };
  [['links', 'Linksbündig'], ['mitte', 'Zentriert'], ['rechts', 'Rechtsbündig']].forEach(function (x) {
    LW.befehl('text.aus-' + x[0], { titel: x[1], aktiv: imText,
      gedrueckt: function () { var a = E.auswahl(), f = a.blockIds[0] && LW.block(a.blockIds[0]); return !!f && LW.blockAusrichtung(f.block) === x[0]; },
      ausfuehren: function () {
        var lp = LW.lernpfad && LW.lernpfad.absatzAendern ? LW.lernpfad.absatzAendern(x[1], function (fm) { if (x[0] === 'links') delete fm.ausrichtung; else fm.ausrichtung = x[0]; }) : null;   // M-06
        if (lp !== null) return lp;
        return aendereBloecke(x[1], function (b) { b.ausrichtung = x[0] === 'links' ? (vorlagenAusrichtung(b) ? 'links' : null) : x[0]; }); } });
  });

  /* ---------- W17 Formatvorlagen ---------- */
  LW.vorlagenListe = function () {
    var d = LW.zustand.doc; if (!d) return [];
    return Object.keys(d.vorlagen).map(function (k) { return d.vorlagen[k]; }).filter(function (v) { return !v || v.art !== 'zeichen'; });   /* K-05c: Absatzvorlagen; die Katalog-Anzeige der Zeichenvorlagen kommt mit O-04 */
  };
  /* K-05c Zeichenvorlagen: [{ id, name, ... }] des Dokuments samt der eingebauten (Betont, Hervorgehoben), wenn das Dokument sie nicht selbst hält */
  LW.zeichenvorlagenListe = function () {
    var d = LW.zustand.doc; if (!d || !LW.zeichenvorlagen) return [];
    var z = LW.zeichenvorlagen(d);
    return Object.keys(z).map(function (k) { return z[k]; });
  };
  /* Markierten Text in <span data-zv="id"> fassen (id leer oder 'keine': Zeichenvorlage entfernen). Eine Stelle trägt höchstens eine Zeichenvorlage. Ein Schritt für Rückgängig. */
  LW.befehl('zeichenvorlage.setzen', {
    titel: 'Zeichenvorlage zuweisen', versteckt: true, aktiv: function () { return imLernpfadText() ? LP_GRUND : mitMarkierung(); },
    ausfuehren: function (id) {
      var d = LW.zustand.doc; if (!d) return false;
      if (id === 'keine' || id === '') id = null;
      if (id && !(LW.zeichenvorlagen && LW.zeichenvorlagen(d)[id])) { ui.toast('Diese Zeichenvorlage gibt es nicht.', 'fehler'); return false; }
      if (imLernpfadText()) { ui.toast(LP_GRUND, 'hinweis'); return false; }
      var g = mitMarkierung(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
      return E.domBefehl(id ? 'Zeichenvorlage «' + LW.zeichenvorlagen(d)[id].name + '»' : 'Zeichenvorlage entfernen', function (a) {
        formatiere(a.range, { entferne: ['span[data-zv]'], huellen: id ? [['span', { 'data-zv': id }]] : [] });
      });
    }
  });
  LW.befehl('vorlage.setzen', {
    titel: 'Formatvorlage zuweisen', aktiv: function () { return imLernpfadText() ? LP_GRUND : imText(); },   // M-06
    ausfuehren: function (id) {
      var d = LW.zustand.doc;
      if (!d.vorlagen[id]) { ui.toast('Diese Formatvorlage gibt es nicht.', 'fehler'); return false; }
      return aendereBloecke('Formatvorlage «' + d.vorlagen[id].name + '»', function (b) { b.vorlage = id; });
    }
  });
  /* K-05b Folgevorlage: Enter in einem Absatz (nicht in einer Liste) gibt dem neuen, leeren Absatz die «folge» der Formatvorlage (LW.folgeVorlage, 06c-kaskade.js),
     in jedem Rahmen (auch frei und auf Folien). Fehlt «folge»: gleiche Vorlage, der Editor ändert dann nichts. Der Hörer rechnet erst nach der Regel des Editors
     (10-editor.js, Überschrift im Hauptrahmen -> Standard), damit er sie nicht überholt. */
  E.taste(function (e) {
    if (e.key !== 'Enter' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || !LW.folgeVorlage) return false;
    var d = LW.zustand.doc, sel = window.getSelection(), k = sel && sel.rangeCount ? sel.getRangeAt(0).startContainer : null;
    var p = k && (k.nodeType === 3 ? k.parentNode : k).closest ? (k.nodeType === 3 ? k.parentNode : k).closest('.lw-rahmen > p') : null;
    if (!d || !p || p.hasAttribute('data-liste') || imLernpfadText()) return false;
    var von = p.getAttribute('data-vorlage'), folge = von ? LW.folgeVorlage(d, von) : null;
    if (!folge || folge === von) return false;
    setTimeout(function () { setTimeout(function () {
      var s2 = window.getSelection(), n = s2 && s2.rangeCount ? s2.getRangeAt(0).startContainer : null;
      n = n && (n.nodeType === 3 ? n.parentNode : n).closest ? (n.nodeType === 3 ? n.parentNode : n).closest('.lw-rahmen > p') : null;
      if (n && n !== p && n.textContent === '' && n.getAttribute('data-vorlage') !== folge) {
        n.setAttribute('data-vorlage', folge);
        var r = n.closest('.lw-rahmen'), sp = r && r.parentNode && r.parentNode.getAttribute('data-seite');
        if (sp) E.markiereSchmutzig(sp);
      }
    }, 0); }, 0);
    return false;
  });
  /* K-05d Abweichungen vom Absatz: «Abweichungen löschen» setzt die gewählten Absätze auf ihre Formatvorlage zurück (direkte Auszeichnung, Ausrichtung,
     Zeilenabstand, Umbruchregeln), «Neu definieren» übernimmt die Abweichungen des ersten gewählten Absatzes in seine Formatvorlage (alle Absätze mit ihr folgen).
     Beides am Modell, je ein Schritt für Rückgängig. Wortlaut der Meldung ENTWURF, von David freizugeben. */
  var KEINE_ABW = 'Der Absatz folgt schon seiner Formatvorlage.';
  function abwAktiv() {
    var g = LW.gesperrt(); if (g) return g;
    if (imLernpfadText()) return LP_GRUND;
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    var a = E.auswahl(); if (!a.blockIds.length) return 'Setze zuerst die Schreibmarke in einen Text.';
    return a.blockIds.some(function (id) { var f = LW.block(id); return f && LW.abweichung(f.block); }) ? true : KEINE_ABW;
  }
  LW.befehl('vorlage.abweichungen-loeschen', { titel: 'Abweichungen löschen', aktiv: abwAktiv,
    ausfuehren: function () {
      if (abwAktiv() !== true) { var g = abwAktiv(); ui.toast(g, 'hinweis'); return false; }
      return aendereBloecke('Abweichungen löschen', function (b) { LW.abweichungenEntfernen(b); });
    } });
  LW.befehl('vorlage.neu-definieren', { titel: 'Neu definieren', aktiv: abwAktiv,
    ausfuehren: function () {
      var g = abwAktiv(); if (g !== true) { ui.toast(g, 'hinweis'); return false; }
      var erster = true, name = '';
      E.syncAusDom();
      var a = E.auswahl(), fb = a.blockIds.map(function (id) { return LW.block(id); }).filter(function (f) { return f && LW.abweichung(f.block); })[0];
      if (fb && LW.zustand.doc.vorlagen[fb.block.vorlage]) name = LW.zustand.doc.vorlagen[fb.block.vorlage].name;
      return aendereBloecke('Formatvorlage «' + name + '» neu definieren', function (b) {
        if (!erster || !LW.abweichung(b)) return;
        erster = false; LW.neuDefinieren(LW.zustand.doc, b);
      });
    } });
  LW.aktuelleVorlage = function () {
    var a = E.auswahl(), f = a.blockIds[0] && LW.block(a.blockIds[0]);
    return f && f.block.typ === 'absatz' ? f.block.vorlage : null;
  };
  /* ---------- Formatvorlage des aktuellen Absatzes ändern (Menüband: Schriftart, Schriftgrösse, Schriftfarbe, Zeilenabstand) ----------
     Es gibt keine direkte Formatierung von markiertem Text: Diese Befehle ändern die Formatvorlage, und alle Absätze mit ihr gehen mit.
     LW.zielVorlage()            Formatvorlage des aktuellen Absatzes; steht die Schreibmarke gerade in keinem Absatz, die zuletzt benutzte
     LW.vorlageAendern(feld, wert, opt)   feld: schrift | groesse | farbe | zeilenhoehe; opt.vorlage, opt.still (ohne Meldung),
                                 opt.zusammen (gehört zum vorigen Schritt, z. B. solange man am Drehregler zieht)
     LW.SCHRIFTEN                die Schriften, die das Werkzeug kennt */
  LW.SCHRIFTEN = ['Inter', 'Century Gothic', 'TeX Gyre Adventor', 'Source Serif 4', 'Zilla Slab', 'Atkinson Hyperlegible', 'Poppins', 'Barlow Condensed', 'IBM Plex Mono'];
  /* Runde 3: Schriftdateien (Nebendateien unter schriften/, Quelle P/schriften-neu). Für den Bildschirm sorgt @font-face in 00-kopf.html
     (lädt erst, wenn ein Text die Schrift braucht); für das PDF holt der Export die Datei mit LW.holeDatei(pfad).
     kursiv / fettKursiv null: es gibt keinen eigenen Schnitt, die Schrift wird künstlich geneigt. format: 'ttf' oder 'otf' (CFF). */
  LW.SCHRIFT_DATEIEN = {
    'Century Gothic': { normal: 'schriften/centurygothic.ttf', fett: 'schriften/centurygothic_bold.ttf', kursiv: null, fettKursiv: null, format: 'ttf' },
    'TeX Gyre Adventor': { normal: 'schriften/texgyreadventor/texgyreadventor-regular.otf', fett: 'schriften/texgyreadventor/texgyreadventor-bold.otf', kursiv: 'schriften/texgyreadventor/texgyreadventor-italic.otf', fettKursiv: null, format: 'otf' },
    'Source Serif 4': { normal: 'schriften/sourceserif4/SourceSerif4-Regular.ttf', fett: 'schriften/sourceserif4/SourceSerif4-Bold.ttf', kursiv: 'schriften/sourceserif4/SourceSerif4-It.ttf', fettKursiv: null, format: 'ttf' },
    'Zilla Slab': { normal: 'schriften/zillaslab/ZillaSlab-Regular.ttf', fett: 'schriften/zillaslab/ZillaSlab-Bold.ttf', kursiv: 'schriften/zillaslab/ZillaSlab-Italic.ttf', fettKursiv: null, format: 'ttf' },
    'Atkinson Hyperlegible': { normal: 'schriften/atkinsonhyperlegible/AtkinsonHyperlegible-Regular.ttf', fett: 'schriften/atkinsonhyperlegible/AtkinsonHyperlegible-Bold.ttf', kursiv: 'schriften/atkinsonhyperlegible/AtkinsonHyperlegible-Italic.ttf', fettKursiv: null, format: 'ttf' },
    'Poppins': { normal: 'schriften/poppins/Poppins-Regular.ttf', fett: 'schriften/poppins/Poppins-Bold.ttf', kursiv: 'schriften/poppins/Poppins-Italic.ttf', fettKursiv: null, format: 'ttf' },
    'Barlow Condensed': { normal: 'schriften/barlowcondensed/BarlowCondensed-Regular.ttf', fett: 'schriften/barlowcondensed/BarlowCondensed-Bold.ttf', kursiv: null, fettKursiv: null, format: 'ttf' },
    'IBM Plex Mono': { normal: 'schriften/ibmplexmono/IBMPlexMono-Regular.ttf', fett: 'schriften/ibmplexmono/IBMPlexMono-Bold.ttf', kursiv: null, fettKursiv: null, format: 'ttf' }
  };
  /* Century Gothic wurde bis Runde 2 mit Inter gezeichnet: 01-lib-eingebettet.js meldet die eingebetteten Inter-Bytes auch unter dem Namen
     «Century Gothic» an (FontFace mit __lwEingebettet). Diese Ersatz-Anmeldung nehmen wir wieder heraus, damit die echte Schrift aus @font-face gilt. */
  function ersatzCenturyGothicWeg() {
    if (!document.fonts || !document.fonts.forEach) return;
    var weg = [];
    try { document.fonts.forEach(function (f) { if (f.__lwEingebettet && String(f.family).replace(/["']/g, '') === 'Century Gothic') weg.push(f); }); } catch (e) { return; }
    weg.forEach(function (f) { try { document.fonts.delete(f); } catch (e) { /* bleibt */ } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(ersatzCenturyGothicWeg, 0); }); else setTimeout(ersatzCenturyGothicWeg, 0);
  var zielGemerkt = null, zielDoc = null;
  function merkeZiel() {
    var d = LW.zustand.doc;
    if (!d) { zielGemerkt = null; zielDoc = null; return; }
    if (zielDoc !== d.id) { zielDoc = d.id; zielGemerkt = null; }
    var akt = null; try { akt = LW.aktuelleVorlage(); } catch (e) { akt = null; }
    if (akt && d.vorlagen[akt]) zielGemerkt = akt;
    if (zielGemerkt && !d.vorlagen[zielGemerkt]) zielGemerkt = null;
  }
  LW.zielVorlage = function () {
    var d = LW.zustand.doc; if (!d) return null;
    merkeZiel();
    return zielGemerkt;
  };
  function zielAktiv() {
    if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten') return 'Nur im Modus «Bearbeiten» möglich.';
    if (imLernpfadText()) return LW.direkt && LW.direkt.aktiv() ? true : LP_GRUND;   // M-06: Formatvorlagen gibt es im Lernpfad-Text nicht; markierter Text geht (Band: Knopf gilt dann für den Text)
    return LW.zielVorlage() ? true : 'Setze zuerst die Schreibmarke in einen Text.';
  }
  LW.vorlageAbsaetze = function (id) { var n = 0; LW.alleBloecke(function (b) { if (b.typ === 'absatz' && b.vorlage === id) n += 1; }); return n; };
  var FELDER = {
    schrift: { name: 'Schriftart', pruefe: function (w) { return LW.SCHRIFTEN.indexOf(w) >= 0 ? w : null; }, zeige: function (w) { return w; } },
    groesse: { name: 'Schriftgrösse', pruefe: function (w) { w = parseFloat(w); return isNaN(w) ? null : Math.max(6, Math.min(96, Math.round(w * 2) / 2)); }, zeige: function (w) { return String(w).replace('.', ',') + ' pt'; } },
    farbe: { name: 'Schriftfarbe', pruefe: function (w) { return typeof w === 'string' && /^#[0-9a-fA-F]{6}$/.test(w) ? w.toUpperCase() : null; }, zeige: function () { return ''; } },
    zeilenhoehe: { name: 'Zeilenabstand', pruefe: function (w) { w = parseFloat(w); return isNaN(w) ? null : Math.max(1, Math.min(2.5, Math.round(w * 100) / 100)); }, zeige: function (w) { return String(w).replace('.', ','); } }
  };
  var letzteAenderung = null, hinweisToast = null;
  LW.vorlageAendern = function (feld, wert, opt) {
    opt = opt || {};
    var F = FELDER[feld], d = LW.zustand.doc;
    if (!F || !d) return false;
    var id = opt.vorlage && d.vorlagen[opt.vorlage] ? opt.vorlage : LW.zielVorlage();
    if (!id && imLernpfadText()) { ui.toast(LP_GRUND, 'hinweis'); return false; }   // M-06
    if (!id) { ui.toast('Setze zuerst die Schreibmarke in einen Text.', 'hinweis'); return false; }
    var w = F.pruefe(wert);
    if (w == null) { ui.toast('Dieser Wert geht für «' + F.name + '» nicht.', 'hinweis'); return false; }
    var v = d.vorlagen[id];
    if ((LW.vorlageWerte ? LW.vorlageWerte(d, id)[feld] : v[feld]) === w) return true;   /* K-05a: gleich dem (geerbten) Wert = keine Änderung; geschrieben wird in die Vorlage selbst */
    var titel = F.name + ' der Formatvorlage «' + v.name + '»';
    /* Mehrere Schritte kurz nacheinander am selben Wert (Drehen, Mausrad, Pfeiltasten) sind EIN Schritt für «Rückgängig». */
    var st = LW.verlaufStand(), jetzt = Date.now();
    var anh = !!(letzteAenderung && letzteAenderung.schluessel === feld + '|' + id + '|' + d.id && (opt.zusammen || jetzt - letzteAenderung.zeit < 1500) &&
      st.rueck === letzteAenderung.rueck && st.vor === 0 && st.letzter === titel);
    var ok = LW.aendern(titel, function (doc) { doc.vorlagen[id][feld] = w; }, { seiten: [], anhaengen: anh });
    if (!ok) return false;
    zielGemerkt = id;
    letzteAenderung = { schluessel: feld + '|' + id + '|' + d.id, zeit: jetzt, rueck: LW.verlaufStand().rueck };
    if (!opt.still) {
      var n = LW.vorlageAbsaetze(id);
      if (hinweisToast && hinweisToast.parentNode) hinweisToast.remove();
      var gezeigt = F.zeige(w);
      hinweisToast = ui.toast(F.name + (gezeigt ? ' ' + gezeigt : '') + ': ändert ' + (n === 1 ? 'den einen Absatz' : 'alle ' + n + ' Absätze') + ' mit der Formatvorlage «' + v.name + '».', 'hinweis');
    }
    return true;
  };
  [['schrift', 'vorlage.schrift'], ['groesse', 'vorlage.groesse'], ['farbe', 'vorlage.farbe'], ['zeilenhoehe', 'vorlage.zeilenhoehe']].forEach(function (x) {
    LW.befehl(x[1], { titel: FELDER[x[0]].name + ' der Formatvorlage', versteckt: true, aktiv: x[0] === 'zeilenhoehe' ? function () { return imLernpfadText() ? LP_GRUND : zielAktiv(); } : zielAktiv,   // M-06
      ausfuehren: function (wert) {
        if (wert == null) { ui.toast('«' + FELDER[x[0]].name + '» stellst du im Menüband unter «Start» ein.', 'hinweis'); return false; }
        if (typeof wert === 'object') return LW.vorlageAendern(x[0], wert.wert, { zusammen: !!wert.zusammen });
        return LW.vorlageAendern(x[0], wert);
      } });
  });
  LW.an('auswahl', merkeZiel); LW.an('doc-geladen', function () { zielGemerkt = null; letzteAenderung = null; merkeZiel(); });

  /* ---------- Ausrichtung als ein Knopf mit Auswahl (Menüband) ---------- */
  LW.befehl('text.ausrichtung', { titel: 'Ausrichtung', versteckt: true, aktiv: imText,
    ausfuehren: function (art) {
      if (['links', 'mitte', 'rechts'].indexOf(art) < 0) { ui.toast('Die Ausrichtung wählst du im Menüband unter «Start».', 'hinweis'); return false; }
      return LW.fuehreAus('text.aus-' + art);
    } });
  LW.aktuelleAusrichtung = function () {
    var a = E.auswahl(), f = a.blockIds[0] && LW.block(a.blockIds[0]);
    return f && f.block.typ === 'absatz' ? LW.blockAusrichtung(f.block) : null;
  };

  /* ---------- Zwischenablage (Menüband): dieselben Wege wie im Rechtsklick-Menü ---------- */
  LW.befehl('bearbeiten.ausschneiden', { titel: 'Ausschneiden', kuerzel: '⌘X', versteckt: true, aktiv: mitMarkierung,
    ausfuehren: function () { return E.domBefehl('Ausschneiden', function () { document.execCommand('cut'); }); } });
  LW.befehl('bearbeiten.kopieren', { titel: 'Kopieren', kuerzel: '⌘C', versteckt: true,
    aktiv: function () {
      if (!LW.zustand.doc) return 'Öffne zuerst ein Dokument.';
      return E.auswahl().text ? true : 'Markiere zuerst Text.';
    },
    ausfuehren: function () { var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      if (!ok) ui.toast('Kopieren über den Knopf erlaubt der Browser hier nicht. Drück ⌘C (Windows: Ctrl+C).', 'hinweis');
      return ok; } });
  LW.befehl('bearbeiten.einfuegen', { titel: 'Einfügen', kuerzel: '⌘V', versteckt: true, aktiv: imText,
    ausfuehren: function () {
      /* Der Browser gibt einer Seite die Zwischenablage nur über das Tastenkürzel. Wo er es doch erlaubt, läuft das Einfügen über denselben Weg wie ⌘V. */
      var ok = false; try { ok = document.execCommand('paste'); } catch (e) { ok = false; }
      if (!ok) ui.toast('Einfügen über den Knopf erlaubt der Browser nicht. Drück ⌘V (Windows: Ctrl+V).', 'hinweis');
      return ok;
    } });

  function zahlFeld(label, wert, min, max, schritt, beiAenderung) {
    var i = el('input', { class: 'lw-eingabe', type: 'number', min: min, max: max, step: schritt, value: wert });
    i.addEventListener('change', function () { var z = parseFloat(i.value); if (isNaN(z)) return; beiAenderung(Math.max(min, Math.min(max, z))); });
    return el('label', { class: 'lw-feld' }, [el('span', { text: label }), i]);
  }
  /* Runde 3: Zahl, die auch leer sein darf (leer = nicht gesetzt) */
  function zahlFeldLeer(label, wert, min, max, schritt, beiAenderung, feld) {
    var i = el('input', { class: 'lw-eingabe', type: 'number', min: min, max: max, step: schritt, value: wert == null || wert === '' ? '' : String(wert), data: { feld: feld || '' } });
    i.addEventListener('change', function () {
      if (String(i.value).trim() === '') { beiAenderung(0); return; }
      var z = parseFloat(i.value); if (isNaN(z)) return;
      z = Math.max(min, Math.min(max, Math.round(z * 100) / 100)); if (String(z) !== i.value) i.value = String(z);
      beiAenderung(z);
    });
    return el('label', { class: 'lw-feld' }, [el('span', { text: label }), i]);
  }
  function auswahlFeld(optionen, wert, beiAenderung, feld) {
    var s = el('select', { class: 'lw-auswahl', data: { feld: feld || '' } }, optionen.map(function (o) {
      var op = el('option', { value: o[0], text: o[1] }); if (String(wert) === o[0]) op.selected = true; return op;
    }));
    s.addEventListener('change', function () { beiAenderung(s.value); });
    return s;
  }
  /* Farbe für Linie oder Fläche: eine Rolle des Designs ('@akzent'), ein Ton des Vorlagenpakets ('~ton') oder eine eigene Farbe ('#RRGGBB') */
  function farbWahl(doc, wert, beiAenderung, feld) {
    var opt = LW.FARBROLLEN.map(function (r) { return ['@' + r[0], r[1] + ' (aus dem Design)']; });
    var toene = LW.stil(doc, 'toene') || {};
    Object.keys(toene).forEach(function (k) { opt.push(['~' + k, 'Ton «' + k + '» der Vorlage']); });
    opt.push(['eigen', 'Eigene Farbe']);
    var eigen = typeof wert === 'string' && wert.charAt(0) === '#';
    var sel = auswahlFeld(opt, eigen ? 'eigen' : (wert || '@akzent'), function (w) { if (w === 'eigen') { farbe.hidden = false; beiAenderung(farbe.value.toUpperCase()); } else { farbe.hidden = true; beiAenderung(w); } }, feld);
    var farbe = el('input', { type: 'color', class: 'lw-eingabe', value: (LW.stilFarbe(doc, wert, '#C49A6C')).toLowerCase(), 'aria-label': 'Eigene Farbe wählen', data: { feld: (feld || '') + '-eigen' } });
    farbe.hidden = !eigen;
    farbe.addEventListener('change', function () { beiAenderung(farbe.value.toUpperCase()); });
    return el('span', { class: 'lw-vorlagen-farbwahl' }, [sel, farbe]);
  }
  LW.befehl('vorlagen.verwalten', {
    titel: 'Formatvorlagen', funktion: 'W17',
    aktiv: function () { return LW.zustand.doc ? (LW.zustand.modus === 'bearbeiten' ? true : 'Nur im Modus «Bearbeiten» möglich.') : 'Öffne zuerst ein Dokument.'; },
    ausfuehren: function () {
      E.syncAusDom();
      var gemerkt = E.merkeAuswahl();
      var gewaehlt = LW.aktuelleVorlage() || 'standard';
      var liste = el('div', { class: 'lw-vorlagen-liste', role: 'listbox', 'aria-label': 'Formatvorlagen' });
      var form = el('div', { class: 'lw-vorlagen-form' });
      function setze(feld, wert, titel) {
        /* wert undefined: Feld entfernen (Runde 3: die neuen Felder sind freiwillig, «aus» heisst «nicht gesetzt») */
        LW.aendern(titel || 'Formatvorlage ändern', function (doc) { if (wert === undefined) delete doc.vorlagen[gewaehlt][feld]; else doc.vorlagen[gewaehlt][feld] = wert; }, { seiten: [] });
        zeichneListe();
      }
      /* ---------- Runde 3: weitere Merkmale (Vertrag 1). Jede Gruppe aufklappbar; offen, wenn die Vorlage dort etwas gesetzt hat. ---------- */
      function erweitert(v) {
        var doc = LW.zustand.doc;
        function gruppe(titel, offen, kinder, id) {
          var d = el('details', { class: 'lw-vorlagen-mehr', data: { gruppe: id } }, [el('summary', { text: titel })].concat([el('div', { class: 'lw-feldgruppe' }, kinder)]));
          if (offen) d.open = true;
          return d;
        }
        /* Ausrichtung und Zeichen */
        var aus = auswahlFeld([['', 'Linksbündig (Vorgabe)'], ['mitte', 'Zentriert'], ['rechts', 'Rechtsbündig'], ['block', 'Blocksatz']], v.ausrichtung || '', function (w) { setze('ausrichtung', w || undefined, 'Ausrichtung der Formatvorlage'); }, 'ausrichtung');
        var versal = auswahlFeld([['', 'Normal'], ['gross', 'Grossbuchstaben'], ['kapitaelchen', 'Kapitälchen']], v.versal || '', function (w) { setze('versal', w || undefined, 'Schreibweise der Formatvorlage'); }, 'versal');
        var unter = el('input', { type: 'checkbox', data: { feld: 'unterstrichen' } }); unter.checked = v.unterstrichen === true;
        unter.addEventListener('change', function () { setze('unterstrichen', unter.checked ? true : undefined, 'Unterstreichung der Formatvorlage'); });
        var zeichenKinder = [
          el('label', { class: 'lw-feld' }, [el('span', { text: 'Ausrichtung' }), aus]),
          el('label', { class: 'lw-feld' }, [el('span', { text: 'Schreibweise' }), versal]),
          zahlFeldLeer('Zeichenabstand (pt, auch weniger als 0)', v.laufweite, -5, 20, 0.1, function (z) { setze('laufweite', z || undefined, 'Zeichenabstand der Formatvorlage'); }, 'laufweite'),
          el('label', { class: 'lw-feld lw-feld--zeile' }, [unter, el('span', { text: 'Unterstrichen' })])];
        /* Runde 7, NK-02: Satzqualität (ENTWURF): ausgewogene Zeilen und Silbentrennung für diese Vorlage */
        var satz = el('input', { type: 'checkbox', data: { feld: 'satzqualitaet' } }); satz.checked = v.satzqualitaet === true;
        satz.addEventListener('change', function () { setze('satzqualitaet', satz.checked ? true : undefined, 'Satzqualität der Formatvorlage'); });
        zeichenKinder.push(el('label', { class: 'lw-feld lw-feld--zeile' }, [satz, el('span', { text: 'Satzqualität: ausgewogene Zeilen und Silbentrennung' })]));
        if (+v.ebene >= 1) {
          zeichenKinder.push(el('label', { class: 'lw-feld' }, [el('span', { text: 'Nummerierung der Überschrift' }),
            auswahlFeld([['', 'Keine'], ['1', '1, 2, 3 (Stufe 1)'], ['1.1', '1.1, 1.2 (Stufe 2)'], ['1.1.1', '1.1.1 (Stufe 3)']], v.nummer || '', function (w) { setze('nummer', w || undefined, 'Nummerierung der Formatvorlage'); }, 'nummer')]));
        }
        form.appendChild(gruppe('Ausrichtung und Schreibweise', !!(v.ausrichtung || v.versal || v.laufweite || v.unterstrichen || v.nummer || v.satzqualitaet), zeichenKinder, 'zeichen'));
        /* Einzüge */
        form.appendChild(gruppe('Einzüge', !!(v.einzugLinks || v.einzugRechts || v.einzugErste), [
          zahlFeldLeer('Einzug links (mm)', v.einzugLinks, 0, 100, 0.5, function (z) { setze('einzugLinks', z || undefined, 'Einzug der Formatvorlage'); }, 'einzugLinks'),
          zahlFeldLeer('Einzug rechts (mm)', v.einzugRechts, 0, 180, 0.5, function (z) { setze('einzugRechts', z || undefined, 'Einzug der Formatvorlage'); }, 'einzugRechts'),
          zahlFeldLeer('Erste Zeile (mm; weniger als 0 = hängend)', v.einzugErste, -50, 50, 0.5, function (z) { setze('einzugErste', z || undefined, 'Einzug der Formatvorlage'); }, 'einzugErste')
        ], 'einzug'));
        /* Linien und Fläche */
        var linien = [['linieUnten', 'Linie unten'], ['linieOben', 'Linie oben'], ['linieLinks', 'Linie links']].map(function (x) {
          var l = v[x[0]] && typeof v[x[0]] === 'object' ? v[x[0]] : null;
          var an = el('input', { type: 'checkbox', data: { feld: x[0] } }); an.checked = !!l;
          var cur = l || { breite: 1, farbe: '@akzent', abstand: 2, stil: 'voll' };
          function neu(teil, w) { var o = JSON.parse(JSON.stringify(cur)); o[teil] = w; setze(x[0], o, x[1] + ' der Formatvorlage'); }
          an.addEventListener('change', function () { setze(x[0], an.checked ? JSON.parse(JSON.stringify(cur)) : undefined, x[1] + ' der Formatvorlage'); zeichneForm(); });
          var kinder = [el('label', { class: 'lw-feld lw-feld--zeile' }, [an, el('span', { text: x[1] })])];
          if (l) kinder.push(
            zahlFeldLeer('Stärke (pt)', l.breite, 0.25, 12, 0.25, function (z) { neu('breite', z || 0.25); }, x[0] + '-breite'),
            el('label', { class: 'lw-feld' }, [el('span', { text: 'Farbe' }), farbWahl(doc, l.farbe, function (w) { neu('farbe', w); }, x[0] + '-farbe')]),
            zahlFeldLeer('Abstand zum Text (pt)', l.abstand, 0, 30, 0.5, function (z) { neu('abstand', z || 0); }, x[0] + '-abstand'),
            el('label', { class: 'lw-feld' }, [el('span', { text: 'Art' }), auswahlFeld([['voll', 'Durchgezogen'], ['gestrichelt', 'Gestrichelt']], l.stil === 'gestrichelt' ? 'gestrichelt' : 'voll', function (w) { neu('stil', w); }, x[0] + '-stil')]));
          return el('div', { class: 'lw-vorlagen-linie' }, kinder);
        });
        var flAn = el('input', { type: 'checkbox', data: { feld: 'flaeche' } }); flAn.checked = !!v.flaeche;
        flAn.addEventListener('change', function () { setze('flaeche', flAn.checked ? '@flaeche' : undefined, 'Fläche der Formatvorlage'); zeichneForm(); });
        var flKinder = [el('label', { class: 'lw-feld lw-feld--zeile' }, [flAn, el('span', { text: 'Fläche hinter dem Absatz' })])];
        if (v.flaeche) flKinder.push(el('label', { class: 'lw-feld' }, [el('span', { text: 'Farbe der Fläche' }), farbWahl(doc, v.flaeche, function (w) { setze('flaeche', w, 'Fläche der Formatvorlage'); }, 'flaeche-farbe')]));
        if (v.flaeche || v.linieUnten || v.linieOben || v.linieLinks) flKinder.push(zahlFeldLeer('Innenabstand (pt)', v.innen, 0, 30, 0.5, function (z) { setze('innen', z || undefined, 'Innenabstand der Formatvorlage'); }, 'innen'));
        form.appendChild(gruppe('Linien und Fläche', !!(v.flaeche || v.linieUnten || v.linieOben || v.linieLinks), linien.concat([el('div', { class: 'lw-vorlagen-linie' }, flKinder)]), 'linien'));
        /* K-10d: Grundlinienraster (näherungsweise, 06-modell.js). Das Feld anGrundlinie ist freiwillig; der Abstand gehört zum Dokument (doc.grundlinie). */
        if (v.art !== 'zeichen') {
          var wirk = (LW.vorlageWerte && LW.vorlageWerte(doc, gewaehlt)) || v, glAn = el('input', { type: 'checkbox', data: { feld: 'anGrundlinie' } }); glAn.checked = wirk.anGrundlinie === true;
          glAn.addEventListener('change', function () {
            var basis = v.basis && LW.vorlageWerte ? LW.vorlageWerte(doc, v.basis) : null;   // erbt die Basis «an», muss «aus» ausdrücklich gesetzt werden
            setze('anGrundlinie', glAn.checked ? true : (basis && basis.anGrundlinie === true ? false : undefined), 'Grundlinienraster der Formatvorlage'); zeichneForm();
          });
          var glKinder = [el('label', { class: 'lw-feld lw-feld--zeile' }, [glAn, el('span', { text: 'An Grundlinienraster ausrichten' })])];
          if (wirk.anGrundlinie === true) glKinder.push(zahlFeldLeer('Abstand der Grundlinien (pt, im ganzen Dokument)', LW.grundlinieAbstand ? LW.grundlinieAbstand(doc) : 12, 4, 48, 0.5, function (z) {
            if (z && LW.hilfslinien && LW.hilfslinien.setzeGrundAbstand) LW.hilfslinien.setzeGrundAbstand(z);
          }, 'grundlinieAbstand'));
          glKinder.push(el('p', { class: 'lw-leise', text: 'Näherung: Zeilenhöhe und Abstände dieser Vorlage werden auf den Rasterabstand gerundet. Das Raster zeigst du im Reiter Ansicht.' }));
          form.appendChild(gruppe('Grundlinienraster', wirk.anGrundlinie === true, glKinder, 'grundlinie'));
        }
      }
      /* aufgelöste Werte einer Vorlage (Basis-Kette, 06c-kaskade.js), sonst die Vorlage selbst */
      function vw(v) { return (v && LW.vorlageWerte && LW.vorlageWerte(LW.zustand.doc, v.id || gewaehlt)) || v; }
      function zeichneListe() {
        liste.textContent = '';
        LW.vorlagenListe().forEach(function (v) {
          var b = el('button', { type: 'button', class: 'lw-vorlagen-eintrag', role: 'option', 'aria-selected': v.id === gewaehlt ? 'true' : 'false', data: { vorlage: v.id } },
            [el('span', { text: v.name, style: { fontWeight: vw(v).fett ? '700' : '400', fontStyle: vw(v).kursiv ? 'italic' : 'normal' } }), el('small', { text: vw(v).groesse + ' pt' })]);
          b.addEventListener('click', function () { gewaehlt = v.id; zeichneListe(); zeichneForm(); });
          liste.appendChild(b);
        });
      }
      function zeichneForm() {
        var v0 = LW.zustand.doc.vorlagen[gewaehlt];
        form.textContent = '';
        if (!v0) return;
        var v = vw(v0);   // Wunsch Mitarbeiter 1: Felder zeigen die aufgelösten Werte (abgeleitete Vorlage, Feld basis); Ändern setzt den eigenen Wert
        var name = el('input', { class: 'lw-eingabe', type: 'text', value: v.name, data: { feld: 'name' } });
        name.addEventListener('change', function () { if (name.value.trim()) setze('name', name.value.trim(), 'Formatvorlage umbenennen'); });
        var fett = el('input', { type: 'checkbox', data: { feld: 'fett' } }); fett.checked = !!v.fett;
        fett.addEventListener('change', function () { setze('fett', fett.checked); });
        var kursiv = el('input', { type: 'checkbox', data: { feld: 'kursiv' } }); kursiv.checked = !!v.kursiv;
        kursiv.addEventListener('change', function () { setze('kursiv', kursiv.checked); });
        var farbe = el('input', { type: 'color', class: 'lw-eingabe', value: /^#[0-9a-fA-F]{6}$/.test(v.farbe) ? v.farbe : '#2C100E', data: { feld: 'farbe' } });
        farbe.addEventListener('change', function () { setze('farbe', farbe.value); });
        var ebeneSel = el('select', { class: 'lw-auswahl', data: { feld: 'ebene' } }, [['0', 'Kein Titel'], ['1', 'Überschrift Stufe 1'], ['2', 'Überschrift Stufe 2'], ['3', 'Überschrift Stufe 3']].map(function (o) {
          var op = el('option', { value: o[0], text: o[1] }); if (String(v.ebene || 0) === o[0]) op.selected = true; return op;
        }));
        ebeneSel.addEventListener('change', function () { setze('ebene', parseInt(ebeneSel.value, 10)); });
        var gr = zahlFeld('Schriftgrösse (pt)', v.groesse, 6, 96, 0.5, function (z) { setze('groesse', z); });
        gr.querySelector('input').setAttribute('data-feld', 'groesse');
        /* Runde 3: Schriftart auch hier (bisher nur im Menüband) */
        var schriften = LW.SCHRIFTEN.slice(); if (v.schrift && schriften.indexOf(v.schrift) < 0) schriften.push(v.schrift);
        var schriftSel = auswahlFeld(schriften.map(function (n) { return [n, n]; }), v.schrift || 'Inter', function (w) { setze('schrift', w, 'Schriftart der Formatvorlage'); }, 'schrift');
        form.appendChild(el('div', { class: 'lw-feldgruppe' }, [
          el('label', { class: 'lw-feld' }, [el('span', { text: 'Name' }), name]),
          el('label', { class: 'lw-feld' }, [el('span', { text: 'Schriftart' }), schriftSel]),
          gr,
          el('label', { class: 'lw-feld lw-feld--zeile' }, [fett, el('span', { text: 'Fett' })]),
          el('label', { class: 'lw-feld lw-feld--zeile' }, [kursiv, el('span', { text: 'Kursiv' })]),
          el('label', { class: 'lw-feld' }, [el('span', { text: 'Farbe' }), farbe]),
          zahlFeld('Zeilenhöhe', v.zeilenhoehe, 1, 2.5, 0.05, function (z) { setze('zeilenhoehe', z); }),
          zahlFeld('Abstand davor (pt)', v.davor, 0, 72, 1, function (z) { setze('davor', z); }),
          zahlFeld('Abstand danach (pt)', v.danach, 0, 72, 1, function (z) { setze('danach', z); }),
          el('label', { class: 'lw-feld' }, [el('span', { text: 'Rolle im Dokument' }), ebeneSel])
        ]));
        erweitert(v);
        var zahl = 0; LW.alleBloecke(function (b) { if (b.vorlage === gewaehlt) zahl += 1; });
        form.appendChild(el('p', { class: 'lw-leise', text: 'Verwendet in ' + zahl + (zahl === 1 ? ' Absatz' : ' Absätzen') + '. Änderungen gelten sofort im ganzen Dokument.' }));
        var zeile = el('div', { class: 'lw-knopfzeile' });
        zeile.appendChild(ui.knopf('Auf Auswahl anwenden', 'ghost', function () {
          if (!E.setzeAuswahl(gemerkt)) { ui.toast('Es ist kein Text ausgewählt.', 'hinweis'); return; }
          LW.fuehreAus('vorlage.setzen', gewaehlt); gemerkt = E.merkeAuswahl(); zeichneForm();
        }));
        if (!v.fest) zeile.appendChild(ui.knopf('Formatvorlage löschen', 'ghost', function () {
          var weg = gewaehlt;
          var okV = LW.aendern('Formatvorlage löschen', function (doc) {
            LW.alleBloecke(function (b) { if (b.vorlage === weg) b.vorlage = 'standard'; });
            delete doc.vorlagen[weg];
          });
          if (okV && ui.geloescht) ui.geloescht('Formatvorlage gelöscht.');   // nur nach einem Schritt, den «Rückgängig» zurücknimmt
          gewaehlt = 'standard'; zeichneListe(); zeichneForm();
        }));
        form.appendChild(zeile);
      }
      zeichneListe(); zeichneForm();
      var neuKnopf = ui.knopf('Neue Formatvorlage', 'ghost', function () {
        var basis = LW.zustand.doc.vorlagen[gewaehlt] || LW.zustand.doc.vorlagen.standard, id = LW.neueId('v');
        LW.aendern('Neue Formatvorlage', function (doc) {
          var v = JSON.parse(JSON.stringify(basis)); v.id = id; v.name = basis.name + ' (Kopie)'; v.fest = false; doc.vorlagen[id] = v;
        }, { seiten: [] });
        gewaehlt = id; zeichneListe(); zeichneForm();
        var n = form.querySelector('[data-feld="name"]'); if (n) { n.focus(); n.select(); }
      }, 'plus');
      ui.dialog({ titel: 'Formatvorlagen', breite: 720, klasse: 'lw-dialog--vorlagen', ohneEnter: true,
        inhalt: el('div', { class: 'lw-vorlagen' }, [el('div', { class: 'lw-vorlagen-spalte' }, [liste, neuKnopf]), form]),
        knoepfe: [{ text: 'Schliessen', art: 'ghost' }] });
    }
  });
  LW.funktionEcht('W17', 'vorlagen.verwalten');

  /* ---------- W18 Format übertragen ---------- */
  var pinsel = null;
  function pinselAus() { if (pinsel) { pinsel = null; document.body.removeAttribute('data-pinsel'); LW.melde('auswahl'); } }
  LW.pinselAktiv = function () { return !!pinsel; };
  LW.befehl('format.uebertragen', {
    titel: 'Format übertragen', funktion: 'W18', aktiv: imText,
    gedrueckt: function () { return !!pinsel; },
    ausfuehren: function () {
      if (pinsel && !pinsel.dauer && Date.now() - pinsel.seit < 600) {   // Doppelklick auf den Knopf: Pinsel bleibt an
        pinsel.dauer = true;
        ui.toast('Format übertragen bleibt an: Du kannst mehrere Stellen nacheinander formatieren. Esc oder ein Klick auf den Knopf beendet es.', 'hinweis');
        LW.melde('auswahl'); return true;
      }
      if (pinsel) { pinselAus(); return true; }
      E.syncAusDom();
      var a = E.auswahl(), f = a.blockIds[0] && LW.block(a.blockIds[0]);
      if (!f || f.block.typ !== 'absatz') { ui.toast('Setze die Schreibmarke zuerst in den Text, dessen Format du übernehmen willst.', 'hinweis'); return false; }
      var k = a.range.startContainer; k = k.nodeType === 3 ? k.parentNode : k;
      var m = k.closest('mark'), fm = k.closest('span[data-fmt]');
      pinsel = {
        seit: Date.now(), dauer: false,
        vorlage: f.block.vorlage, liste: f.block.liste ? JSON.parse(JSON.stringify(f.block.liste)) : null, ausrichtung: f.block.ausrichtung || null, zeilenhoehe: f.block.zeilenhoehe || null,
        fmt: fm ? fm.getAttribute('style') : null,
        fett: !!k.closest('b'), kursiv: !!k.closest('i'), unter: !!k.closest('u'), marker: m ? m.getAttribute('data-farbe') : null
      };
      document.body.setAttribute('data-pinsel', 'an');
      ui.toast('Format aufgenommen. Markiere jetzt den Text, der es bekommen soll, oder klicke in ein Wort. Doppelklick auf den Knopf: für mehrere Stellen. Esc bricht ab.', 'hinweis');
      LW.melde('auswahl');
      return true;
    }
  });
  LW.pinselAnwenden = function () {
    if (!pinsel) return false;
    var p = pinsel, a = E.auswahl();
    if (!a.rahmenId || !a.blockIds.length) return false;
    if (!p.dauer) pinselAus();
    E.syncAusDom();
    a = E.auswahl();
    if (!a.text && a.range && a.range.collapsed) {   // nur geklickt: das Wort unter der Schreibmarke nehmen (wie in Word)
      try {
        var sl = window.getSelection(), k0 = a.range.startContainer, o0 = a.range.startOffset;
        if (k0.nodeType === 3) {
          var tx = k0.nodeValue, von = o0, bis = o0, wort = /[0-9A-Za-zÀ-ɏ]/;
          while (von > 0 && wort.test(tx.charAt(von - 1))) von -= 1;
          while (bis < tx.length && wort.test(tx.charAt(bis))) bis += 1;
          if (bis > von) { var wr = document.createRange(); wr.setStart(k0, von); wr.setEnd(k0, bis); sl.removeAllRanges(); sl.addRange(wr); a = E.auswahl(); }
        }
      } catch (err) { /* dann nur das Absatzformat */ }
    }
    // 1. Zeichenformat auf die Markierung (direkt im DOM), 2. Absatzformat im selben Schritt
    if (a.text) {
      var h = [];
      if (p.fett) h.push(['b']); if (p.kursiv) h.push(['i']); if (p.unter) h.push(['u']);
      if (p.marker) h.push(['mark', { 'data-farbe': p.marker }]);
      if (p.fmt) h.push(['span', { 'data-fmt': '1', style: p.fmt }]);   // direkte Schrift, Grösse, Farbe
      formatiere(a.range, { entferne: ['MARK', 'B', 'I', 'U', 'span[data-fmt]'], huellen: h });
    }
    Array.prototype.forEach.call(a.rahmenEl.children, function (kind) {
      if (a.blockIds.indexOf(kind.getAttribute('data-block')) < 0 || kind.tagName !== 'P') return;
      kind.setAttribute('data-vorlage', p.vorlage);
      if (p.liste) { kind.setAttribute('data-liste', p.liste.art); kind.setAttribute('data-ebene', String(p.liste.ebene || 0)); }
      else { kind.removeAttribute('data-liste'); kind.removeAttribute('data-ebene'); kind.removeAttribute('data-nr'); }
      if (p.ausrichtung) kind.setAttribute('data-aus', p.ausrichtung); else kind.removeAttribute('data-aus');
      if (p.zeilenhoehe) { kind.setAttribute('data-zh', String(p.zeilenhoehe)); kind.style.lineHeight = String(p.zeilenhoehe); } else { kind.removeAttribute('data-zh'); kind.style.lineHeight = ''; if (!kind.getAttribute('style')) kind.removeAttribute('style'); }
    });
    E.markiereSchmutzig(a.seitenId);
    E.syncAusDom('Format übertragen');
    try { window.getSelection().collapseToEnd(); } catch (err) { /* egal */ }   // sonst deckt die schwebende Leiste die nächste Stelle zu
    return true;
  };
  LW.an('start', function () {
    var b = document.getElementById('lw-seiten');
    if (!b) return;
    b.addEventListener('mouseup', function () { if (pinsel) setTimeout(LW.pinselAnwenden, 0); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pinsel) { pinselAus(); ui.toast('Format übertragen abgebrochen.', 'hinweis'); } });
  });
  LW.funktionEcht('W18', 'format.uebertragen');
})();
