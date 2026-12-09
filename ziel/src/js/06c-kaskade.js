/* 06c-kaskade.js: Formatvorlagen-Kaskade (K-05a), «basiert auf» als reine Funktion.
   LW.vorlageWerte(doc, id)               vollständiges Wertobjekt: Wurzel zuerst, Kind überschreibt nur Felder, die es gesetzt hat (nicht undefined).
                                          null, wenn es die Vorlage nicht gibt. Eine fehlende, gleichartige oder zyklische Basis wird ignoriert (Kette endet dort).
   LW.vorlageBasisMoeglich(doc, id, basisId)   darf basisId Basis von id werden? Gleiche Art, kein Zyklus, nicht sich selbst. Leere basisId (= keine Basis) geht immer.
   LW.folgeVorlage(doc, id)               K-05b: Vorlage des neuen Absatzes nach Enter am Ende eines Absatzes mit Vorlage id (Feld «folge», von der Basis geerbt).
                                          Fehlt «folge» (auch in Dokumenten, die vor K-05b gespeichert wurden: dann gilt die Vorgabe der gleichnamigen Standardvorlage),
                                          oder meint es keine Absatzvorlage dieses Dokuments: dieselbe Vorlage. null, wenn es id nicht gibt.
   Zeichenvorlagen (K-05c): doc.vorlagen[id] mit art 'zeichen' und nur den gesetzten Feldern (schrift, groesse, fett, kursiv, farbe); im Text ein <span data-zv="id">.
   LW.EINGEBAUTE_ZEICHENVORLAGEN          «Betont» (z-betont, fett) und «Hervorgehoben» (z-hervorgehoben, kursiv). Sie stehen NICHT im Dokument (bestehende Dokumente bleiben
                                          unverändert), gelten aber überall, bis das Dokument eine gleiche Id selbst hält (dann gilt diese).
   LW.zeichenvorlagen(doc)                { id: Vorlage } aller Zeichenvorlagen: die des Dokuments, dazu die eingebauten, die es nicht überschreibt.
   LW.zeichenvorlageSicherstellen(doc, id) legt eine eingebaute Zeichenvorlage ins Dokument (vor einer Änderung an ihr, im selben LW.aendern). true, wenn es sie danach gibt.
   LW.zeichenvorlagenCss(doc, W)          CSS-Zeilen: W [data-zv="id"]{nur gesetzte Felder} und die Umschaltregel (XOR) wie in Word: Ist der Absatz schon fett und die
                                          Zeichenvorlage fett, wird der Text normal (ebenso kursiv): W [data-vorlage="A"] [data-zv="Z"]{font-weight:400}.
   Abweichung vom Absatz (K-05d):
   LW.abweichung(block)                   true, wenn der Absatz von seiner Formatvorlage abweicht: direkte Auszeichnung im Text (data-fmt, b, i, u) oder am Block
                                          ausrichtung, zeilenhoehe, umbruch (mit mindestens einem gesetzten Wert). Zeichenvorlagen (data-zv) zählen nicht.
   LW.abweichungenEntfernen(block)        entfernt sie am Block: Auszeichnung aus dem Text (Zeichenvorlage, Marker, Link, Umbruch bleiben), ausrichtung, zeilenhoehe, umbruch.
   LW.neuDefinierenWerte(block)           { werte, html }: was «Neu definieren» in die Vorlage übernimmt (Absatzwerte und eine über den ganzen Absatz gleiche direkte
                                          Schrift, Grösse, Farbe) und der Text ohne diese Werte. Ändert nichts.
   LW.neuDefinieren(doc, block)           schreibt die Werte in die Vorlage des Absatzes und entfernt sie am Block (in LW.aendern aufrufen). false, wenn es die Vorlage nicht gibt.
   Die Vorlage selbst wird nie verändert; Absätze halten weiter nur ihre Vorlagen-Id. */
