/* == 07b-abschnitte.js: Abschnitte als Marke im Text (K-13a) ==
   LW.abschnitte(doc) -> [{ nr, vonSeite, bisSeite, angaben }] (Seiten-Indizes, nr ab 0).
   Ein Abschnitt beginnt
   - im Flussdokument (Hauptstory, doc.fluss 'an') bei einem Absatz mit block.abschnitt (Objekt mit Angaben, {} = nur Zählung);
     die Marke wirkt wie «Seitenumbruch davor» (10d-fluss.js LW.umbruch), der Absatz steht also immer oben auf einer Seite;
   - sonst bei einer Seite mit seite.abschnitt === true (setzt der Seriendruck je Kopie, 37-serie.js).
   Je Abschnitt zählen Seiten, Fussnoten und Abbildungen neu (07-dossier.js D.index). Angaben: kopf, fuss (Zeilen wie doc.kopfzeile, fehlt = erbt vom vorigen Abschnitt; K-13b), raender { o, r, u, l } in mm (fehlt = erbt; K-13c), ausrichtung 'hoch' | 'quer' (fehlt = erbt; K-13d). imText: Marke im Text (änderbar). */
(function () {
  'use strict';
  var LW = window.LW;
  function hauptRahmen(s) { return (s.rahmen || []).filter(function (r) { return r.rolle === 'haupt'; })[0] || null; }
  /* Beginnt auf Seite s ein Abschnitt? Liefert die Angaben ({} ohne eigene) oder null */
  function beginn(doc, s, si) {
    if (si === 0) return null;
    if (s.abschnitt === true) return {};
    var h = hauptRahmen(s);
    if (!h || !h.story || !doc.stories || !doc.stories[h.story]) return null;
    var b = LW.rahmenBloecke(h, doc)[0];
    return b && b.abschnitt && typeof b.abschnitt === 'object' ? b.abschnitt : null;
  }
  function imText(s) { return s.abschnitt !== true; }
  LW.abschnitte = function (doc) {
    var aus = [];
    if (!doc || !doc.seiten || !doc.seiten.length) return aus;
    var akt = { nr: 0, vonSeite: 0, bisSeite: 0, angaben: {}, imText: false };
    doc.seiten.forEach(function (s, si) {
      var a = beginn(doc, s, si);
      if (a) { akt.bisSeite = si - 1; aus.push(akt); akt = { nr: akt.nr + 1, vonSeite: si, bisSeite: si, angaben: a, imText: imText(s) }; }
    });
    akt.bisSeite = doc.seiten.length - 1; aus.push(akt);
    return aus;
  };
  /* K-13b: Angaben eines Abschnitts, die sich ändern lassen (nur Abschnitte ab 2 mit Marke im Text; der Abschnitt 1 hat keine Marke, seine Angaben
     stehen im Dokument; Seriendruck-Abschnitte nicht). Das Ergebnis ist das Objekt block.abschnitt: nur innerhalb von LW.aendern beschreiben. */
  LW.abschnittAngaben = function (doc, nr) {
    var a = LW.abschnitte(doc)[nr];
    return a && nr > 0 && a.imText ? a.angaben : null;
  };
  /* Nummer des Abschnitts je Seite: [0, 0, 1, …] */
  LW.abschnittJeSeite = function (doc) {
    var m = [];
    LW.abschnitte(doc).forEach(function (a) { for (var i = a.vonSeite; i <= a.bisSeite; i++) m[i] = a.nr; });
    return m;
  };

  /* ---------- K-13c: Seitenränder je Abschnitt ----------
     Angaben: raender { o, r, u, l } in mm (wie doc.raender). Fehlt das Feld, erbt der Abschnitt vom vorigen; Abschnitt 1 nimmt doc.raender. */
  function randOk(r) {
    return !!r && typeof r === 'object' && ['o', 'r', 'u', 'l'].every(function (k) { return typeof r[k] === 'number' && isFinite(r[k]) && r[k] >= 0 && r[k] <= 200; });
  }
  function randKopie(r) { return { o: r.o, r: r.r, u: r.u, l: r.l }; }
  /* Hat der Abschnitt nr (ab 1) eigene Ränder? */
  LW.abschnittHatRaender = function (doc, nr) {
    var a = LW.abschnitte(doc)[nr];
    return !!(nr > 0 && a && a.angaben && randOk(a.angaben.raender));
  };
  /* Ränder, die im Abschnitt nr gelten (Kopie): eigene, sonst die des nächsten vorigen Abschnitts mit eigenen, sonst doc.raender. liste = LW.abschnitte(doc), wenn schon gerechnet */
  LW.abschnittRaender = function (doc, nr, liste) {
    liste = liste || LW.abschnitte(doc);
    for (var k = Math.min(nr, liste.length - 1); k > 0; k--) if (liste[k] && liste[k].angaben && randOk(liste[k].angaben.raender)) return randKopie(liste[k].angaben.raender);
    return randKopie(doc.raender || { o: 20, r: 20, u: 20, l: 25 });
  };
  /* Ränder je Seite: [{o,r,u,l}, …]. Ohne eigene Ränder in irgendeinem Abschnitt ist es überall doc.raender. */
  LW.raenderJeSeite = function (doc) {
    var liste = LW.abschnitte(doc), je = LW.abschnittJeSeite(doc), cache = {};
    return (doc.seiten || []).map(function (s, si) {
      var nr = je[si] || 0, r = cache[nr] || (cache[nr] = LW.abschnittRaender(doc, nr, liste));
      return LW.bogenRaender ? LW.bogenRaender(doc, si, r) : r;   // NF-04: gespiegelte Ränder auf linken Seiten (11b-bogen.js); D.seitenRaender bleibt ungespiegelt (Exporte)
    });
  };

  /* ---------- K-13d: Seitenformat hoch/quer je Abschnitt ----------
     Angabe: ausrichtung 'hoch' | 'quer'. Fehlt sie, erbt der Abschnitt vom vorigen; Abschnitt 1 nimmt doc.format (wie es ist, auch wenn es quer ist).
     Hoch = kurze Seite als Breite, quer = lange Seite als Breite (Papiergrösse bleibt, Breite und Höhe vertauscht). Ränder o/u/l/r bleiben, wie sie sind. */
  function ausrOk(a) { return a === 'hoch' || a === 'quer'; }
  function docFormat(doc) { return doc && doc.format && doc.format.b > 0 && doc.format.h > 0 ? { b: doc.format.b, h: doc.format.h } : { b: 210, h: 297 }; }
  /* Ausrichtung des Dokumentformats: 'hoch' oder 'quer' */
  LW.formatAusrichtung = function (f) { return f && f.b > f.h ? 'quer' : 'hoch'; };
  LW.abschnittHatAusrichtung = function (doc, nr) {
    var a = LW.abschnitte(doc)[nr];
    return !!(nr > 0 && a && a.angaben && ausrOk(a.angaben.ausrichtung));
  };
  /* Eigene oder vererbte Angabe des Abschnitts nr: 'hoch', 'quer' oder null (keine Angabe bis hierher: Dokumentformat). liste = LW.abschnitte(doc), wenn schon gerechnet */
  LW.abschnittAusrichtungAngabe = function (doc, nr, liste) {
    liste = liste || LW.abschnitte(doc);
    for (var k = Math.min(nr, liste.length - 1); k > 0; k--) if (liste[k] && liste[k].angaben && ausrOk(liste[k].angaben.ausrichtung)) return liste[k].angaben.ausrichtung;
    return null;
  };
  /* Ausrichtung, die im Abschnitt nr gilt: 'hoch' oder 'quer' */
  LW.abschnittAusrichtung = function (doc, nr, liste) {
    return LW.abschnittAusrichtungAngabe(doc, nr, liste) || LW.formatAusrichtung(docFormat(doc));
  };
  /* Seitenformat {b, h} in mm, das im Abschnitt nr gilt (Kopie). Ohne Angabe genau doc.format. */
  LW.abschnittFormat = function (doc, nr, liste) {
    var f = docFormat(doc), w = LW.abschnittAusrichtungAngabe(doc, nr, liste);
    if (!w) return f;
    var kurz = Math.min(f.b, f.h), lang = Math.max(f.b, f.h);
    return w === 'quer' ? { b: lang, h: kurz } : { b: kurz, h: lang };
  };
  /* Format je Seite: [{b,h}, …] */
  LW.formatJeSeite = function (doc) {
    var liste = LW.abschnitte(doc), je = LW.abschnittJeSeite(doc), cache = {};
    return (doc.seiten || []).map(function (s, si) {
      var nr = je[si] || 0;
      return cache[nr] || (cache[nr] = LW.abschnittFormat(doc, nr, liste));
    });
  };
  /* Format einer Seite (Seitenobjekt oder Index) */
  LW.seitenFormat = function (doc, seite) {
    var si = typeof seite === 'number' ? seite : (doc.seiten || []).indexOf(seite);
    if (si < 0) return docFormat(doc);
    return LW.formatJeSeite(doc)[si] || docFormat(doc);
  };
  function hatEigenes(liste) {
    return liste.length > 1 && liste.some(function (a, i) { return i > 0 && a.angaben && (randOk(a.angaben.raender) || ausrOk(a.angaben.ausrichtung)); });
  }
  /* Haupttext-Rahmen einer Seite auf die Ränder r setzen. Ist der Rahmen schon so, bleibt er unberührt (Rückgabe false). */
  function rahmenSetzen(doc, s, r, f) {
    f = f || doc.format;
    var geaendert = false;
    (s.rahmen || []).forEach(function (h) {
      if (h.rolle !== 'haupt') return;
      var x = r.l, y = r.o, b = f.b - r.l - r.r, hh = f.h - r.o - r.u;
      if (h.x !== x || h.y !== y || h.b !== b || h.h !== hh) { h.x = x; h.y = y; h.b = b; h.h = hh; geaendert = true; }
    });
    return geaendert;
  }
  /* Eine (neue) Seite: Haupttext-Rahmen mit den Rändern ihres Abschnitts (nur innerhalb von LW.aendern; die Seite muss schon in doc.seiten stehen) */
  LW.raenderFuerSeite = function (doc, seite) {
    var si = doc.seiten.indexOf(seite);
    if (si < 0) return false;
    return rahmenSetzen(doc, seite, LW.raenderJeSeite(doc)[si], LW.formatJeSeite(doc)[si]);
  };
  /* Stimmt irgendein Haupttext-Rahmen nicht mit den Rändern seines Abschnitts überein? (auch für 11b-bogen.js: gespiegelte Ränder) */
  function raenderUnstimmig(doc) {
    var je = LW.raenderJeSeite(doc), fj = LW.formatJeSeite(doc), falsch = false;
    doc.seiten.forEach(function (s, si) {
      var r = je[si], f = fj[si];
      (s.rahmen || []).forEach(function (h) {
        if (h.rolle === 'haupt' && (h.x !== r.l || h.y !== r.o || h.b !== f.b - r.l - r.r || h.h !== f.h - r.o - r.u)) falsch = true;
      });
    });
    return falsch;
  }
  LW.raenderUnstimmig = raenderUnstimmig;
  /* Nach jeder Neuverteilung des Flusses: Seiten, die durch verschobene Abschnittsgrenzen in einen anderen Abschnitt gerutscht sind, bekommen dessen Ränder.
     Nur wenn irgendein Abschnitt eigene Ränder hat (sonst bleibt alles wie bisher). Hängt sich an den letzten Schritt. */
  var nachZaehler = 0, nachZeit = 0;
  /* auch für das Format (K-13d): «Seitenränder nachgeführt» setzt den Haupttextrahmen auf Ränder und Seitenformat des Abschnitts */
  LW.an('fluss-fertig', function () {
    var doc = LW.zustand.doc;
    if (!doc || doc.art !== 'dokument' || doc.fluss !== 'an' || LW.zustand.modus !== 'bearbeiten' || LW.gesperrt()) return;
    var liste = LW.abschnitte(doc);
    if (!hatEigenes(liste)) return;
    if (!raenderUnstimmig(doc)) return;
    var jetzt = Date.now();
    if (jetzt - nachZeit > 3000) nachZaehler = 0;
    nachZeit = jetzt;
    if (++nachZaehler > 8) return;   // Sicherung gegen Schwingen
    function tu(d) { LW.raenderAnwenden(d); }
    if (LW.aendern('Seitenränder nachgeführt', tu, { anhaengen: true, flussAnhang: true }) === false) LW.aendern('Seitenränder nachgeführt', tu);
  });

  /* ---------- Befehl: Abschnittsumbruch davor (Absatz mit der Schreibmarke beginnt einen neuen Abschnitt) ---------- */
  function absatzId() {
    var E = LW.editor, a = E && E.auswahl ? E.auswahl() : null;
    return a && a.blockIds && a.blockIds.length ? a.blockIds[0] : null;
  }
  function grund() {
    var doc = LW.zustand.doc;
    if (!doc) return 'Öffne zuerst ein Dokument.';
    if (LW.zustand.modus !== 'bearbeiten' || LW.gesperrt()) return LW.gesperrt() || 'Nur im Modus «Bearbeiten» möglich.';
    if (doc.art !== 'dokument') return 'Abschnitte gibt es nur in Dokumenten.';
    if (doc.fluss !== 'an') return 'Abschnitte im Text gibt es im Textfluss. Schalte zuerst den Textfluss ein.';
    var id = absatzId(), f = id && LW.block(id);
    if (!f || !f.block || f.block.typ !== 'absatz') return 'Setze zuerst die Schreibmarke in einen Absatz.';
    if (!f.rahmen || !f.rahmen.story || !LW.story.hauptstory(doc) || f.rahmen.story !== LW.story.hauptstory(doc).id) return 'Abschnitte gibt es nur im Haupttext.';
    return true;
  }
  LW.befehl('absatz.abschnitt', { titel: 'Abschnittsumbruch davor', aktiv: grund, ausfuehren: function () {
    var g = grund(); if (g !== true) { LW.ui.toast(g, 'hinweis'); return false; }
    LW.editor.syncAusDom();
    var id = absatzId(), b = LW.block(id).block, an = !b.abschnitt;
    return LW.aendern(an ? 'Abschnittsumbruch davor' : 'Abschnittsumbruch entfernen', function () {
      var x = LW.block(id).block;
      if (an) x.abschnitt = {}; else delete x.abschnitt;
    }) !== false;
  } });
  if (LW.editor && LW.editor.kontext) LW.editor.kontext(function (a) {
    var doc = LW.zustand.doc, id = a && a.blockIds && a.blockIds.length ? a.blockIds[0] : null, f = id && LW.block(id);
    if (!doc || doc.fluss !== 'an' || !f || !f.block || f.block.typ !== 'absatz' || !f.rahmen || !f.rahmen.story) return [];
    return [{ text: f.block.abschnitt ? 'Abschnittsumbruch entfernen' : 'Abschnittsumbruch davor', aktion: function () { LW.fuehreAus('absatz.abschnitt'); } }];
  });
})();