(function () {
  'use strict';
  var LW = window.LW;

  function art(v) { return v && v.art ? v.art : 'absatz'; }

  LW.vorlageWerte = function (doc, id) {
    var vs = doc && doc.vorlagen;
    if (!vs || !vs[id] || typeof vs[id] !== 'object') return null;
    var kette = [], k = id, gesehen = {}, a = art(vs[id]);   /* Schlüssel merken, nicht v.id (nicht jede Vorlage trägt ihre id) */
    while (k && vs[k] && typeof vs[k] === 'object' && !gesehen[k] && (k === id || art(vs[k]) === a)) {
      gesehen[k] = 1; kette.unshift(vs[k]); k = vs[k].basis;
    }
    var aus = {};
    kette.forEach(function (x) { Object.keys(x).forEach(function (k) { if (x[k] !== undefined && k !== 'basis') aus[k] = x[k]; }); });
    aus.id = id; aus.basis = vs[id].basis || null;
    return aus;
  };

  LW.vorlageBasisMoeglich = function (doc, id, basisId) {
    var vs = doc && doc.vorlagen;
    if (!vs || !vs[id]) return false;
    if (!basisId) return true;
    if (basisId === id || !vs[basisId] || art(vs[basisId]) !== art(vs[id])) return false;
    var gesehen = {}, x = basisId;
    while (x && vs[x] && !gesehen[x]) {   /* die Basiskette von basisId darf id nicht enthalten */
      if (x === id) return false;
      gesehen[x] = 1; x = vs[x].basis;
    }
    return true;
  };

  var STD = null;
  LW.folgeVorlage = function (doc, id) {
    var vs = doc && doc.vorlagen;
    if (!vs || !vs[id] || typeof vs[id] !== 'object') return null;
    if (!STD && LW.standardVorlagen) STD = LW.standardVorlagen();
    var k = id, gesehen = {}, folge;
    while (k && vs[k] && typeof vs[k] === 'object' && !gesehen[k] && (k === id || art(vs[k]) === art(vs[id]))) {
      gesehen[k] = 1;
      folge = vs[k].folge !== undefined ? vs[k].folge : (STD && STD[k] ? STD[k].folge : undefined);
      if (folge !== undefined) break;
      k = vs[k].basis;
    }
    return folge && vs[folge] && typeof vs[folge] === 'object' && art(vs[folge]) === 'absatz' ? folge : id;
  };

  /* ---------- K-05c Zeichenvorlagen ---------- */
  LW.EINGEBAUTE_ZEICHENVORLAGEN = {
    'z-betont': { id: 'z-betont', name: 'Betont', art: 'zeichen', fett: true, fest: true },
    'z-hervorgehoben': { id: 'z-hervorgehoben', name: 'Hervorgehoben', art: 'zeichen', kursiv: true, fest: true }
  };
  function kopie(v) { return JSON.parse(JSON.stringify(v)); }
  LW.zeichenvorlagen = function (doc) {
    var aus = {}, vs = (doc && doc.vorlagen) || {};
    Object.keys(LW.EINGEBAUTE_ZEICHENVORLAGEN).forEach(function (k) { if (!vs[k]) aus[k] = kopie(LW.EINGEBAUTE_ZEICHENVORLAGEN[k]); });
    Object.keys(vs).forEach(function (k) { if (vs[k] && typeof vs[k] === 'object' && vs[k].art === 'zeichen') aus[k] = vs[k]; });
    return aus;
  };
  LW.zeichenvorlageSicherstellen = function (doc, id) {
    if (!doc) return false;
    doc.vorlagen = doc.vorlagen || {};
    if (doc.vorlagen[id]) return doc.vorlagen[id].art === 'zeichen';
    if (!LW.EINGEBAUTE_ZEICHENVORLAGEN[id]) return false;
    doc.vorlagen[id] = kopie(LW.EINGEBAUTE_ZEICHENVORLAGEN[id]);
    return true;
  };
  LW.zeichenvorlagenCss = function (doc, wurzel) {
    var W = wurzel || '.lw-seite', zl = LW.zeichenvorlagen(doc), ids = Object.keys(zl), css = '';
    if (!ids.length) return css;
    var ganz = { vorlagen: zl }, nur = function (id) { return id.replace(/[^a-zA-Z0-9_-]/g, ''); };
    var werte = {};
    ids.forEach(function (id) {
      var v = LW.vorlageWerte(ganz, id), d = [];
      werte[id] = v;
      if (v.schrift && LW.schriftCss) d.push('font-family:' + LW.schriftCss(v.schrift));
      if (+v.groesse) d.push('font-size:' + (+v.groesse) + 'pt');
      if (typeof v.fett === 'boolean') d.push('font-weight:' + (v.fett ? 700 : 400));
      if (typeof v.kursiv === 'boolean') d.push('font-style:' + (v.kursiv ? 'italic' : 'normal'));
      var f = v.farbe ? (/^#[0-9a-fA-F]{3,8}$/.test(v.farbe) ? v.farbe : (LW.farbe ? LW.farbe(doc, v.farbe, null) : null)) : null;
      if (f) d.push('color:' + f);
      if (d.length) css += W + ' [data-zv="' + nur(id) + '"]{' + d.join(';') + '}\n';
    });
    /* Umschaltregel: für jede Absatzvorlage, die schon fett (kursiv) ist, und jede Zeichenvorlage, die fett (kursiv) setzt */
    Object.keys(doc.vorlagen || {}).forEach(function (a) {
      var av = doc.vorlagen[a];
      if (!av || typeof av !== 'object' || art(av) !== 'absatz') return;
      var w = LW.vorlageWerte(doc, a);
      ids.forEach(function (z) {
        if (w.fett === true && werte[z].fett === true) css += W + ' [data-vorlage="' + nur(a) + '"] [data-zv="' + nur(z) + '"]{font-weight:400}\n';
        if (w.kursiv === true && werte[z].kursiv === true) css += W + ' [data-vorlage="' + nur(a) + '"] [data-zv="' + nur(z) + '"]{font-style:normal}\n';
      });
    });
    return css;
  };

  /* ---------- K-05d Abweichungen ---------- */
  var DIREKT = /data-fmt|<(b|i|u|strong|em)[\s>\/]/i;
  LW.abweichung = function (block) {
    if (!block || block.typ !== 'absatz') return false;
    if (block.ausrichtung || block.zeilenhoehe) return true;
    var u = block.umbruch;
    if (u && typeof u === 'object' && Object.keys(u).some(function (k) { return typeof u[k] === 'boolean'; })) return true;
    return typeof block.html === 'string' && DIREKT.test(block.html);
  };

  /* Inline-HTML in Tags und Text zerlegen; jedes Tag wird mit seinem Gegenstück (span) verbunden */
  var TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
  function zerlege(html) {
    var teile = [], pos = 0, m, stapel = [], spans = [];
    TAG.lastIndex = 0;
    while ((m = TAG.exec(html))) {
      if (m.index > pos) teile.push({ text: html.slice(pos, m.index) });
      var t = { tag: m[2].toLowerCase(), zu: !!m[1], attr: m[3], roh: m[0] };
      if (t.tag === 'span') {
        if (!t.zu) {
          t.fmt = /\bdata-fmt\b/.test(t.attr); t.stapel = stapel.length; stapel.push(t);
          if (t.fmt) { spans.push(t); t.w = stilWerte(t.attr); }
        } else { var o = stapel.pop(); if (o) { o.ende = t; t.anfang = o; } }
      }
      teile.push(t); pos = TAG.lastIndex;
    }
    if (pos < html.length) teile.push({ text: html.slice(pos) });
    return teile;
  }
  function entschluessle(w) { return w.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'); }
  function stilWerte(attr) {
    var m = /\bstyle="([^"]*)"/.exec(attr), w = { f: null, g: null, c: null };
    if (!m) return w;
    entschluessle(m[1]).split(';').forEach(function (x) {
      var i = x.indexOf(':'); if (i < 0) return;
      var k = x.slice(0, i).trim().toLowerCase(), v = x.slice(i + 1).trim();
      if (k === 'font-family') w.f = v.split(',')[0].replace(/^\s*["']|["']\s*$/g, '').trim() || null;
      else if (k === 'font-size' && /^[\d.]+pt$/i.test(v)) w.g = parseFloat(v);
      else if (k === 'color' && /^#[0-9a-f]{6}$/i.test(v)) w.c = v.toUpperCase();
    });
    return w;
  }
  function spanTag(w) {
    var t = [];
    if (w.f) t.push('font-family:' + LW.schriftCss(w.f));
    if (w.g) t.push('font-size:' + w.g + 'pt');
    if (w.c) t.push('color:' + w.c);
    return t.length ? '<span data-fmt="1" style="' + t.join(';').replace(/"/g, '&quot;') + '">' : '';
  }
  function zusammen(teile, weg) {
    return teile.map(function (t) {
      if (t.text !== undefined) return t.text;
      return weg(t) ? '' : (t.neu !== undefined ? t.neu : t.roh);
    }).join('');
  }
  LW.abweichungenEntfernen = function (block) {
    if (!block || block.typ !== 'absatz') return block;
    if (typeof block.html === 'string' && DIREKT.test(block.html)) {
      var teile = zerlege(block.html);
      block.html = zusammen(teile, function (t) {
        if (t.tag === 'span') return t.zu ? !!(t.anfang && t.anfang.fmt) : t.fmt;
        return /^(b|i|u|strong|em)$/.test(t.tag);
      });
    }
    block.ausrichtung = null; delete block.zeilenhoehe; delete block.umbruch;
    return block;
  };
  LW.neuDefinierenWerte = function (block) {
    var werte = {}, html = block && typeof block.html === 'string' ? block.html : '';
    if (!block || block.typ !== 'absatz') return { werte: werte, html: html };
    if (block.ausrichtung) werte.ausrichtung = block.ausrichtung;
    if (block.zeilenhoehe) werte.zeilenhoehe = block.zeilenhoehe;
    if (block.umbruch && typeof block.umbruch === 'object' && Object.keys(block.umbruch).some(function (k) { return typeof block.umbruch[k] === 'boolean'; })) werte.umbruch = JSON.parse(JSON.stringify(block.umbruch));
    if (!DIREKT.test(html) || !/data-fmt/.test(html)) return { werte: werte, html: html };
    var teile = zerlege(html), offen = [], gleich = { f: undefined, g: undefined, c: undefined }, ungleich = {}, laeufe = 0;
    teile.forEach(function (t) {
      if (t.tag === 'span') { if (!t.zu) offen.push(t); else offen.pop(); return; }
      if (t.text === undefined || !t.text.trim()) return;
      laeufe += 1;
      ['f', 'g', 'c'].forEach(function (k) {
        var v = null, i;
        for (i = offen.length - 1; i >= 0; i--) if (offen[i].fmt && offen[i].w[k] != null) { v = offen[i].w[k]; break; }
        if (v == null || (gleich[k] !== undefined && gleich[k] !== v)) ungleich[k] = true; else gleich[k] = v;
      });
    });
    if (!laeufe) return { werte: werte, html: html };
    var uebernehmen = {};
    ['f', 'g', 'c'].forEach(function (k) { if (!ungleich[k] && gleich[k] != null) uebernehmen[k] = true; });
    if (!Object.keys(uebernehmen).length) return { werte: werte, html: html };
    if (uebernehmen.f) werte.schrift = gleich.f;
    if (uebernehmen.g) werte.groesse = gleich.g;
    if (uebernehmen.c) werte.farbe = gleich.c;
    teile.forEach(function (t) {
      if (t.tag !== 'span' || t.zu || !t.fmt) return;
      var rest = { f: uebernehmen.f ? null : t.w.f, g: uebernehmen.g ? null : t.w.g, c: uebernehmen.c ? null : t.w.c };
      t.neu = spanTag(rest);
      if (!t.neu) t.ende && (t.ende.weg = true);
    });
    return { werte: werte, html: zusammen(teile, function (t) { return (t.tag === 'span' && !t.zu && t.fmt && t.neu === '') || (t.tag === 'span' && t.zu && t.weg); }) };
  };
  LW.neuDefinieren = function (doc, block) {
    var vs = doc && doc.vorlagen, v = vs && block && vs[block.vorlage];
    if (!v || typeof v !== 'object' || !block || block.typ !== 'absatz') return false;
    var n = LW.neuDefinierenWerte(block), w = n.werte;
    if (w.umbruch) {
      if (!STD && LW.standardVorlagen) STD = LW.standardVorlagen();
      var basis = v.umbruch || (STD && STD[block.vorlage] && STD[block.vorlage].umbruch) || {};
      w.umbruch = Object.assign({}, basis, w.umbruch);
    }
    Object.keys(w).forEach(function (k) { v[k] = w[k]; });
    block.html = n.html; block.ausrichtung = null; delete block.zeilenhoehe; delete block.umbruch;
    return true;
  };
  /* ---------- Runde 7, M2-B Teil 2 (NF-03): Objekt-, Tabellen- und Zellenformate, reine Auflösung ----------
     Format: doc.objektformate[id] = { id, name, art: 'objekt'|'tabelle'|'zelle', basis, werte } (06-modell.js). Anwendung: rahmen.objektformat (Objekt),
     block.format (Tabelle), zelle.format (Zelle). Eigene Werte (Abweichungen) gehen vor dem Format:
       Objekt:  rahmen.stil (Füllung, Kontur, Ecken, Deckkraft, Innenabstand, senkrecht), rahmen.einpassen, bei Formen rahmen.fuellung/linie/linienbreite;
       Tabelle: block.abw = { Feld: Wert } und block.stil (Tabellenstil); Zelle: zelle.abw = { Feld: Wert }.
     Ohne Format-Feld bleibt alles wie bisher (Gold gleich). Nichts davon verändert das Format oder schreibt ins Dokument, ausser den Schreibfunktionen am Ende
     (sie gehören in LW.aendern).
     LW.objektformatFelder(art)             Beschreibung der Felder einer Art: [ { id, typ: 'farbe'|'zahl'|'wahl'|'bool', titel, ... } ]
     LW.objektformatKette(doc, id)          [id, basis, Basis der Basis …]; endet an fehlender, gleicher (Zyklus) oder andersartiger Basis
     LW.objektformatWerte(doc, id)          zusammengeführte Werte (Wurzel zuerst, das Kind überschreibt); null, wenn es das Format nicht gibt
     LW.objektformatBasisMoeglich(doc, id, basisId)   gleiche Art, kein Zyklus, nicht sich selbst; leere Basis geht immer
     LW.wirksamWerte(doc, ziel, art?)       { art, format, formatWerte, eigene, werte } (werte = Format, darüber die eigenen); art aus dem Ziel erkannt
     LW.wirksam(doc, ziel, feld)            ein Wert (oder undefined)
     LW.formatAbweichung(doc, ziel)         true, wenn ein eigener Wert ein vom Format gesetztes Feld anders setzt («Format+»)
     LW.rahmenMitFormat(doc, rahmen)        Kopie des Rahmens mit den Werten des Formats in stil/einpassen (für die Anzeige); ohne Format: derselbe Rahmen
     LW.formatAnwenden / formatLoesen / formatAbweichungenLoeschen / formatAusZiel   Schreibfunktionen (in LW.aendern aufrufen) */
  var OF_FELDER = {
    objekt: [
      { id: 'fuellung', typ: 'farbe', titel: 'Füllung', keine: true },
      { id: 'konturFarbe', typ: 'farbe', titel: 'Konturfarbe (bei Formen: Linie)', keine: true },
      { id: 'konturBreite', typ: 'zahl', titel: 'Konturbreite (pt)', min: 0, max: 30, schritt: 0.25 },
      { id: 'konturArt', typ: 'wahl', titel: 'Konturart (nicht bei Formen)', optionen: [['voll', 'Durchgezogen'], ['gestrichelt', 'Gestrichelt'], ['gepunktet', 'Gepunktet']] },
      { id: 'radius', typ: 'zahl', titel: 'Eckenradius (mm, Text und Bild)', min: 0, max: 100, schritt: 0.5 },
      { id: 'deckkraft', typ: 'zahl', titel: 'Deckkraft (%)', min: 0, max: 1, schritt: 0.01, prozent: true },
      { id: 'innen', typ: 'zahl', titel: 'Innenabstand (mm, nur Textrahmen)', min: 0, max: 100, schritt: 0.5 },
      { id: 'vertikal', typ: 'wahl', titel: 'Senkrecht (nur Textrahmen)', optionen: [['oben', 'Oben'], ['mitte', 'Mitte'], ['unten', 'Unten']] },
      { id: 'einpassen', typ: 'wahl', titel: 'Bild im Rahmen (nur Bild)', optionen: [['strecken', 'Strecken'], ['einpassen', 'Einpassen'], ['fuellen', 'Füllen']] }
    ],
    tabelle: [
      { id: 'stil', typ: 'wahl', titel: 'Tabellenstil', optionen: [['standard', 'Standardtabelle'], ['gl', 'Begriffsspalte'], ['up', 'Nummer und Ergebnis'], ['fill', 'Ausfülltabelle'], ['ampel', 'Ampeltabelle']] },
      { id: 'kopf', typ: 'farbe', titel: 'Kopfzeile: Füllung' },
      { id: 'kopfText', typ: 'farbe', titel: 'Kopfzeile: Schriftfarbe' },
      { id: 'band', typ: 'farbe', titel: 'Streifen (jede zweite Zeile)', keine: true },
      { id: 'fuellung', typ: 'farbe', titel: 'Füllung der Zellen', keine: true },
      { id: 'linie', typ: 'farbe', titel: 'Rahmenlinie: Farbe' },
      { id: 'linienbreite', typ: 'zahl', titel: 'Rahmenlinie: Breite (pt)', min: 0, max: 6, schritt: 0.25 },
      { id: 'nurWaagrecht', typ: 'bool', titel: 'Nur waagrechte Linien' },
      { id: 'ausrichtung', typ: 'wahl', titel: 'Ausrichtung', optionen: [['links', 'Links'], ['mitte', 'Mitte'], ['rechts', 'Rechts']] },
      { id: 'senkrecht', typ: 'wahl', titel: 'Senkrecht', optionen: [['oben', 'Oben'], ['mitte', 'Mitte'], ['unten', 'Unten']] },
      { id: 'innenV', typ: 'zahl', titel: 'Innenabstand oben/unten (mm)', min: 0, max: 20, schritt: 0.25 },
      { id: 'innenH', typ: 'zahl', titel: 'Innenabstand links/rechts (mm)', min: 0, max: 20, schritt: 0.25 }
    ],
    zelle: [
      { id: 'fuellung', typ: 'farbe', titel: 'Füllung', keine: true },
      { id: 'farbe', typ: 'farbe', titel: 'Schriftfarbe' },
      { id: 'fett', typ: 'bool', titel: 'Fett' },
      { id: 'ausrichtung', typ: 'wahl', titel: 'Ausrichtung', optionen: [['links', 'Links'], ['mitte', 'Mitte'], ['rechts', 'Rechts']] },
      { id: 'senkrecht', typ: 'wahl', titel: 'Senkrecht', optionen: [['oben', 'Oben'], ['mitte', 'Mitte'], ['unten', 'Unten']] },
      { id: 'linie', typ: 'farbe', titel: 'Rahmenlinie: Farbe' },
      { id: 'linienbreite', typ: 'zahl', titel: 'Rahmenlinie: Breite (pt)', min: 0, max: 6, schritt: 0.25 },
      { id: 'innenV', typ: 'zahl', titel: 'Innenabstand oben/unten (mm)', min: 0, max: 20, schritt: 0.25 },
      { id: 'innenH', typ: 'zahl', titel: 'Innenabstand links/rechts (mm)', min: 0, max: 20, schritt: 0.25 }
    ]
  };
  LW.objektformatFelder = function (art) { return (OF_FELDER[art] || []).map(function (f) { return Object.assign({}, f); }); };
  function ofFeld(art, id) { var l = OF_FELDER[art] || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function ofPrueft(d, v) {   // einen Wert nach der Beschreibung bereinigen; undefined = unbrauchbar
    if (!d) return undefined;
    if (d.typ === 'farbe') return typeof v === 'string' && ((v === '' && d.keine) || /^#[0-9a-fA-F]{6}$/.test(v) || /^[@~][\w-]{1,40}$/.test(v)) ? v : undefined;
    if (d.typ === 'zahl') { v = +v; return typeof v === 'number' && isFinite(v) ? Math.max(d.min, Math.min(d.max, v)) : undefined; }
    if (d.typ === 'wahl') { for (var i = 0; i < d.optionen.length; i++) if (d.optionen[i][0] === v) return v; return undefined; }
    if (d.typ === 'bool') return typeof v === 'boolean' ? v : undefined;
    return undefined;
  }
  LW.objektformatWertPruefen = function (art, feld, wert) { return ofPrueft(ofFeld(art, feld), wert); };

  LW.objektformatKette = function (doc, id) {
    var f = LW.objektformat ? LW.objektformat(doc, id) : null;
    if (!f) return [];
    var kette = [id], gesehen = {}, b = f.basis; gesehen[id] = 1;
    while (b && !gesehen[b]) {
      var g = LW.objektformat(doc, b);
      if (!g || g.art !== f.art) break;
      gesehen[b] = 1; kette.push(b); b = g.basis;
    }
    return kette;
  };
  LW.objektformatWerte = function (doc, id) {
    var kette = LW.objektformatKette(doc, id);
    if (!kette.length) return null;
    var art = LW.objektformat(doc, id).art, aus = {};
    for (var i = kette.length - 1; i >= 0; i--) {
      var w = LW.objektformat(doc, kette[i]).werte;
      Object.keys(w).forEach(function (n) { var v = ofPrueft(ofFeld(art, n), w[n]); if (v !== undefined) aus[n] = v; });
    }
    return aus;
  };
  LW.objektformatBasisMoeglich = function (doc, id, basisId) {
    var f = LW.objektformat ? LW.objektformat(doc, id) : null;
    if (!f) return false;
    if (!basisId) return true;
    var b = LW.objektformat(doc, basisId);
    if (basisId === id || !b || b.art !== f.art) return false;
    var gesehen = {}, x = basisId;
    while (x && !gesehen[x]) {   /* die Basiskette von basisId darf id nicht enthalten */
      if (x === id) return false;
      gesehen[x] = 1; var g = LW.objektformat(doc, x); x = g ? g.basis : null;
    }
    return true;
  };
  /* Formate einer Art, nach Name sortiert: [ { id, name, art, basis, werte } ] */
  LW.objektformatListe = function (doc, art) {
    var o = (doc && doc.objektformate) || {};
    return Object.keys(o).map(function (id) { return LW.objektformat(doc, id); }).filter(function (f) { return f && (!art || f.art === art); })
      .sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'de'); });
  };
  /* Wie viele Objekte, Tabellen oder Zellen tragen das Format? */
  LW.objektformatBenutzt = function (doc, id) {
    var n = 0;
    ((doc && doc.seiten) || []).forEach(function (s) { (s.rahmen || []).forEach(function (r) {
      if (r && r.objektformat === id) n += 1;
      LW.rahmenBloecke(r, doc).forEach(function (b) {
        if (!b || b.typ !== 'tabelle') return;
        if (b.format === id) n += 1;
        (b.zeilen || []).forEach(function (z) { (z || []).forEach(function (c) { if (c && c.format === id) n += 1; }); });
      });
    }); });
    return n;
  };
  /* Seiten (Kennungen), auf denen das Format benutzt wird (für den Rückgängig-Schritt) */
  LW.objektformatSeiten = function (doc, id) {
    var aus = [];
    ((doc && doc.seiten) || []).forEach(function (s) {
      var da = false;
      (s.rahmen || []).forEach(function (r) {
        if (r && r.objektformat === id) da = true;
        LW.rahmenBloecke(r, doc).forEach(function (b) {
          if (!b || b.typ !== 'tabelle') return;
          if (b.format === id) da = true;
          (b.zeilen || []).forEach(function (z) { (z || []).forEach(function (c) { if (c && c.format === id) da = true; }); });
        });
      });
      if (da) aus.push(s.id);
    });
    return aus;
  };

  /* ----- Objekt: eigene Werte lesen und schreiben ----- */
  function kopie(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function istForm(r) { return !!r && r.typ === 'form'; }
  function keineKontur(k) { return !k.farbe && !(+k.breite > 0); }
  LW.objektEigene = function (r) {
    var o = {};
    if (!r || typeof r !== 'object') return o;
    var s = r.stil && typeof r.stil === 'object' ? r.stil : {}, k = s.kontur && typeof s.kontur === 'object' ? s.kontur : null;
    if (istForm(r)) {
      if (r.fuellung !== undefined) o.fuellung = r.fuellung || '';
      if (r.linie !== undefined) o.konturFarbe = r.linie || '';
      if (r.linienbreite !== undefined && isFinite(+r.linienbreite)) o.konturBreite = +r.linienbreite;
    } else {
      if ('fuellung' in s) o.fuellung = s.fuellung || '';
      if (k) {
        if ('farbe' in k) o.konturFarbe = k.farbe || '';
        if (k.breite != null && isFinite(+k.breite)) o.konturBreite = +k.breite;
        if (k.art) o.konturArt = k.art;
      }
      if (s.radius != null) o.radius = Array.isArray(s.radius) ? (+s.radius[0] || 0) : (+s.radius || 0);
      if (r.typ === 'text') {
        if (s.innen != null) o.innen = Array.isArray(s.innen) ? (+s.innen[0] || 0) : (+s.innen || 0);
        if (s.vertikal) o.vertikal = s.vertikal;
      }
      if (r.typ === 'bild' && r.einpassen) o.einpassen = r.einpassen;
    }
    if (s.deckkraft != null && isFinite(+s.deckkraft)) o.deckkraft = +s.deckkraft;
    return o;
  };
  /* Werte in den Rahmen schreiben (Form: eigene Felder; sonst stil/einpassen). Gibt den Rahmen zurück. */
  LW.objektEigeneSetzen = function (r, w) {
    var s = r.stil && typeof r.stil === 'object' ? kopie(r.stil) : {};
    function has(n) { return Object.prototype.hasOwnProperty.call(w, n); }
    if (istForm(r)) {
      if (has('fuellung')) r.fuellung = w.fuellung || null;
      if (has('konturFarbe')) r.linie = w.konturFarbe || null;
      if (has('konturBreite')) r.linienbreite = w.konturBreite;
    } else {
      if (has('fuellung')) { if (w.fuellung) s.fuellung = w.fuellung; else delete s.fuellung; }
      if (has('konturFarbe') || has('konturBreite') || has('konturArt')) {
        var k = s.kontur && typeof s.kontur === 'object' ? s.kontur : {};
        if (has('konturFarbe')) k.farbe = w.konturFarbe;
        if (has('konturBreite')) k.breite = w.konturBreite;
        if (has('konturArt')) k.art = w.konturArt;
        if (k.breite == null) k.breite = k.farbe ? 1 : 0;
        if (!k.art) k.art = 'voll';
        if (keineKontur(k)) delete s.kontur; else s.kontur = k;
      }
      if (has('radius')) { if (+w.radius > 0) s.radius = +w.radius; else delete s.radius; }
      if (r.typ === 'text') {
        if (has('innen')) { if (+w.innen > 0) s.innen = +w.innen; else delete s.innen; }
        if (has('vertikal')) { if (w.vertikal === 'mitte' || w.vertikal === 'unten') s.vertikal = w.vertikal; else delete s.vertikal; }
      }
      if (r.typ === 'bild' && has('einpassen')) { if (w.einpassen === 'einpassen' || w.einpassen === 'fuellen') r.einpassen = w.einpassen; else delete r.einpassen; }
    }
    if (has('deckkraft')) { if (+w.deckkraft >= 1) delete s.deckkraft; else s.deckkraft = Math.max(0, +w.deckkraft); }
    if (Object.keys(s).length) r.stil = s; else delete r.stil;
    return r;
  };
  /* Eigene Werte der genannten Felder entfernen */
  LW.objektEigeneLoeschen = function (r, felder) {
    var s = r.stil && typeof r.stil === 'object' ? kopie(r.stil) : {};
    felder.forEach(function (n) {
      if (istForm(r) && (n === 'fuellung' || n === 'konturFarbe' || n === 'konturBreite')) { delete r[n === 'fuellung' ? 'fuellung' : n === 'konturFarbe' ? 'linie' : 'linienbreite']; return; }
      if (n === 'fuellung') delete s.fuellung;
      else if (n === 'konturFarbe' && s.kontur) delete s.kontur.farbe;
      else if (n === 'konturBreite' && s.kontur) delete s.kontur.breite;
      else if (n === 'konturArt' && s.kontur) delete s.kontur.art;
      else if (n === 'radius' || n === 'deckkraft' || n === 'innen' || n === 'vertikal') delete s[n];
      else if (n === 'einpassen') delete r.einpassen;
    });
    if (s.kontur && !Object.keys(s.kontur).length) delete s.kontur;
    if (Object.keys(s).length) r.stil = s; else delete r.stil;
    return r;
  };
  /* ----- Tabelle und Zelle: eigene Werte (abw) ----- */
  function abwLesen(x, art) {
    var o = {}, a = x && x.abw && typeof x.abw === 'object' ? x.abw : {};
    Object.keys(a).forEach(function (n) { var v = ofPrueft(ofFeld(art, n), a[n]); if (v !== undefined) o[n] = v; });
    return o;
  }
  LW.tabelleEigene = function (b) {
    var o = abwLesen(b, 'tabelle');
    if (!('stil' in o) && b && typeof b.stil === 'string') { var v = ofPrueft(ofFeld('tabelle', 'stil'), b.stil); if (v !== undefined) o.stil = v; }
    return o;
  };
  LW.zelleEigene = function (z) { return abwLesen(z, 'zelle'); };
  function abwSetzen(x, w, art) {
    var a = x.abw && typeof x.abw === 'object' ? x.abw : {};
    Object.keys(w).forEach(function (n) {
      var v = ofPrueft(ofFeld(art, n), w[n]); if (v === undefined) return;
      if (art === 'tabelle' && n === 'stil') { if (v === 'standard') delete x.stil; else x.stil = v; delete a.stil; return; }   // der Tabellenstil bleibt, wo er schon immer stand
      a[n] = v;
    });
    if (Object.keys(a).length) x.abw = a; else delete x.abw;
    return x;
  }
  LW.tabelleEigeneSetzen = function (b, w) { return abwSetzen(b, w, 'tabelle'); };
  LW.zelleEigeneSetzen = function (z, w) { return abwSetzen(z, w, 'zelle'); };
  function abwLoeschen(x, felder) {
    var a = x.abw && typeof x.abw === 'object' ? x.abw : null;
    felder.forEach(function (n) { if (a) delete a[n]; if (n === 'stil' && 'stil' in x) delete x.stil; });
    if (a && !Object.keys(a).length) delete x.abw;
    return x;
  }

  /* ----- Auflösung ----- */
  function zielArt(z) {
    if (!z || typeof z !== 'object') return 'objekt';
    if (z.typ === 'tabelle') return 'tabelle';
    if ('cs' in z || 'rs' in z || ('html' in z && !('typ' in z))) return 'zelle';
    return 'objekt';
  }
  LW.formatId = function (ziel, art) { return ziel ? (art === 'objekt' ? ziel.objektformat : ziel.format) : null; };
  LW.wirksamWerte = function (doc, ziel, art) {
    art = art || zielArt(ziel);
    var id = LW.formatId(ziel, art), f = id && LW.objektformat ? LW.objektformat(doc, id) : null, fw = f && f.art === art ? LW.objektformatWerte(doc, id) : null;
    var eigene = art === 'objekt' ? LW.objektEigene(ziel) : art === 'tabelle' ? LW.tabelleEigene(ziel) : LW.zelleEigene(ziel), werte = {};
    if (fw) Object.keys(fw).forEach(function (n) { werte[n] = fw[n]; });
    Object.keys(eigene).forEach(function (n) { werte[n] = eigene[n]; });
    return { art: art, format: fw ? id : null, formatWerte: fw || {}, eigene: eigene, werte: werte };
  };
  LW.wirksam = function (doc, ziel, feld) { return LW.wirksamWerte(doc, ziel).werte[feld]; };
  LW.formatAbweichung = function (doc, ziel, art) {
    var w = LW.wirksamWerte(doc, ziel, art);
    if (!w.format) return false;
    return Object.keys(w.eigene).some(function (n) { return n in w.formatWerte && JSON.stringify(w.eigene[n]) !== JSON.stringify(w.formatWerte[n]); });
  };
  /* Für die Anzeige: Rahmen mit den Werten des Formats (nur dort, wo der Rahmen nichts Eigenes hat) */
  LW.rahmenMitFormat = function (doc, rahmen) {
    if (!rahmen || !rahmen.objektformat) return rahmen;
    var w = LW.wirksamWerte(doc, rahmen, 'objekt'), c = Object.assign({}, rahmen), nur = {};
    delete c.objektformat;
    if (rahmen.story) c.bloecke = LW.rahmenBloecke(rahmen, doc);   // K1 (BUG-01): Object.assign kopiert die Ansicht «bloecke» eines verketteten Rahmens nicht
    Object.keys(w.formatWerte).forEach(function (n) { if (!(n in w.eigene)) nur[n] = w.formatWerte[n]; });
    if (Object.keys(nur).length) LW.objektEigeneSetzen(c, nur);
    return c;
  };

  /* ----- Schreiben (in LW.aendern aufrufen); art: 'objekt' | 'tabelle' | 'zelle' ----- */
  function eigeneLoeschen(ziel, art, felder) {
    if (art === 'objekt') LW.objektEigeneLoeschen(ziel, felder); else abwLoeschen(ziel, felder);
  }
  /* Setzt das Format und löscht die eigenen Werte der Felder, die das Format setzt (wie InDesign: das Format gewinnt beim Anwenden). */
  LW.formatAnwenden = function (doc, ziel, art, id) {
    var f = LW.objektformat(doc, id);
    if (!f || f.art !== art || !ziel) return false;
    var fw = LW.objektformatWerte(doc, id) || {};
    if (art === 'objekt') ziel.objektformat = id; else ziel.format = id;
    eigeneLoeschen(ziel, art, Object.keys(fw));
    return true;
  };
  LW.formatEntfernen = function (ziel, art) { if (art === 'objekt') delete ziel.objektformat; else delete ziel.format; };
  /* Löst die Verbindung; das Aussehen bleibt, weil die Werte des Formats zu eigenen Werten werden. */
  LW.formatLoesen = function (doc, ziel, art) {
    var w = LW.wirksamWerte(doc, ziel, art), nur = {};
    Object.keys(w.formatWerte).forEach(function (n) { if (!(n in w.eigene)) nur[n] = w.formatWerte[n]; });
    LW.formatEntfernen(ziel, art);
    if (Object.keys(nur).length) { if (art === 'objekt') LW.objektEigeneSetzen(ziel, nur); else abwSetzen(ziel, nur, art); }
    return true;
  };
  LW.formatAbweichungenLoeschen = function (doc, ziel, art) {
    var w = LW.wirksamWerte(doc, ziel, art);
    if (!w.format) return false;
    var felder = Object.keys(w.eigene).filter(function (n) { return n in w.formatWerte; });
    if (!felder.length) return false;
    eigeneLoeschen(ziel, art, felder);
    return true;
  };
  /* Neues Format aus dem Ziel: die wirksamen Werte des Ziels; das Ziel bekommt es (eigene Werte wandern ins Format). Rückgabe: id */
  LW.formatAusZiel = function (doc, ziel, art, name, werte) {
    if (!doc.objektformate || typeof doc.objektformate !== 'object') doc.objektformate = {};
    var id, n = 0;
    do { id = LW.neueId('of'); n += 1; } while (doc.objektformate[id] && n < 50);
    var w = werte || LW.wirksamWerte(doc, ziel, art).werte, rein = {};
    Object.keys(w).forEach(function (k) { var v = ofPrueft(ofFeld(art, k), w[k]); if (v !== undefined) rein[k] = v; });
    var nm = String(name || '').trim() || ((art === 'objekt' ? 'Objektformat ' : art === 'tabelle' ? 'Tabellenformat ' : 'Zellenformat ') + (Object.keys(doc.objektformate).length + 1));
    doc.objektformate[id] = LW.normObjektformat({ id: id, name: nm, art: art, basis: null, werte: rein }, id);
    if (ziel) LW.formatAnwenden(doc, ziel, art, id);
    return id;
  };
  /* Format ändern (Dialog): Name, Basis, Werte ersetzen; Rückgabe: das bereinigte Format oder null */
  LW.objektformatSetzen = function (doc, id, def) {
    if (!doc.objektformate || !doc.objektformate[id]) return null;
    var alt = LW.objektformat(doc, id), art = alt.art, rein = {};
    Object.keys(def.werte || {}).forEach(function (k) { var v = ofPrueft(ofFeld(art, k), def.werte[k]); if (v !== undefined) rein[k] = v; });
    var basis = def.basis && LW.objektformatBasisMoeglich(doc, id, def.basis) ? def.basis : null;
    var n = LW.normObjektformat({ id: id, name: def.name, art: art, basis: basis, werte: rein }, id);
    if (!n) return null;
    doc.objektformate[id] = n;
    return n;
  };
  /* Aussehen einer Zelle (r, c) aus Tabellenformat, Zellenformat und eigenen Werten; die Zelle geht vor der Tabelle. Reine Funktion für Anzeige und Exporte:
     { stil, kopf: Zelle liegt in der Kopfzeile, kopfFuellung, kopfText, bandHier (Streifenfarbe nur in jeder zweiten Datenzeile),
       fuellung, farbe, fett, ausrichtung, senkrecht, linie, linienbreite, nurWaagrecht, innenV, innenH,
       quelle: { Feld: 'zelle'|'tabelle' } }. Nicht gesetzte Felder fehlen (= bisheriges Aussehen). */
  LW.zellFormat = function (doc, block, r, c) {
    var tw = LW.wirksamWerte(doc, block, 'tabelle').werte, z = block && block.zeilen && block.zeilen[r] && block.zeilen[r][c], zw = LW.wirksamWerte(doc, z || {}, 'zelle').werte;
    var kopfN = block && block.kopfzeilen || 0, aus = { kopf: r < kopfN, quelle: {} };
    ['fuellung', 'ausrichtung', 'senkrecht', 'linie', 'linienbreite', 'innenV', 'innenH'].forEach(function (n) {
      if (n in zw) { aus[n] = zw[n]; aus.quelle[n] = 'zelle'; } else if (n in tw) { aus[n] = tw[n]; aus.quelle[n] = 'tabelle'; }
    });
    ['farbe', 'fett'].forEach(function (n) { if (n in zw) { aus[n] = zw[n]; aus.quelle[n] = 'zelle'; } });
    if ('stil' in tw) aus.stil = tw.stil;
    if ('kopf' in tw) aus.kopfFuellung = tw.kopf;
    if ('kopfText' in tw) aus.kopfText = tw.kopfText;
    if ('nurWaagrecht' in tw) aus.nurWaagrecht = tw.nurWaagrecht;
    if ('band' in tw && !aus.kopf && (r - kopfN) % 2 === 1) aus.bandHier = tw.band;
    return aus;
  };
})();
